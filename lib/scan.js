/**
 * dsh-token-panel / scan.js
 *
 * Dependency-free extraction of provider-reported token usage from DeepSeek
 * Harness (DSH) session logs.
 *
 * Storage: <sessionsDir>/<workspace-slug>/<session-id>/session.v4.jsonl.zstd.
 * Each file is a concatenation of independently compressed Zstandard frames
 * (one frame for the header line, then one frame per persisted append batch),
 * so a multi-frame decoder is required: zlib.zstdDecompressSync() alone only
 * returns the first frame.
 *
 * Accounting semantics (mirrors @deepseek-ai/dsh-token-meter's `tokenUsage`
 * projection, see research/usage-schema.md):
 *  - `assistant/message` carries the provider sample at `data.usage`; an
 *    `assistant/attempt` carries it only inside `data.stream` (last
 *    `{type:'chunk', chunk:{type:'usage'}}` record).
 *  - A later sample for the same (turn, step) REPLACES the earlier sample of
 *    that attempt instead of adding to it.
 *  - `llm/retry-started` for that (turn, step) closes the replacement scope,
 *    so the next sample is billed as a separate attempt.
 *  - Identical consecutive samples for one attempt are counted once.
 *
 * Public API:
 *   foldSession(text)                    -> { session, settlements, warnings }
 *   scanUsage({sessionsDir, sinceDays, untilDays, now}) -> dashboard payload
 *
 * CLI: node scan.js [--sessions-dir=DIR] [--since-days=N] [--until-days=N] [--full]
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const DAY_MS = 86_400_000;
const ZSTD_MAGIC = 0xfd2fb528;
const MAX_DEPTH = 6;
const SESSION_FILE_RE = /^session(?:\.v(\d+))?\.jsonl(\.zstd)?$/i;

/* ------------------------------------------------------------------ *
 * Zstandard concatenated-frame container
 * ------------------------------------------------------------------ */

/**
 * Locate complete Zstandard frames without decompressing their blocks.
 * Mirrors dsh-session-persistence-jsonl's scanZstdFrames so a torn trailing
 * frame (crash during append) is simply ignored.
 * @param {Buffer} buffer
 * @returns {{frames: Array<{start:number,end:number}>, tornStart?: number}}
 */
export function scanZstdFrames(buffer) {
  const frames = [];
  let offset = 0;
  while (offset < buffer.length) {
    const start = offset;
    if (buffer.length - offset < 4) return { frames, tornStart: start };
    if (buffer.readUInt32LE(offset) !== ZSTD_MAGIC) {
      throw new Error(`invalid Zstandard frame magic at byte ${offset}`);
    }
    offset += 4;
    if (offset === buffer.length) return { frames, tornStart: start };
    const descriptor = buffer.readUInt8(offset);
    offset += 1;
    if ((descriptor & 24) !== 0) throw new Error(`reserved Zstandard frame-header bit at byte ${offset - 1}`);
    const contentSizeFlag = descriptor >>> 6;
    const singleSegment = (descriptor & 32) !== 0;
    const hasChecksum = (descriptor & 4) !== 0;
    const dictionaryFlag = descriptor & 3;
    const dictionaryBytes = dictionaryFlag === 3 ? 4 : dictionaryFlag;
    const contentSizeBytes = contentSizeFlag === 0 ? (singleSegment ? 1 : 0) : 1 << contentSizeFlag;
    const remainingHeaderBytes = (singleSegment ? 0 : 1) + dictionaryBytes + contentSizeBytes;
    if (buffer.length - offset < remainingHeaderBytes) return { frames, tornStart: start };
    offset += remainingHeaderBytes;
    for (;;) {
      if (buffer.length - offset < 3) return { frames, tornStart: start };
      const blockHeader = buffer.readUIntLE(offset, 3);
      offset += 3;
      const lastBlock = (blockHeader & 1) !== 0;
      const blockType = (blockHeader >>> 1) & 3;
      const blockSize = blockHeader >>> 3;
      if (blockType === 3) throw new Error(`reserved Zstandard block type at byte ${offset - 3}`);
      const payloadBytes = blockType === 1 ? 1 : blockSize;
      if (buffer.length - offset < payloadBytes) return { frames, tornStart: start };
      offset += payloadBytes;
      if (lastBlock) break;
    }
    if (hasChecksum) {
      if (buffer.length - offset < 4) return { frames, tornStart: start };
      offset += 4;
    }
    frames.push({ start, end: offset });
  }
  return { frames };
}

/**
 * Decode a concatenated-frame Zstandard session log to UTF-8 text.
 * A corrupt frame is skipped (its records are lost) instead of aborting the
 * whole session, so one damaged append batch cannot hide the rest.
 * @param {Buffer} buffer
 * @returns {{text: string, frames: number, failedFrames: number, torn: boolean}}
 */
export function decodeZstdText(buffer) {
  const { frames, tornStart } = scanZstdFrames(buffer);
  const parts = [];
  let failedFrames = 0;
  for (const frame of frames) {
    try {
      parts.push(zlib.zstdDecompressSync(buffer.subarray(frame.start, frame.end)));
    } catch {
      failedFrames += 1;
    }
  }
  return {
    text: Buffer.concat(parts).toString('utf8'),
    frames: frames.length,
    failedFrames,
    torn: tornStart !== undefined,
  };
}

/* ------------------------------------------------------------------ *
 * Usage sample helpers
 * ------------------------------------------------------------------ */

/** @param {unknown} value @returns {boolean} */
function isCount(value) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

/**
 * Normalize one provider usage sample into scanner buckets.
 * Required: inputTokens, outputTokens. Optional: cacheReadTokens,
 * cacheWriteTokens, reasoningTokens (a subset of outputTokens, never added to
 * the billed total). `totalTokens` is intentionally ignored: DSH computes the
 * billed total as input + cacheRead + cacheWrite + output.
 * @param {any} usage
 * @returns {{input:number,cacheRead:number,cacheWrite:number,output:number,reasoning:number}|null}
 */
export function normalizeUsage(usage) {
  if (usage === null || typeof usage !== 'object') return null;
  const { inputTokens, outputTokens, cacheReadTokens, cacheWriteTokens, reasoningTokens } = usage;
  if (!isCount(inputTokens) || !isCount(outputTokens)) return null;
  if (cacheReadTokens !== undefined && !isCount(cacheReadTokens)) return null;
  if (cacheWriteTokens !== undefined && !isCount(cacheWriteTokens)) return null;
  let reasoning = 0;
  if (reasoningTokens !== undefined) {
    if (!isCount(reasoningTokens) || reasoningTokens > outputTokens) return null;
    reasoning = reasoningTokens;
  }
  return {
    input: inputTokens,
    cacheRead: cacheReadTokens ?? 0,
    cacheWrite: cacheWriteTokens ?? 0,
    output: outputTokens,
    reasoning,
  };
}

/**
 * The last `usage` chunk of a compact assistant stream. Usage chunks are never
 * packed into run records, so only `record.type === 'chunk'` can carry one.
 * @param {unknown} stream
 * @returns {any|undefined}
 */
export function lastStreamUsage(stream) {
  if (!Array.isArray(stream)) return undefined;
  for (let index = stream.length - 1; index >= 0; index -= 1) {
    const record = stream[index];
    if (record && record.type === 'chunk' && record.chunk && record.chunk.type === 'usage') {
      return record.chunk.usage;
    }
  }
  return undefined;
}

/** @param {any} message @returns {{provider:string,model:string}|null} */
function routeFromMessage(message) {
  const source = message && message.source;
  if (!source || typeof source !== 'object') return null;
  const { provider, model } = source;
  if (typeof provider !== 'string' || provider.length === 0) return null;
  if (typeof model !== 'string' || model.length === 0) return null;
  return { provider, model };
}

/** @param {any} data @returns {{provider?:string,model?:string}|null} */
function routeFromData(data) {
  if (!data || typeof data !== 'object') return null;
  const { provider, model } = data;
  if (typeof model !== 'string' || model.length === 0) return null;
  return {
    provider: typeof provider === 'string' && provider.length > 0 ? provider : undefined,
    model,
  };
}

function sameBuckets(a, b) {
  return a.input === b.input
    && a.cacheRead === b.cacheRead
    && a.cacheWrite === b.cacheWrite
    && a.output === b.output
    && a.reasoning === b.reasoning;
}

function addInto(target, buckets) {
  target.input += buckets.input;
  target.cacheRead += buckets.cacheRead;
  target.cacheWrite += buckets.cacheWrite;
  target.output += buckets.output;
  target.reasoning += buckets.reasoning;
  target.calls += 1;
}

function billedTotal(buckets) {
  return buckets.input + buckets.cacheRead + buckets.cacheWrite + buckets.output;
}

/* ------------------------------------------------------------------ *
 * Fold one session log
 * ------------------------------------------------------------------ */

/**
 * Fold the raw JSONL text of ONE session log into billed settlements.
 *
 * Returns settlements in append order, each one representing one counted
 * provider call sample after attempt-replacement and retry-scope handling.
 * A settlement is emitted even when its usage is all zero; callers decide
 * whether to display zero-token attempts.
 *
 * @param {string} text decoded JSONL text (one event per line)
 * @returns {{
 *   session: {id:string|null,cwd:string|null,createdAt:number|null,origin:string|null,parentSession:string|null,delegationDepth:number|null,agentPreset:string|null,version:number|null},
 *   settlements: Array<{ts:number,turn:number,step:number,provider:string|null,model:string|null,input:number,cacheRead:number,cacheWrite:number,output:number,reasoning:number}>,
 *   warnings: {malformedLines:number,invalidSamples:number,invalidSettlements:number}
 * }}
 */
export function foldSession(text) {
  const session = {
    id: null,
    cwd: null,
    createdAt: null,
    origin: null,
    parentSession: null,
    delegationDepth: null,
    agentPreset: null,
    version: null,
  };
  const settlements = [];
  const warnings = { malformedLines: 0, invalidSamples: 0, invalidSettlements: 0 };
  /** Last known route, used to attribute `assistant/attempt` (no message.source). */
  let route = null;
  /** Open replacement slot: the settlement a same-(turn,step) sample may replace. */
  let slot = null;

  for (const line of String(text).split('\n')) {
    if (!line.trim()) continue;
    let event;
    try {
      event = JSON.parse(line);
    } catch {
      warnings.malformedLines += 1;
      continue;
    }
    if (event === null || typeof event !== 'object' || typeof event.type !== 'string') {
      warnings.malformedLines += 1;
      continue;
    }
    const type = event.type;
    const data = event.data && typeof event.data === 'object' ? event.data : {};

    if (type === 'session') {
      // The v4 header is a flat record, not wrapped in `data`:
      // {"type":"session","version":4,"id":...,"createdAt":...,"cwd":...}
      const header = event;
      if (typeof header.id === 'string') session.id = header.id;
      if (typeof header.cwd === 'string') session.cwd = header.cwd;
      if (Number.isSafeInteger(header.createdAt)) session.createdAt = header.createdAt;
      if (typeof header.origin === 'string') session.origin = header.origin;
      if (typeof header.parentSession === 'string') session.parentSession = header.parentSession;
      if (Number.isSafeInteger(header.delegationDepth)) session.delegationDepth = header.delegationDepth;
      if (typeof header.agentPreset === 'string') session.agentPreset = header.agentPreset;
      if (Number.isSafeInteger(header.version)) session.version = header.version;
      continue;
    }

    if (type === 'model/selection' || type === 'request/context') {
      const next = routeFromData(data);
      if (next) route = next;
      continue;
    }

    if (type === 'request/header') {
      const config = data.header && data.header.config;
      const next = routeFromData(config);
      if (next) route = next;
      continue;
    }

    if (type === 'llm/retry-started') {
      // Ends the replacement scope for this attempt: the next sample for the
      // same (turn, step) is a new billed attempt rather than a replacement.
      if (slot !== null && slot.turn === data.turn && slot.step === data.step) slot = null;
      continue;
    }

    if (type !== 'assistant/message' && type !== 'assistant/attempt') continue;

    const turn = data.turn;
    const step = data.step;
    if (!Number.isSafeInteger(turn) || !Number.isSafeInteger(step)) {
      warnings.invalidSettlements += 1;
      continue;
    }

    const ownRoute = routeFromMessage(data.message);
    if (ownRoute) route = ownRoute;

    const rawUsage = data.usage !== undefined ? data.usage : lastStreamUsage(data.stream);
    if (rawUsage === undefined) continue; // settlement without provider usage is not billed
    const buckets = normalizeUsage(rawUsage);
    if (buckets === null) {
      warnings.invalidSamples += 1;
      continue;
    }

    const previous = slot !== null && slot.turn === turn && slot.step === step
      ? settlements[slot.index]
      : null;

    if (previous !== null && sameBuckets(previous, buckets)) {
      slot = { turn, step, index: slot.index };
      continue;
    }

    if (previous !== null) {
      // Same attempt: replace the earlier (streaming) sample in place.
      previous.ts = Number.isSafeInteger(event.time) ? event.time : previous.ts;
      previous.input = buckets.input;
      previous.cacheRead = buckets.cacheRead;
      previous.cacheWrite = buckets.cacheWrite;
      previous.output = buckets.output;
      previous.reasoning = buckets.reasoning;
      if (ownRoute) {
        previous.provider = ownRoute.provider;
        previous.model = ownRoute.model;
      }
      slot = { turn, step, index: slot.index };
      continue;
    }

    settlements.push({
      ts: Number.isSafeInteger(event.time) ? event.time : (session.createdAt ?? 0),
      turn,
      step,
      provider: route ? route.provider ?? null : null,
      model: route ? route.model : null,
      input: buckets.input,
      cacheRead: buckets.cacheRead,
      cacheWrite: buckets.cacheWrite,
      output: buckets.output,
      reasoning: buckets.reasoning,
    });
    slot = { turn, step, index: settlements.length - 1 };
  }

  return { session, settlements, warnings };
}

/* ------------------------------------------------------------------ *
 * Session file discovery
 * ------------------------------------------------------------------ */

/**
 * List one session log per session directory: highest format generation wins,
 * and a compressed generation wins over a plaintext one of the same version.
 * @param {string} root
 * @returns {string[]}
 */
export function listSessionFiles(root) {
  const byDir = new Map();
  const stack = [{ dir: root, depth: 0 }];
  while (stack.length > 0) {
    const { dir, depth } = stack.pop();
    let entries;
    try {
      entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (depth < MAX_DEPTH) stack.push({ dir: full, depth: depth + 1 });
        continue;
      }
      if (!entry.isFile()) continue;
      const match = SESSION_FILE_RE.exec(entry.name);
      if (!match) continue;
      const version = match[1] === undefined ? 0 : Number(match[1]);
      const compressed = match[2] !== undefined;
      const current = byDir.get(dir);
      if (current === undefined
        || version > current.version
        || (version === current.version && compressed && !current.compressed)) {
        byDir.set(dir, { file: full, version, compressed });
      }
    }
  }
  return [...byDir.values()].map((entry) => entry.file).sort();
}

/* ------------------------------------------------------------------ *
 * Small fold cache (repeated HTTP reads of an unchanged log)
 * ------------------------------------------------------------------ */

const foldCache = new Map();
const FOLD_CACHE_LIMIT = 400;

function foldFileCached(file) {
  let stat;
  try {
    stat = fs.statSync(file);
  } catch (error) {
    return { error: `stat failed: ${error.message}` };
  }
  const cached = foldCache.get(file);
  if (cached !== undefined && cached.mtimeMs === stat.mtimeMs && cached.size === stat.size) {
    return cached.folded;
  }
  try {
    const buffer = fs.readFileSync(file);
    const decoded = file.toLowerCase().endsWith('.zstd')
      ? decodeZstdText(buffer)
      : { text: buffer.toString('utf8'), failedFrames: 0, torn: false, frames: 0 };
    const folded = foldSession(decoded.text);
    folded.transport = { failedFrames: decoded.failedFrames, torn: decoded.torn, frames: decoded.frames };
    if (foldCache.size >= FOLD_CACHE_LIMIT) foldCache.clear();
    foldCache.set(file, { mtimeMs: stat.mtimeMs, size: stat.size, folded });
    return folded;
  } catch (error) {
    return { error: `decode failed: ${error.message}` };
  }
}

/** Drop the in-memory fold cache (tests / after log rotation). */
export function clearCache() {
  foldCache.clear();
}

/* ------------------------------------------------------------------ *
 * Aggregation
 * ------------------------------------------------------------------ */

function localDayKey(ts) {
  const date = new Date(ts);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function emptyAggregate(extra) {
  return { input: 0, cacheRead: 0, cacheWrite: 0, output: 0, reasoning: 0, calls: 0, cost: 0, unpriced: 0, ...extra };
}

/** Accumulate the billed amount; a null cost means "no price known" for that call. */
function addCostInto(target, cost) {
  if (cost === null || cost === undefined) {
    target.unpriced += 1;
    return;
  }
  target.cost += cost;
}

function defaultSessionsDir() {
  return process.env.DSH_SESSIONS_DIR || path.join(os.homedir(), '.dsh', 'sessions');
}

/**
 * Scan every session log under `sessionsDir` and aggregate provider usage.
 *
 * @param {object} [options]
 * @param {string} [options.sessionsDir] default: $DSH_SESSIONS_DIR or ~/.dsh/sessions
 * @param {number} [options.sinceDays] include settlements with ts >= now - sinceDays*24h
 * @param {number} [options.untilDays] include settlements with ts <= now - untilDays*24h
 * @param {number} [options.now] reference "now" in epoch ms (default Date.now())
 * @param {(settlement: {provider: string|null, model: string|null, ts: number, input: number, output: number, cacheRead: number, cacheWrite: number}) => (number|null)} [options.costOf]
 *   billing hook: returns the USD cost of one call, or null when the model has no known price
 * @returns {object} { totals, records, byModel, byDay, ... }
 */
export function scanUsage(options = {}) {
  const sessionsDir = typeof options.sessionsDir === 'string' && options.sessionsDir.length > 0
    ? path.resolve(options.sessionsDir)
    : path.resolve(defaultSessionsDir());
  const now = Number.isFinite(options.now) ? options.now : Date.now();
  const sinceDays = Number.isFinite(options.sinceDays) && options.sinceDays > 0 ? options.sinceDays : null;
  const untilDays = Number.isFinite(options.untilDays) && options.untilDays > 0 ? options.untilDays : null;
  const costOf = typeof options.costOf === 'function' ? options.costOf : null;
  const sinceTs = sinceDays === null ? -Infinity : now - sinceDays * DAY_MS;
  const untilTs = untilDays === null ? Infinity : now - untilDays * DAY_MS;

  const files = listSessionFiles(sessionsDir);
  const warnings = [];
  const recordGroups = new Map();
  const byModelGroups = new Map();
  const byDayGroups = new Map();
  const totals = { ...emptyAggregate(), records: 0, sessions: 0, settlements: 0 };
  const sessionsWithUsage = new Set();
  let firstTs = null;
  let lastTs = null;
  let zeroSettlements = 0;

  for (const file of files) {
    const folded = foldFileCached(file);
    if (folded && folded.error !== undefined) {
      if (warnings.length < 100) warnings.push({ file, reason: folded.error });
      continue;
    }
    if (folded.warnings.malformedLines > 0 && warnings.length < 100) {
      warnings.push({ file, reason: `${folded.warnings.malformedLines} malformed JSONL line(s)` });
    }
    if (folded.transport && folded.transport.failedFrames > 0 && warnings.length < 100) {
      warnings.push({ file, reason: `${folded.transport.failedFrames} corrupt Zstandard frame(s) skipped` });
    }
    const session = folded.session;
    const sessionId = session.id ?? path.basename(path.dirname(file));
    const cwd = session.cwd ?? null;
    const origin = session.origin ?? 'main';

    for (const settlement of folded.settlements) {
      const total = billedTotal(settlement);
      if (total === 0) {
        zeroSettlements += 1;
        continue;
      }
      if (settlement.ts < sinceTs || settlement.ts > untilTs) continue;

      const model = settlement.model ?? 'unknown';
      const provider = settlement.provider ?? null;
      const counted = { ...settlement, total };
      const cost = costOf === null ? null : costOf(counted);

      totals.settlements += 1;
      addInto(totals, counted);
      addCostInto(totals, cost);

      const modelKey = model;
      let modelGroup = byModelGroups.get(modelKey);
      if (modelGroup === undefined) {
        modelGroup = { ...emptyAggregate(), model, providers: new Map() };
        byModelGroups.set(modelKey, modelGroup);
      }
      addInto(modelGroup, counted);
      addCostInto(modelGroup, cost);
      modelGroup.providers.set(provider ?? 'unknown', (modelGroup.providers.get(provider ?? 'unknown') ?? 0) + total);

      const day = localDayKey(counted.ts);
      let dayGroup = byDayGroups.get(day);
      if (dayGroup === undefined) {
        dayGroup = { ...emptyAggregate(), day, models: new Map() };
        byDayGroups.set(day, dayGroup);
      }
      addInto(dayGroup, counted);
      addCostInto(dayGroup, cost);
      let dayModel = dayGroup.models.get(modelKey);
      if (dayModel === undefined) {
        dayModel = { ...emptyAggregate(), model, provider };
        dayGroup.models.set(modelKey, dayModel);
      }
      addInto(dayModel, counted);
      addCostInto(dayModel, cost);
      if (dayModel.provider === null) dayModel.provider = provider;

      const recordKey = `${sessionId}\u0000${provider ?? ''}\u0000${model}`;
      let record = recordGroups.get(recordKey);
      if (record === undefined) {
        record = {
          ...emptyAggregate(),
          ts: counted.ts,
          sessionId,
          cwd,
          origin,
          parentSession: session.parentSession ?? null,
          model,
          provider,
        };
        recordGroups.set(recordKey, record);
      }
      addInto(record, counted);
      addCostInto(record, cost);
      if (counted.ts > record.ts) record.ts = counted.ts;

      sessionsWithUsage.add(sessionId);
      if (firstTs === null || counted.ts < firstTs) firstTs = counted.ts;
      if (lastTs === null || counted.ts > lastTs) lastTs = counted.ts;
    }
  }

  totals.sessions = sessionsWithUsage.size;
  totals.total = billedTotal(totals);

  for (const record of recordGroups.values()) {
    record.total = billedTotal(record);
    record.requestCount = record.calls;
  }
  const records = [...recordGroups.values()].sort((a, b) => b.ts - a.ts || b.total - a.total);
  totals.records = records.length;

  const byModel = [...byModelGroups.values()].map((group) => {
    const providers = [...group.providers.entries()].sort((a, b) => b[1] - a[1]);
    const provider = providers.length > 0 ? providers[0][0] : null;
    const { providers: _providers, ...rest } = group;
    return { ...rest, provider, total: billedTotal(group) };
  }).sort((a, b) => b.total - a.total || a.model.localeCompare(b.model));

  const byDay = [...byDayGroups.values()].map((group) => {
    const models = [...group.models.values()].map((entry) => ({
      ...entry,
      total: billedTotal(entry),
    })).sort((a, b) => b.total - a.total || a.model.localeCompare(b.model));
    return {
      day: group.day,
      input: group.input,
      cacheRead: group.cacheRead,
      cacheWrite: group.cacheWrite,
      output: group.output,
      reasoning: group.reasoning,
      total: billedTotal(group),
      calls: group.calls,
      models,
    };
  }).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));

  return {
    generatedAt: now,
    sessionsDir,
    sessionsScanned: files.length,
    sessionsWithUsage: sessionsWithUsage.size,
    range: {
      sinceDays,
      untilDays,
      since: sinceDays === null ? null : new Date(sinceTs).toISOString(),
      until: untilDays === null ? null : new Date(untilTs).toISOString(),
    },
    dateRange: {
      first: firstTs === null ? null : new Date(firstTs).toISOString(),
      last: lastTs === null ? null : new Date(lastTs).toISOString(),
    },
    totals,
    byModel,
    byDay,
    records,
    warnings,
    stats: { sessionFiles: files.length, zeroSettlements },
  };
}

/* ------------------------------------------------------------------ *
 * CLI
 * ------------------------------------------------------------------ */

function parseArgs(argv) {
  const options = {};
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === '--full') options.full = true;
    else if (arg === '--help' || arg === '-h') options.help = true;
    else if (arg.startsWith('--sessions-dir=')) options.sessionsDir = arg.slice('--sessions-dir='.length);
    else if (arg === '--sessions-dir') options.sessionsDir = argv[++index];
    else if (arg.startsWith('--since-days=')) options.sinceDays = Number(arg.slice('--since-days='.length));
    else if (arg === '--since-days') options.sinceDays = Number(argv[++index]);
    else if (arg.startsWith('--until-days=')) options.untilDays = Number(arg.slice('--until-days='.length));
    else if (arg === '--until-days') options.untilDays = Number(argv[++index]);
    else throw new Error(`unknown argument: ${arg}`);
  }
  return options;
}

function cliSummary(result, full) {
  const summary = {
    generatedAt: new Date(result.generatedAt).toISOString(),
    sessionsDir: result.sessionsDir,
    sessionsScanned: result.sessionsScanned,
    sessionsWithUsage: result.sessionsWithUsage,
    range: result.range,
    dateRange: result.dateRange,
    totals: result.totals,
    byModel: result.byModel,
    warnings: result.warnings,
  };
  if (full) {
    summary.byDay = result.byDay;
    summary.records = result.records;
  }
  return summary;
}

const isDirectRun = process.argv[1] !== undefined
  && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  try {
    const options = parseArgs(process.argv.slice(2));
    if (options.help) {
      process.stdout.write('usage: node scan.js [--sessions-dir=DIR] [--since-days=N] [--until-days=N] [--full]\n');
      process.exit(0);
    }
    const result = scanUsage(options);
    process.stdout.write(`${JSON.stringify(cliSummary(result, options.full), null, 2)}\n`);
  } catch (error) {
    process.stderr.write(`scan.js failed: ${error && error.message ? error.message : String(error)}\n`);
    process.exit(1);
  }
}

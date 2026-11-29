/**
 * dsh-token-panel host half.
 *
 * Serves a read-only JSON API under /token-panel/api that the browser half
 * (client/client.js) renders as the "最近 Token 消耗" dashboard. All numbers
 * come from the local DSH session logs; nothing is written and no model surface
 * is added.
 */
import path from "node:path";
import { accessRejection } from "./guard.js";

/** Cordis plugin name. */
export const name = "token-panel";

/** The only service this plugin needs is the HTTP router. */
export const inject = ["webServer"];

const API_PREFIX = "/token-panel/api";

/** Simple per-range response cache; scanning logs is the expensive part. */
const RESPONSE_TTL_MS = 30_000;
const cache = new Map();

function homeDir() {
  return process.env.DSH_HOME ?? path.join(process.env.USERPROFILE ?? process.env.HOME ?? ".", ".dsh");
}

function rangeToDays(range) {
  if (range === "7d") return 7;
  if (range === "30d") return 30;
  return null;
}

function sendJson(response, status, value) {
  const body = JSON.stringify(value);
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "content-length": Buffer.byteLength(body)
  });
  response.end(body);
}

async function loadStats(range) {
  const days = rangeToDays(range);
  const cacheKey = String(days);
  const now = Date.now();
  const hit = cache.get(cacheKey);
  if (hit !== undefined && now - hit.at < RESPONSE_TTL_MS) return hit.value;

  const { scanUsage } = await import("./scan.js");
  const { costOf, billingMeta } = await import("./pricing.js");
  const sessionsDir = process.env.TOKEN_PANEL_SESSIONS_DIR ?? path.join(homeDir(), "sessions");
  // Billing is decided per call, so peak/off-peak rates follow each request's own time.
  const result = await scanUsage({ sessionsDir, sinceDays: days, costOf });

  const records = Array.isArray(result.records) ? result.records : [];
  // Newest first for the record list; aggregates already cover everything.
  const sorted = [...records].sort((a, b) => (b.ts ?? 0) - (a.ts ?? 0));
  const value = {
    generatedAt: now,
    range,
    totals: result.totals ?? summarize(records),
    byModel: Array.isArray(result.byModel) ? result.byModel : aggregate(records, "model"),
    byDay: Array.isArray(result.byDay) ? result.byDay : aggregate(records, "day"),
    pricing: billingMeta(),
    records: sorted.slice(0, 300)
  };
  cache.set(cacheKey, { at: now, value });
  return value;
}

function summarize(records) {
  const totals = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, cost: 0, unpriced: 0, records: records.length };
  for (const r of records) {
    totals.input += r.input ?? 0;
    totals.output += r.output ?? 0;
    totals.cacheRead += r.cacheRead ?? 0;
    totals.cacheWrite += r.cacheWrite ?? 0;
    totals.cost += r.cost ?? 0;
    totals.unpriced += r.unpriced ?? 0;
  }
  totals.total = totals.input + totals.output + totals.cacheRead + totals.cacheWrite;
  return totals;
}

function aggregate(records, key) {
  const groups = new Map();
  for (const r of records) {
    const label = r.model ?? "unknown";
    const bucket = key === "day" ? new Date(r.ts ?? 0).toISOString().slice(0, 10) : label;
    const g = groups.get(bucket) ?? { [key]: bucket, input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, cost: 0, unpriced: 0, records: 0 };
    g.input += r.input ?? 0;
    g.output += r.output ?? 0;
    g.cacheRead += r.cacheRead ?? 0;
    g.cacheWrite += r.cacheWrite ?? 0;
    g.cost += r.cost ?? 0;
    g.unpriced += r.unpriced ?? 0;
    g.records += 1;
    groups.set(bucket, g);
  }
  const rows = [...groups.values()];
  for (const g of rows) g.total = g.input + g.output + g.cacheRead + g.cacheWrite;
  return rows.sort((a, b) => b.total - a.total);
}

/**
 * Register the dashboard API on the web server.
 * @param ctx - registrant context carrying webServer.
 */
export function apply(ctx) {
  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: "prefix",
        path: API_PREFIX,
        handler: async (request, response) => {
          // 先过访问栅栏：浏览器里任意网页都能朝本机端口发请求，未校验就对外开读接口。
          const connection = typeof ctx.get === "function" ? ctx.get("connection") : undefined;
          const rejection = accessRejection(request, connection);
          if (rejection !== null) {
            sendJson(response, rejection, { error: rejection === 403 ? "forbidden" : "unauthorized" });
            return;
          }
          const url = new URL(request.url ?? "/", "http://localhost");
          if (url.pathname !== `${API_PREFIX}/stats`) {
            sendJson(response, 404, { error: "not found" });
            return;
          }
          if (request.method !== "GET") {
            response.writeHead(405, { allow: "GET" });
            response.end();
            return;
          }
          const range = url.searchParams.get("range") ?? "all";
          try {
            sendJson(response, 200, await loadStats(range));
          } catch (error) {
            sendJson(response, 500, { error: String(error?.message ?? error) });
          }
        }
      }),
    "token-panel: api route"
  );
}

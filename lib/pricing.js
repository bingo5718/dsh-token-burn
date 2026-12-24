/**
 * 计费规则 / billing rules for dsh-token-panel.
 *
 * 单位统一为 USD / 1M tokens（与 DSH 费用账本同口径）。三条规则：
 *
 * 1) 本地推理 → 0。provider 的 baseURL 指向本机（llama.cpp / Ollama / LM Studio …
 *    的本地服务）时，token 不产生费用。
 * 2) 平台 API → 官方公开价。当前内置 DeepSeek / hy3 / qwen3.8-flash：
 *      谷价：输入(未命中) 0.15 / 缓存命中 0.003 / 输出 0.60（DeepSeek）
 *      峰价：谷价 ×2，即 0.30 / 0.006 / 1.20
 *    峰段按官方口径：UTC 01:00–04:00 与 06:00–10:00（北京时间 09:00–12:00、
 *    14:00–18:00）的北京工作日；周末全天谷价。节假日表未建模。
 * 3) 表里没有的模型 → null（未定价），UI 显示「未定价」，绝不按 0 假装免费。
 *
 * 用户可覆盖：`<DSH_HOME>/token-panel-pricing.json`
 *   {
 *     "localProviders": ["qwen38-flash", "my-box"],
 *     "models": {
 *       "my-model": { "label": "My Model", "input": 0.5, "cacheRead": 0.05,
 *                     "cacheWrite": 0.5, "output": 1.5, "peakMultiplier": 2 }
 *     }
 *   }
 * 文件按 mtime/size 热加载；解析失败不抛错，退回内置价表并在面板提示。
 */

import { readFileSync, statSync } from "node:fs";
import path from "node:path";

const PER_MILLION = 1_000_000;

/** provider id → 本地推理，不计费（通用的本机服务名；自己的 id 用配置文件补）。 */
export const LOCAL_PROVIDERS = new Set([
  "llamacpp",
  "llama-cpp",
  "llama_cpp",
  "llama-server",
  "ollama",
  "lmstudio",
  "lm-studio",
  "vllm",
  "local",
  "local-llm"
]);

/** provider id 里带这些片段的也按本地处理（如 my-llamacpp、ollama-gpu）。 */
const LOCAL_PROVIDER_PATTERN = /(^|[-_.])(local|llamacpp|llama-cpp|llama_cpp|ollama|lmstudio|lm-studio|vllm)([-_.]|$)/i;

/** 量化标签通常意味着本地跑（iq3_s、...-iq3_xxs、*.gguf）。 */
const LOCAL_MODEL_PATTERN = /(^|[-_.])(iq[1-4](_[a-z0-9]+)?|gguf|q[2-8]_k[_a-z]*)([-_.]|$)/i;

/** 官方峰段（UTC 小时，半开区间 [start, end)）。 */
export const PEAK_WINDOWS = [
  { start: 1, end: 4 },
  { start: 6, end: 10 }
];

/**
 * 中国法定节假日（北京时间，全天谷价）。
 * DeepSeek 官方口径：周末及中国法定节假日全天均为空闲时段（off-peak）。
 * 来源：国务院办公厅 2026 年（国办发明电〔2025〕7号）、2027 年（国办发明电〔2026〕10号）节假日安排通知。
 * 每年 11 月左右发布次年的安排，届时更新这一列表。
 */
export const CN_HOLIDAYS = new Set([
  // 2026 元旦
  "2026-01-01", "2026-01-02", "2026-01-03",
  // 2026 春节
  "2026-02-15", "2026-02-16", "2026-02-17", "2026-02-18", "2026-02-19",
  "2026-02-20", "2026-02-21", "2026-02-22", "2026-02-23",
  // 2026 清明节
  "2026-04-04", "2026-04-05", "2026-04-06",
  // 2026 劳动节
  "2026-05-01", "2026-05-02", "2026-05-03", "2026-05-04", "2026-05-05",
  // 2026 端午节
  "2026-06-19", "2026-06-20", "2026-06-21",
  // 2026 中秋节
  "2026-09-25", "2026-09-26", "2026-09-27",
  // 2026 国庆节
  "2026-10-01", "2026-10-02", "2026-10-03", "2026-10-04",
  "2026-10-05", "2026-10-06", "2026-10-07",
  // 2027 元旦
  "2027-01-01", "2027-01-02", "2027-01-03",
  // 2027 春节
  "2027-02-05", "2027-02-06", "2027-02-07", "2027-02-08", "2027-02-09",
  "2027-02-10", "2027-02-11", "2027-02-12", "2027-02-13",
  // 2027 清明节
  "2027-04-03", "2027-04-04", "2027-04-05",
  // 2027 劳动节
  "2027-05-01", "2027-05-02", "2027-05-03", "2027-05-04", "2027-05-05",
  // 2027 端午节
  "2027-06-09",
  // 2027 中秋节
  "2027-09-15",
  // 2027 国庆节
  "2027-10-01", "2027-10-02", "2027-10-03", "2027-10-04",
  "2027-10-05", "2027-10-06", "2027-10-07"
]);

/**
 * 内置官方价（USD / 1M tokens）。cacheWrite 缺省时按输入价计。
 * @type {Record<string, {label: string, input: number, cacheRead: number, cacheWrite?: number, output: number, peakMultiplier?: number, source: string}>}
 */
export const DEFAULT_MODEL_PRICES = {
  "deepseek-flash": {
    label: "DeepSeek V4.1 Flash (1214)",
    input: 0.15,
    cacheRead: 0.003,
    cacheWrite: 0.15,
    output: 0.6,
    peakMultiplier: 2,
    source: "DeepSeek 官方价（2026-12-24 核验）"
  },
  "deepseek-v4.1-flash": {
    label: "DeepSeek V4.1 Flash",
    input: 0.15,
    cacheRead: 0.003,
    cacheWrite: 0.15,
    output: 0.6,
    peakMultiplier: 2,
    source: "DeepSeek 官方价（2026-12-24 核验）"
  },
  // 旧模型名仍可调用：请求由 V4.1-Flash-1214 提供服务，按 Flash 价计费。
  "deepseek-v4-flash": {
    label: "DeepSeek V4.1 Flash (1214，旧名)",
    input: 0.15,
    cacheRead: 0.003,
    cacheWrite: 0.15,
    output: 0.6,
    peakMultiplier: 2,
    source: "DeepSeek 官方价（2026-12-24 核验）"
  },
  "deepseek-v4-flash-vision-exp": {
    label: "DeepSeek V4.1 Flash (1214，旧名)",
    input: 0.15,
    cacheRead: 0.003,
    cacheWrite: 0.15,
    output: 0.6,
    peakMultiplier: 2,
    source: "DeepSeek 官方价（2026-12-24 核验）"
  },
  "deepseek-v4-pro": {
    label: "DeepSeek V4 Pro (0813)",
    input: 0.66,
    cacheRead: 0.022,
    cacheWrite: 0.66,
    output: 1.98,
    peakMultiplier: 2,
    source: "DeepSeek 官方价（2026-12-24 核验）"
  },
  hy3: {
    label: "hy3",
    input: 0.14,
    cacheRead: 0.035,
    cacheWrite: 0.14,
    output: 0.58,
    source: "腾讯云 hy3 目录价"
  },
  "qwen3.8-flash": {
    label: "Qwen3.8 Flash",
    input: 0.15,
    cacheRead: 0.016,
    cacheWrite: 0.2,
    output: 0.47,
    source: "阿里云百炼官方价（新加坡站 USD）"
  }
};

/** 兼容旧引用。 */
export const MODEL_PRICES = DEFAULT_MODEL_PRICES;

/** 规则说明，随 API 下发，供面板底部展示。 */
export const BILLING_RULES = [
  "本地模型（llama.cpp / Ollama 等本机服务）：$0",
  "平台 API：官方定价，USD / 1M tokens",
  "DeepSeek 官方：deepseek-flash 输入 $0.15 · 缓存命中 $0.003 · 输出 $0.60；deepseek-v4-pro 输入 $0.66 · 缓存命中 $0.022 · 输出 $1.98",
  "峰时（北京时间周一至周五 9–12、14–18，即 UTC 01–04、06–10；中国法定节假日除外）×2；周末及法定节假日全天谷价",
  "未登记的模型显示「未定价」，不按 $0 计"
];

function n(value) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : 0;
}

function lower(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

/** @returns {string} 用户价表路径 */
export function userConfigPath() {
  const home = process.env.DSH_HOME ?? path.join(process.env.USERPROFILE ?? process.env.HOME ?? ".", ".dsh");
  return path.join(home, "token-panel-pricing.json");
}

const EMPTY_CONFIG = { models: {}, localProviders: [], path: "", error: null, stamp: "" };

/** 把用户配置逐项校验后收下；坏条目丢弃而不是整体报错。 */
function normalizeConfig(raw) {
  const config = { models: {}, localProviders: [], path: userConfigPath(), error: null, stamp: "" };
  if (raw === null || typeof raw !== "object") return config;
  if (Array.isArray(raw.localProviders)) {
    for (const item of raw.localProviders) {
      const id = lower(item);
      if (id !== "") config.localProviders.push(id);
    }
  }
  if (raw.models !== null && typeof raw.models === "object") {
    for (const [key, value] of Object.entries(raw.models)) {
      const id = lower(key);
      if (id === "" || value === null || typeof value !== "object") continue;
      const price = {
        label: typeof value.label === "string" && value.label.length > 0 ? value.label : key,
        input: Number(value.input),
        cacheRead: Number(value.cacheRead),
        output: Number(value.output),
        source: typeof value.source === "string" ? value.source : "用户价表"
      };
      if (!Number.isFinite(price.input) || !Number.isFinite(price.output)) continue;
      if (!Number.isFinite(price.cacheRead)) price.cacheRead = price.input;
      const cacheWrite = Number(value.cacheWrite);
      if (Number.isFinite(cacheWrite)) price.cacheWrite = cacheWrite;
      const peak = Number(value.peakMultiplier);
      if (Number.isFinite(peak) && peak > 0) price.peakMultiplier = peak;
      config.models[id] = price;
    }
  }
  return config;
}

let cachedConfig = null;

/** 读取用户价表（按 mtime+size 热加载；文件不存在返回空配置）。 */
export function userPricingConfig() {
  const file = userConfigPath();
  let stat;
  try {
    stat = statSync(file);
  } catch {
    cachedConfig = { ...EMPTY_CONFIG, path: file };
    return cachedConfig;
  }
  const stamp = `${stat.mtimeMs}:${stat.size}`;
  if (cachedConfig !== null && cachedConfig.path === file && cachedConfig.stamp === stamp) return cachedConfig;
  try {
    const config = normalizeConfig(JSON.parse(readFileSync(file, "utf8")));
    config.path = file;
    config.stamp = stamp;
    cachedConfig = config;
  } catch (error) {
    cachedConfig = { ...EMPTY_CONFIG, path: file, stamp, error: String(error?.message ?? error) };
  }
  return cachedConfig;
}

let merged = null;

/** 内置价表 + 用户价表/本地 provider 的合并结果（按用户配置版本缓存）。 */
function effective() {
  const config = userPricingConfig();
  const key = `${config.path}|${config.stamp}|${config.error ?? ""}`;
  if (merged !== null && merged.key === key) return merged;
  const hasModels = Object.keys(config.models).length > 0;
  const prices = hasModels ? { ...DEFAULT_MODEL_PRICES, ...config.models } : DEFAULT_MODEL_PRICES;
  const local = config.localProviders.length > 0 ? new Set([...LOCAL_PROVIDERS, ...config.localProviders]) : LOCAL_PROVIDERS;
  merged = { key, prices, local };
  return merged;
}

/** @param {string} providerId */
export function isLocalProvider(providerId) {
  const id = lower(providerId);
  if (id === "") return false;
  return effective().local.has(id) || LOCAL_PROVIDER_PATTERN.test(id);
}

/**
 * 这条用量走哪条规则。
 * @param {{provider?: string|null, model?: string|null}} route
 * @returns {{kind: "local"}|{kind: "unpriced"}|{kind: "api", price: any}}
 */
export function pricingFor(route) {
  const providerId = lower(route?.provider);
  const modelId = lower(route?.model);
  if (isLocalProvider(providerId)) return { kind: "local" };
  const price = effective().prices[modelId];
  if (price !== undefined) return { kind: "api", price };
  // 没有 provider 信息时，只认明显的本地量化标签，其余一律按未定价处理
  if (providerId === "" && LOCAL_MODEL_PATTERN.test(modelId)) return { kind: "local" };
  return { kind: "unpriced" };
}

/**
 * 峰时判定：北京工作日 + UTC 峰段；周末及中国法定节假日全天谷价。
 * @param {number} tsMs
 * @returns {"peak"|"offPeak"}
 */
export function peakPhaseAt(tsMs) {
  const at = Number(tsMs);
  if (!Number.isFinite(at) || at <= 0) return "offPeak";
  const beijing = new Date(at + 8 * 3600_000);
  const beijingDay = beijing.getUTCDay();
  if (beijingDay === 0 || beijingDay === 6) return "offPeak";
  if (CN_HOLIDAYS.has(beijing.toISOString().slice(0, 10))) return "offPeak";
  const utc = new Date(at);
  const hour = utc.getUTCHours() + utc.getUTCMinutes() / 60 + utc.getUTCSeconds() / 3600;
  return PEAK_WINDOWS.some((window) => hour >= window.start && hour < window.end) ? "peak" : "offPeak";
}

/**
 * 一次调用的费用（USD）。本地 → 0；未定价 → null。
 * @param {{provider?: string|null, model?: string|null, ts?: number, input?: number, output?: number, cacheRead?: number, cacheWrite?: number}} usage
 * @returns {number|null}
 */
export function costOf(usage) {
  const pricing = pricingFor(usage);
  if (pricing.kind === "local") return 0;
  if (pricing.kind === "unpriced") return null;
  const price = pricing.price;
  const cacheWriteRate = price.cacheWrite ?? price.input;
  const amount =
    (n(usage.input) * price.input +
      n(usage.cacheRead) * price.cacheRead +
      n(usage.cacheWrite) * cacheWriteRate +
      n(usage.output) * price.output) /
    PER_MILLION;
  const multiplier = price.peakMultiplier !== undefined && peakPhaseAt(usage.ts) === "peak" ? price.peakMultiplier : 1;
  return amount * multiplier;
}

/** 随 API 下发：生效规则、价表、本地 provider、配置文件位置。 */
export function billingMeta() {
  const config = userPricingConfig();
  const resolved = effective();
  const rules = [...BILLING_RULES];
  rules.push(
    config.error
      ? `用户价表读取失败（${config.error}），已退回内置价表`
      : `可在 ${config.path} 里补价表或声明本地 provider`
  );
  return {
    currency: "USD",
    unit: PER_MILLION,
    rules,
    models: resolved.prices,
    localProviders: [...resolved.local],
    configPath: config.path,
    configError: config.error ?? null
  };
}

/** 汇总一句话规则，供日志与 API 元信息使用。 */
export function billingSummary() {
  return BILLING_RULES.join("；");
}

// 计费规则自测：node --test test/
// 覆盖：本地 $0、官方价、峰谷、周末、未定价、用户价表覆盖、坏配置降级。
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const home = mkdtempSync(path.join(tmpdir(), "dtp-pricing-"));
process.env.DSH_HOME = home;
const configPath = path.join(home, "token-panel-pricing.json");

const pricing = await import("../lib/pricing.js");
const { costOf, pricingFor, peakPhaseAt, billingMeta, userConfigPath } = pricing;

const OFFPEAK = Date.parse("2026-11-20T04:30:00Z"); // 周五 UTC 04:30 = 谷
const PEAK = Date.parse("2026-11-20T02:00:00Z"); // 周五 UTC 02:00 = 峰
const WEEKEND = Date.parse("2026-11-21T02:00:00Z"); // 周六 = 全天谷

const M = 1_000_000;
const usage = (extra) => ({ provider: "deepseek-account", model: "deepseek-flash", input: M, cacheRead: M, output: M, cacheWrite: 0, ts: OFFPEAK, ...extra });

test.after(() => rmSync(home, { recursive: true, force: true }));

test("配置文件路径落在 DSH_HOME 下", () => {
	assert.equal(userConfigPath(), configPath);
});

test("默认本地 provider 记 0", () => {
	for (const provider of ["llamacpp", "ollama", "lmstudio", "my-vllm-box"]) {
		assert.equal(costOf({ ...usage({ provider, model: "whatever" }) }), 0, provider);
	}
});

test("官方价：谷价 = 输入+缓存命中+输出", () => {
	assert.equal(peakPhaseAt(OFFPEAK), "offPeak");
	assert.ok(Math.abs(costOf(usage()) - (0.15 + 0.003 + 0.6)) < 1e-12);
});

test("峰价翻倍，周末全天谷价", () => {
	assert.equal(peakPhaseAt(PEAK), "peak");
	assert.ok(Math.abs(costOf(usage({ ts: PEAK })) - 2 * (0.15 + 0.003 + 0.6)) < 1e-12);
	assert.equal(peakPhaseAt(WEEKEND), "offPeak");
	assert.ok(Math.abs(costOf(usage({ ts: WEEKEND })) - (0.15 + 0.003 + 0.6)) < 1e-12);
});

test("未登记模型返回 null，不当免费", () => {
	assert.equal(pricingFor({ provider: "some-cloud", model: "mystery-9b" }).kind, "unpriced");
	assert.equal(costOf(usage({ provider: "some-cloud", model: "mystery-9b" })), null);
});

test("deepseek-v4-pro 官方价：谷价 / 峰价翻倍", () => {
	assert.equal(pricingFor({ provider: "deepseek-account", model: "deepseek-v4-pro" }).kind, "api");
	assert.ok(Math.abs(costOf(usage({ model: "deepseek-v4-pro" })) - (0.66 + 0.022 + 1.98)) < 1e-12);
	assert.ok(Math.abs(costOf(usage({ model: "deepseek-v4-pro", ts: PEAK })) - 2 * (0.66 + 0.022 + 1.98)) < 1e-12);
});

test("旧模型名 deepseek-v4-flash / vision-exp 按 Flash 价", () => {
	for (const model of ["deepseek-v4-flash", "deepseek-v4-flash-vision-exp"]) {
		assert.ok(Math.abs(costOf(usage({ model })) - (0.15 + 0.003 + 0.6)) < 1e-12, model);
	}
});

test("中国法定节假日全天谷价，调休上班的周末仍是谷价", () => {
	assert.equal(peakPhaseAt(Date.parse("2026-10-01T02:00:00Z")), "offPeak"); // 国庆周四
	assert.equal(peakPhaseAt(Date.parse("2026-09-25T02:00:00Z")), "offPeak"); // 中秋周五
	assert.equal(peakPhaseAt(Date.parse("2026-10-08T02:00:00Z")), "peak"); // 节后周四
	assert.equal(peakPhaseAt(Date.parse("2026-01-04T02:00:00Z")), "offPeak"); // 周日调休上班
	assert.equal(peakPhaseAt(Date.parse("2027-02-08T02:00:00Z")), "offPeak"); // 2027 春节周一
	assert.ok(Math.abs(costOf(usage({ ts: Date.parse("2026-10-01T02:00:00Z") })) - (0.15 + 0.003 + 0.6)) < 1e-12);
});

test("用户价表：声明本地 provider 与补价表", () => {
	writeFileSync(
		configPath,
		JSON.stringify({
			localProviders: ["qwen38-flash"],
			models: { "my-model": { label: "My Model", input: 0.5, cacheRead: 0.05, output: 1.5 } }
		}),
		"utf8"
	);
	assert.equal(costOf(usage({ provider: "qwen38-flash", model: "iq3_s" })), 0);
	const custom = costOf({ provider: "cloud", model: "my-model", input: M, cacheRead: 0, output: 0, cacheWrite: 0, ts: OFFPEAK });
	assert.ok(Math.abs(custom - 0.5) < 1e-12);
	// 内置价表仍然生效
	const meta = billingMeta();
	assert.ok(meta.models["deepseek-flash"] !== undefined);
	assert.ok(meta.localProviders.includes("qwen38-flash"));
	assert.equal(meta.configError, null);
});

test("坏配置降级到内置价表，不抛错", () => {
	writeFileSync(configPath, "{ this is not json at all, longer payload }", "utf8");
	const meta = billingMeta();
	assert.ok(meta.configError !== null);
	assert.ok(meta.models["deepseek-flash"] !== undefined);
	assert.ok(Math.abs(costOf(usage()) - (0.15 + 0.003 + 0.6)) < 1e-12);
	assert.equal(costOf({ provider: "cloud", model: "my-model", input: M, output: 0, cacheRead: 0, ts: OFFPEAK }), null);
});

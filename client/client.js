window.__ModuleLoader__.load({
	id: "dsh-token-panel",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

		const React = require("react");
		const ReactDOM = require("react-dom");
		const h = React.createElement;

		//#region styles
		const CSS = `
.dtp-root{--dtp-blue:#2b7fff;--dtp-green:#22c55e;--dtp-yellow:#f5b400;--dtp-text:var(--dsw-alias-label-primary,#1f2329);--dtp-muted:var(--dsw-alias-label-secondary,#6b7280);--dtp-faint:var(--dsw-alias-label-tertiary,#98a1ad);--dtp-line:var(--dsw-alias-border-l1,rgba(15,23,42,.09));--dtp-track:rgba(15,23,42,.06);--dtp-card:var(--dsw-alias-bg-layer-2,rgba(255,255,255,.72));font-size:13px;line-height:1.45;color:var(--dtp-text);font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
.dtp-root *,.dtp-root *::before,.dtp-root *::after{box-sizing:border-box}
.dtp-root button{font-family:inherit}
.dtp-head{display:flex;flex-direction:column;gap:0}
.dtp-title{display:flex;align-items:center;gap:9px;margin:0;font-size:18px;line-height:1.3;font-weight:650;letter-spacing:-.01em;color:var(--dtp-text)}
.dtp-title-mark{display:inline-flex;align-items:center;justify-content:center;width:22px;height:22px;border-radius:7px;background:linear-gradient(135deg,rgba(43,127,255,.16),rgba(245,180,0,.18));border:1px solid rgba(43,127,255,.16);flex:none}
.dtp-title-mark i{display:block;width:10px;height:10px;border-radius:3px;background:linear-gradient(90deg,var(--dtp-blue) 0 33%,var(--dtp-green) 33% 66%,var(--dtp-yellow) 66% 100%)}
.dtp-toolbar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:14px}
.dtp-tabs{display:inline-flex;align-items:center;gap:2px;padding:2px;border-radius:9px;background:rgba(15,23,42,.05);border:1px solid var(--dtp-line)}
.dtp-tab{appearance:none;border:0;background:transparent;color:var(--dtp-muted);font-size:12px;line-height:18px;font-weight:550;padding:5px 11px;border-radius:7px;cursor:pointer;white-space:nowrap;transition:background .15s,color .15s,box-shadow .15s}
.dtp-tab:hover{color:var(--dtp-text)}
.dtp-tab.is-active{background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dtp-text);box-shadow:0 1px 2px rgba(15,23,42,.10),0 0 0 1px rgba(15,23,42,.04)}
.dtp-count{margin-left:auto;color:var(--dtp-muted);font-size:12px;white-space:nowrap}
.dtp-count b{color:var(--dtp-text);font-weight:600}
.dtp-refresh{appearance:none;display:inline-flex;align-items:center;justify-content:center;width:26px;height:26px;border-radius:8px;border:1px solid transparent;background:transparent;color:var(--dtp-faint);cursor:pointer;padding:0}
.dtp-refresh:hover{background:rgba(15,23,42,.05);color:var(--dtp-text)}
.dtp-refresh.is-busy svg{animation:dtp-spin 1s linear infinite}
@keyframes dtp-spin{to{transform:rotate(360deg)}}
.dtp-legend{display:flex;align-items:center;gap:16px;margin-top:11px;color:var(--dtp-muted);font-size:11.5px}
.dtp-legend-item{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.dtp-dot{width:6px;height:6px;border-radius:50%;display:inline-block;flex:none}
.dtp-dot-input,.dtp-bar-input{background:var(--dtp-blue)}
.dtp-dot-output,.dtp-bar-output{background:var(--dtp-green)}
.dtp-dot-cache,.dtp-bar-cache{background:var(--dtp-yellow)}
.dtp-rows{display:flex;flex-direction:column;gap:14px;margin-top:14px}
.dtp-model{min-width:0}
.dtp-model-head{display:flex;align-items:baseline;justify-content:space-between;gap:14px;margin-bottom:6px}
.dtp-model-name{font-weight:600;font-size:13px;color:var(--dtp-text);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dtp-model-total{color:var(--dtp-muted);font-size:12px;white-space:nowrap}
.dtp-model-total b{color:var(--dtp-text);font-weight:600}
.dtp-model-cost{margin-left:6px;color:var(--dtp-faint);font-size:11.5px}
.dtp-cost-unpriced{color:var(--dtp-faint);font-weight:500}
.dtp-track{display:flex;width:100%;height:12px;border-radius:999px;background:var(--dtp-track);overflow:hidden;box-shadow:inset 0 0 0 1px rgba(15,23,42,.025)}
.dtp-track>span{display:block;height:100%;min-width:0;transition:width .35s cubic-bezier(.2,.7,.3,1)}
.dtp-track>span+span{box-shadow:inset 1px 0 0 rgba(255,255,255,.28)}
.dtp-cards{display:flex;flex-direction:column;gap:10px;margin-top:20px;padding-top:18px;border-top:1px solid var(--dtp-line)}
.dtp-card{background:var(--dtp-card);border:1px solid var(--dtp-line);border-radius:14px;padding:12px 14px;transition:border-color .15s,box-shadow .15s}
.dtp-card:hover{border-color:rgba(15,23,42,.16);box-shadow:0 2px 8px rgba(15,23,42,.05)}
.dtp-card-top{display:flex;align-items:flex-start;justify-content:space-between;gap:18px}
.dtp-card-id{min-width:0}
.dtp-card-model{font-weight:600;font-size:13.5px;line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dtp-card-sub{margin-top:3px;color:var(--dtp-faint);font-size:11.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;max-width:600px}
.dtp-card-amount{text-align:right;white-space:nowrap;flex:none}
.dtp-card-total{font-size:20px;line-height:1.2;font-weight:650;letter-spacing:-.01em}
.dtp-card-time{margin-top:2px;color:var(--dtp-faint);font-size:11.5px}
.dtp-card-foot{display:flex;align-items:center;gap:14px;flex-wrap:wrap;margin-top:10px;padding-top:9px;border-top:1px dashed var(--dtp-line);color:var(--dtp-muted);font-size:11.5px}
.dtp-stat{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.dtp-stat b{color:var(--dtp-text);font-weight:600}
.dtp-cost{margin-left:auto;white-space:nowrap}
.dtp-cost b{color:var(--dtp-text);font-weight:600}
.dtp-view{appearance:none;border:1px solid var(--dtp-line);background:transparent;color:var(--dtp-text);font-size:11.5px;font-weight:550;line-height:18px;padding:3px 10px;border-radius:8px;cursor:pointer;white-space:nowrap}
.dtp-view:hover{background:rgba(15,23,42,.05)}
.dtp-detail{margin-top:10px;padding:10px 12px;border-radius:10px;background:rgba(15,23,42,.03);border:1px solid var(--dtp-line)}
.dtp-detail-row{display:flex;gap:12px;padding:2px 0;font-size:11.5px}
.dtp-detail-k{flex:none;width:64px;color:var(--dtp-faint)}
.dtp-detail-v{min-width:0;color:var(--dtp-text);word-break:break-all;font-variant-numeric:tabular-nums}
.dtp-note{margin-top:12px;color:var(--dtp-faint);font-size:11px;text-align:right}
.dtp-skeleton{display:flex;flex-direction:column;gap:14px;margin-top:18px}
.dtp-sk-row{height:12px;border-radius:999px;background:linear-gradient(90deg,rgba(15,23,42,.05),rgba(15,23,42,.09),rgba(15,23,42,.05));background-size:200% 100%;animation:dtp-shine 1.4s ease-in-out infinite}
@keyframes dtp-shine{0%{background-position:200% 0}100%{background-position:-200% 0}}
.dtp-state{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;min-height:240px;padding:28px 16px;text-align:center;color:var(--dtp-muted)}
.dtp-state-icon{display:flex;align-items:center;justify-content:center;width:42px;height:42px;border-radius:12px;background:rgba(15,23,42,.05);color:var(--dtp-faint)}
.dtp-state-title{font-size:13.5px;font-weight:600;color:var(--dtp-text)}
.dtp-state-text{font-size:12px;max-width:460px;line-height:1.55;color:var(--dtp-muted);word-break:break-word}
.dtp-retry{appearance:none;margin-top:2px;border:1px solid var(--dtp-line);background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dtp-text);font-size:12px;font-weight:550;padding:5px 14px;border-radius:8px;cursor:pointer}
.dtp-retry:hover{background:rgba(15,23,42,.04)}
.dtp-banner{margin-top:12px;padding:7px 11px;border-radius:9px;background:rgba(217,119,6,.09);border:1px solid rgba(217,119,6,.2);color:#a16207;font-size:11.5px}
.dtp-embedded{padding:0;margin:0}
.dtp-trigger{appearance:none;display:inline-flex;align-items:center;gap:6px;max-width:100%;border:0;border-radius:8px;background:transparent;color:var(--dsw-alias-label-tertiary,#8b93a1);font-size:12px;line-height:18px;padding:4px 7px;cursor:pointer;white-space:nowrap}
.dtp-trigger:hover{background:rgba(127,127,127,.08);color:var(--dsw-alias-label-secondary,#6b7280)}
.dtp-trigger-mark{display:inline-block;width:10px;height:10px;border-radius:3px;flex:none;background:linear-gradient(90deg,var(--dtp-blue,#2b7fff) 0 33%,var(--dtp-green,#22c55e) 33% 66%,var(--dtp-yellow,#f5b400) 66% 100%)}
.dtp-trigger:not(.is-wide) .dtp-trigger-label{display:none}
/* 侧边栏简版：亮色小面板 + 图标 + 近 7 天总量 + 前 3 个模型的小 token 条 + 底部总消耗条 */
.dtp-mini{appearance:none;display:block;width:100%;box-sizing:border-box;border:1px solid var(--dtp-line);border-radius:12px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1,#fff) 94%,transparent);box-shadow:0 6px 18px rgba(15,23,42,.06);color:inherit;text-align:left;padding:9px 10px 10px;cursor:pointer;font-family:inherit}
.dtp-mini:hover{background:color-mix(in srgb,var(--dsw-alias-bg-layer-1,#fff) 100%,transparent);box-shadow:0 8px 22px rgba(15,23,42,.1);border-color:rgba(43,127,255,.22)}
.dtp-mini-head{display:flex;align-items:center;gap:6px}
.dtp-mini-mark{flex:none;width:15px;height:15px;border-radius:5px;background:linear-gradient(90deg,var(--dtp-blue) 0 33%,var(--dtp-green) 33% 66%,var(--dtp-yellow) 66% 100%);box-shadow:inset 0 0 0 1px rgba(255,255,255,.55)}
.dtp-mini-label{color:var(--dtp-faint);font-size:10.5px;white-space:nowrap}
.dtp-mini-total{margin-left:auto;color:var(--dtp-text);font-size:13px;font-weight:650;line-height:1.25;font-variant-numeric:tabular-nums;white-space:nowrap}
.dtp-mini-row{display:flex;align-items:center;gap:6px;margin-top:5px;min-width:0}
.dtp-mini-name{flex:0 1 auto;min-width:0;max-width:44%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--dtp-muted);font-size:10.5px}
.dtp-mini-track{flex:1 1 auto;min-width:12px;display:flex;height:6px;border-radius:999px;background:var(--dtp-track);overflow:hidden}
.dtp-mini-track>span{display:block;height:100%;min-width:0}
.dtp-mini-value{flex:none;color:var(--dtp-text);font-size:10.5px;font-variant-numeric:tabular-nums;white-space:nowrap}
.dtp-mini-bar{display:flex;width:100%;height:7px;margin-top:8px;border-radius:999px;background:var(--dtp-track);overflow:hidden;box-shadow:inset 0 0 0 1px rgba(15,23,42,.03)}
.dtp-mini-bar>span{display:block;height:100%;min-width:0}
.dtp-mini-empty{padding:6px 0 2px;color:var(--dtp-faint);font-size:10.5px}
.dtp-overlay{position:fixed;inset:0;z-index:1000;display:flex;align-items:center;justify-content:center;padding:28px;background:rgba(15,23,42,.38);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}
.dtp-modal{position:relative;width:min(1080px,100%);max-height:88vh;overflow:auto;overscroll-behavior:contain;border-radius:20px;padding:22px 24px 24px;background:color-mix(in srgb,var(--dsw-alias-bg-layer-1,#fff) 92%,transparent);border:1px solid rgba(255,255,255,.55);box-shadow:0 30px 80px rgba(15,23,42,.35),inset 0 1px 0 rgba(255,255,255,.7);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);animation:dtp-pop .18s ease-out}
@keyframes dtp-pop{from{opacity:0;transform:translateY(6px) scale(.995)}to{opacity:1;transform:none}}
.dtp-close{appearance:none;position:absolute;right:14px;top:14px;display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:8px;border:1px solid transparent;background:transparent;color:var(--dtp-faint,rgba(15,23,42,.45));cursor:pointer;z-index:2}
.dtp-close:hover{background:rgba(15,23,42,.06);color:var(--dtp-text,#1f2329)}
.dtp-modal .dtp-head{padding-right:34px}
.dtp-modal::-webkit-scrollbar{width:10px}
.dtp-modal::-webkit-scrollbar-thumb{background:rgba(15,23,42,.16);border-radius:999px;border:3px solid transparent;background-clip:content-box}
@media (max-width:760px){
.dtp-overlay{padding:12px;align-items:flex-start}
.dtp-modal{max-height:94vh;padding:18px 16px 18px;border-radius:16px}
.dtp-card-total{font-size:18px}
.dtp-card-sub{max-width:320px}
.dtp-card-foot{gap:9px 12px}
.dtp-cost{margin-left:0}
.dtp-detail-k{width:56px}
}
`;
		const STYLE_ID = "dsh-token-panel/TokenPanel.css";
		if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(STYLE_ID) + "]") === null) {
			const tag = document.createElement("style");
			tag.dataset.plugin = "dsh-token-panel";
			tag.dataset.pluginCss = STYLE_ID;
			tag.textContent = CSS;
			document.head.appendChild(tag);
		}
		//#endregion

		//#region data helpers
		const API_BASE = "/token-panel/api";
		const NUMBER = new Intl.NumberFormat("en-US");
		const MAX_CARDS = 100;

		function fmt(value) {
			const valueNumber = Number(value);
			if (!Number.isFinite(valueNumber)) return "0";
			return NUMBER.format(Math.round(valueNumber));
		}
		function fmtPlain(value) {
			const valueNumber = Number(value);
			if (!Number.isFinite(valueNumber)) return "0";
			return String(Math.round(valueNumber));
		}
		function fmtCost(value) {
			if (value === null || value === undefined || value === "") return "未定价";
			const valueNumber = Number(value);
			if (!Number.isFinite(valueNumber)) return "未定价";
			return "$" + valueNumber.toFixed(4);
		}
		function n(value) {
			const valueNumber = Number(value);
			return Number.isFinite(valueNumber) && valueNumber > 0 ? valueNumber : 0;
		}
		function recordTotal(record) {
			if (record.total !== undefined && record.total !== null) return n(record.total);
			return n(record.input) + n(record.output) + n(record.cacheRead) + n(record.cacheWrite);
		}
		function recordCache(record) {
			return n(record.cacheRead) + n(record.cacheWrite);
		}
		function rowTotal(row) {
			if (row.total !== undefined && row.total !== null && n(row.total) > 0) return n(row.total);
			return n(row.input) + n(row.output) + n(row.cacheRead) + n(row.cacheWrite);
		}
		function rowCostText(row, billed) {
			// 本地模型记 $0；平台 API 记官方价；没有价的模型明确写「未定价」，不冒充免费。
			if (n(row.unpriced) > 0) return n(row.cost) > 0 ? fmtCost(row.cost) + " ＋未定价" : "未定价";
			return billed ? fmtCost(row.cost) : "";
		}
		function widths(row, scale) {
			const input = n(row.input);
			const output = n(row.output);
			const cache = recordCache(row);
			const total = input + output + cache;
			// Bars share one axis: every row is measured against the largest row, so
			// the track keeps a common full length while the filled part differs.
			const base = Number(scale) > 0 ? Number(scale) : total;
			if (total <= 0 || base <= 0) return { input: 0, output: 0, cache: 0, total: 0 };
			return {
				input: (input / base) * 100,
				output: (output / base) * 100,
				cache: (cache / base) * 100,
				total
			};
		}
		function barScaleOf(rows) {
			let max = 0;
			for (const row of rows) {
				const value = rowTotal(row);
				if (value > max) max = value;
			}
			return max;
		}
		/** 总量里输入/输出/缓存各占多少（侧栏底部那条）。 */
		function totalShare(totals) {
			if (totals === null || typeof totals !== "object") return null;
			const input = n(totals.input);
			const output = n(totals.output);
			const cache = n(totals.cacheRead) + n(totals.cacheWrite);
			const sum = input + output + cache;
			if (sum <= 0) return null;
			return { input: (input / sum) * 100, output: (output / sum) * 100, cache: (cache / sum) * 100 };
		}
		function baseName(path) {
			if (typeof path !== "string" || path.length === 0) return "workspace";
			const clean = path.replace(/[\\/]+$/, "");
			const parts = clean.split(/[\\/]/);
			return parts[parts.length - 1] || clean || "workspace";
		}
		function shortId(id) {
			if (typeof id !== "string" || id.length === 0) return "";
			return id.slice(0, 8);
		}
		function pad2(value) {
			return value < 10 ? "0" + value : String(value);
		}
		function toMs(value) {
			if (typeof value === "string" && /\D/.test(value)) {
				const parsed = Date.parse(value);
				return Number.isFinite(parsed) ? parsed : 0;
			}
			const valueNumber = Number(value);
			if (!Number.isFinite(valueNumber) || valueNumber <= 0) return 0;
			return valueNumber < 1e11 ? valueNumber * 1000 : valueNumber;
		}
		function whenLabel(ts) {
			const date = new Date(toMs(ts));
			if (!Number.isFinite(date.getTime())) return "";
			return date.getMonth() + 1 + "月" + date.getDate() + "日 " + pad2(date.getHours()) + ":" + pad2(date.getMinutes());
		}
		function dayLabel(value) {
			if (typeof value === "string") {
				const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
				if (match !== null) return Number(match[2]) + "月" + Number(match[3]) + "日";
				if (value.length > 0) return value;
			}
			return whenLabel(value);
		}
		function dayKey(ts) {
			const date = new Date(toMs(ts));
			if (!Number.isFinite(date.getTime())) return "unknown";
			return date.getFullYear() + "-" + pad2(date.getMonth() + 1) + "-" + pad2(date.getDate());
		}
		function groupRecords(records, keyOf) {
			const map = new Map();
			for (const record of records) {
				const key = keyOf(record);
				const bucket = map.get(key) || { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, records: 0 };
				bucket.input += n(record.input);
				bucket.output += n(record.output);
				bucket.cacheRead += n(record.cacheRead);
				bucket.cacheWrite += n(record.cacheWrite);
				bucket.records += 1;
				map.set(key, bucket);
			}
			return Array.from(map.entries()).map(([key, bucket]) => {
				bucket.total = bucket.input + bucket.output + bucket.cacheRead + bucket.cacheWrite;
				return { key, ...bucket };
			});
		}
		function normalizeStats(raw, range) {
			const source = raw !== null && typeof raw === "object" ? raw : {};
			const records = Array.isArray(source.records) ? source.records : [];
			const byModel = Array.isArray(source.byModel) && source.byModel.length > 0
				? source.byModel.map((row) => ({ ...row, model: row.model || row.name || "unknown", total: rowTotal(row) }))
				: groupRecords(records, (record) => record.model || "unknown").map((row) => ({ ...row, model: row.key }));
			const byDay = Array.isArray(source.byDay) && source.byDay.length > 0
				? source.byDay.map((row) => ({ ...row, day: row.day || row.date || row.key || "unknown", total: rowTotal(row) }))
				: groupRecords(records, (record) => dayKey(record.ts)).map((row) => ({ ...row, day: row.key }));
			let totals = source.totals !== null && typeof source.totals === "object" ? source.totals : null;
			if (totals === null) {
				const sum = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0, total: 0, records: records.length };
				for (const record of records) {
					sum.input += n(record.input);
					sum.output += n(record.output);
					sum.cacheRead += n(record.cacheRead);
					sum.cacheWrite += n(record.cacheWrite);
				}
				sum.total = sum.input + sum.output + sum.cacheRead + sum.cacheWrite;
				totals = sum;
			} else {
				totals = {
					input: n(totals.input),
					output: n(totals.output),
					cacheRead: n(totals.cacheRead),
					cacheWrite: n(totals.cacheWrite),
					total: totals.total !== undefined && totals.total !== null ? n(totals.total) : n(totals.input) + n(totals.output) + n(totals.cacheRead) + n(totals.cacheWrite),
					records: totals.records !== undefined && totals.records !== null ? n(totals.records) : records.length,
					calls: totals.calls !== undefined && totals.calls !== null ? n(totals.calls) : (totals.records !== undefined && totals.records !== null ? n(totals.records) : records.length)
				};
			}
			return { generatedAt: source.generatedAt || Date.now(), range: source.range || range, totals, byModel, byDay, records, pricing: source.pricing ?? null };
		}
		function useStats(range, nonce) {
			const [state, setState] = React.useState({ data: null, error: null, loading: true });
			React.useEffect(() => {
				let alive = true;
				const controller = typeof AbortController === "function" ? new AbortController() : null;
				setState((current) => ({ data: current.data, error: null, loading: true }));
				fetch(API_BASE + "/stats?range=" + encodeURIComponent(range), {
					method: "GET",
					credentials: "same-origin",
					headers: { accept: "application/json" },
					signal: controller === null ? undefined : controller.signal
				})
					.then((response) => {
						if (!response.ok) throw new Error("HTTP " + response.status + " " + response.statusText);
						return response.json();
					})
					.then((raw) => {
						if (!alive) return;
						setState({ data: normalizeStats(raw, range), error: null, loading: false });
					})
					.catch((error) => {
						if (!alive || (error && error.name === "AbortError")) return;
						setState((current) => ({ data: current.data, error: (error && error.message) || String(error), loading: false }));
					});
				return () => {
					alive = false;
					if (controller !== null) controller.abort();
				};
			}, [range, nonce]);
			return state;
		}
		//#endregion

		//#region small components
		function IconRefresh() {
			return h("svg", { width: 14, height: 14, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true" },
				h("path", { d: "M13.5 8a5.5 5.5 0 1 1-1.6-3.9", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" }),
				h("path", { d: "M13.5 2.5V6H10", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" }));
		}
		function IconClose() {
			return h("svg", { width: 14, height: 14, viewBox: "0 0 16 16", fill: "none", "aria-hidden": "true" },
				h("path", { d: "M3.5 3.5l9 9m0-9l-9 9", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round" }));
		}
		function IconEmpty() {
			return h("svg", { width: 20, height: 20, viewBox: "0 0 20 20", fill: "none", "aria-hidden": "true" },
				h("path", { d: "M3 5.5A1.5 1.5 0 0 1 4.5 4h11A1.5 1.5 0 0 1 17 5.5v9a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 14.5v-9Z", stroke: "currentColor", strokeWidth: 1.4 }),
				h("path", { d: "M6.5 9h7M6.5 12h4.5", stroke: "currentColor", strokeWidth: 1.4, strokeLinecap: "round" }));
		}
		function Dot({ kind }) {
			return h("i", { className: "dtp-dot dtp-dot-" + kind, "aria-hidden": "true" });
		}
		function Legend() {
			return h("div", { className: "dtp-legend" },
				h("span", { className: "dtp-legend-item" }, h(Dot, { kind: "input" }), "输入"),
				h("span", { className: "dtp-legend-item" }, h(Dot, { kind: "output" }), "输出"),
				h("span", { className: "dtp-legend-item" }, h(Dot, { kind: "cache" }), "缓存"));
		}
		function Tabs({ label, options, value, onChange }) {
			return h("div", { className: "dtp-tabs", role: "group", "aria-label": label },
				options.map((option) => h("button", {
					key: option.value,
					type: "button",
					className: option.value === value ? "dtp-tab is-active" : "dtp-tab",
					"aria-pressed": option.value === value,
					onClick: () => onChange(option.value)
				}, option.label)));
		}
		function StackedBar({ row, scale }) {
			const share = widths(row, scale);
			const parts = [
				{ key: "input", value: share.input },
				{ key: "output", value: share.output },
				{ key: "cache", value: share.cache }
			];
			return h("div", { className: "dtp-track", role: "img", "aria-label": "输入 " + fmt(n(row.input)) + "，输出 " + fmt(n(row.output)) + "，缓存 " + fmt(recordCache(row)) },
				parts.map((part) => h("span", {
					key: part.key,
					className: "dtp-bar-" + part.key,
					style: { width: part.value.toFixed(3) + "%", minWidth: part.value > 0 ? "2px" : "0" }
				})));
		}
		function ModelRow({ row, scale, billed }) {
			const cost = rowCostText(row, billed);
			return h("div", { className: "dtp-model" },
				h("div", { className: "dtp-model-head" },
					h("span", { className: "dtp-model-name", title: row.model }, row.model),
					h("span", { className: "dtp-model-total" },
						"总 token: ", h("b", null, fmt(rowTotal(row))),
						cost === "" ? null : h("span", { className: "dtp-model-cost" }, "· " + cost))),
				h(StackedBar, { row, scale }));
		}
		function DayRow({ row, scale, billed }) {
			const cost = rowCostText(row, billed);
			return h("div", { className: "dtp-model" },
				h("div", { className: "dtp-model-head" },
					h("span", { className: "dtp-model-name", title: row.day }, dayLabel(row.day)),
					h("span", { className: "dtp-model-total" },
						"总 token: ", h("b", null, fmt(rowTotal(row))),
						cost === "" ? null : h("span", { className: "dtp-model-cost" }, "· " + cost))),
				h(StackedBar, { row, scale }));
		}
		function Detail({ record }) {
			const rows = [
				["工作区", record.cwd || "—"],
				["分支", record.branch || "—"],
				["会话", record.sessionId || "—"],
				["模型", record.model || "—"],
				["时间", record.ts ? new Date(toMs(record.ts)).toLocaleString("zh-CN", { hour12: false }) : "—"]
			];
			return h("div", { className: "dtp-detail" },
				rows.map((pair) => h("div", { className: "dtp-detail-row", key: pair[0] },
					h("span", { className: "dtp-detail-k" }, pair[0]),
					h("span", { className: "dtp-detail-v" }, pair[1]))),
				n(record.cacheWrite) > 0 ? h("div", { className: "dtp-detail-row" },
					h("span", { className: "dtp-detail-k" }, "缓存写入"),
					h("span", { className: "dtp-detail-v" }, fmt(record.cacheWrite))) : null);
		}
		function RecordCard({ record, billed }) {
			const [open, setOpen] = React.useState(false);
			const sub = [baseName(record.cwd), record.branch, shortId(record.sessionId)].filter(Boolean).join(" · ");
			return h("article", { className: "dtp-card" },
				h("div", { className: "dtp-card-top" },
					h("div", { className: "dtp-card-id" },
						h("div", { className: "dtp-card-model", title: record.model || "unknown" }, record.model || "unknown"),
						h("div", { className: "dtp-card-sub", title: [record.cwd, record.branch, record.sessionId].filter(Boolean).join(" · ") }, sub)),
					h("div", { className: "dtp-card-amount" },
						h("div", { className: "dtp-card-total" }, fmt(recordTotal(record))),
						h("div", { className: "dtp-card-time" }, whenLabel(record.ts)))),
				h("div", { className: "dtp-card-foot" },
					h("span", { className: "dtp-stat" }, h(Dot, { kind: "input" }), "输入 ", h("b", null, fmt(record.input))),
					h("span", { className: "dtp-stat" }, h(Dot, { kind: "output" }), "输出 ", h("b", null, fmt(record.output))),
					h("span", { className: "dtp-stat" }, h(Dot, { kind: "cache" }), "缓存读取 ", h("b", null, fmt(record.cacheRead))),
					n(record.cacheWrite) > 0 ? h("span", { className: "dtp-stat" }, "缓存写入 ", h("b", null, fmt(record.cacheWrite))) : null,
					billed ? h("span", { className: "dtp-cost" }, "费用 ", h("b", null, fmtCost(record.cost))) : null,
					h("button", { type: "button", className: "dtp-view", "aria-expanded": open, onClick: () => setOpen((value) => !value) }, open ? "收起内容" : "查看内容")),
				open ? h(Detail, { record }) : null);
		}
		function Skeleton() {
			return h("div", { className: "dtp-skeleton", "aria-busy": "true", "aria-label": "正在加载" },
				h("div", { className: "dtp-sk-row", style: { width: "38%" } }),
				h("div", { className: "dtp-sk-row", style: { width: "100%", height: "12px" } }),
				h("div", { className: "dtp-sk-row", style: { width: "52%" } }),
				h("div", { className: "dtp-sk-row", style: { width: "100%", height: "12px" } }),
				h("div", { className: "dtp-sk-row", style: { width: "44%" } }),
				h("div", { className: "dtp-sk-row", style: { width: "100%", height: "12px" } }));
		}
		function StateBlock({ title, text, action }) {
			return h("div", { className: "dtp-state" },
				h("span", { className: "dtp-state-icon" }, h(IconEmpty)),
				h("div", { className: "dtp-state-title" }, title),
				text ? h("div", { className: "dtp-state-text" }, text) : null,
				action || null);
		}
		//#endregion

		//#region dashboard
		function Dashboard({ embedded }) {
			const [group, setGroup] = React.useState("model");
			const [range, setRange] = React.useState("7d");
			const [nonce, setNonce] = React.useState(0);
			const { data, error, loading } = useStats(range, nonce);
			const refresh = () => setNonce((value) => value + 1);

			const modelRows = React.useMemo(() => {
				if (data === null) return [];
				return [...data.byModel].sort((a, b) => rowTotal(b) - rowTotal(a));
			}, [data]);
			const dayRows = React.useMemo(() => {
				if (data === null) return [];
				return [...data.byDay].sort((a, b) => String(b.day).localeCompare(String(a.day)));
			}, [data]);
			const recordRows = React.useMemo(() => {
				if (data === null) return [];
				return data.records.slice(0, MAX_CARDS);
			}, [data]);
			const rows = group === "model" ? modelRows : dayRows;
			const barScale = React.useMemo(() => barScaleOf(rows), [rows]);
			const empty = data !== null && rows.length === 0 && recordRows.length === 0;
			const generated = data === null ? "" : new Date(data.generatedAt).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit", hour12: false });
			const totalRecords = data === null ? 0 : (data.totals.calls ?? data.totals.records);
			const pricing = data === null ? null : data.pricing;
			const billed = pricing !== null && typeof pricing === "object";
			const billingRules = billed && Array.isArray(pricing.rules) ? pricing.rules : [];
			const billingRulesTitle = billingRules.join("\n");
			const totalCost = billed ? data.totals.cost : null;
			const unpricedCalls = billed ? n(data.totals.unpriced) : 0;

			return h("div", { className: embedded ? "dtp-root dtp-embedded" : "dtp-root" },
				h("div", { className: "dtp-head" },
					h("h2", { className: "dtp-title" },
						h("span", { className: "dtp-title-mark", "aria-hidden": "true" }, h("i", null)),
						"最近 Token 消耗")),
				h("div", { className: "dtp-toolbar" },
					h(Tabs, {
						label: "分组方式",
						options: [{ value: "model", label: "按模型" }, { value: "day", label: "按时间" }],
						value: group,
						onChange: setGroup
					}),
					h(Tabs, {
						label: "时间范围",
						options: [{ value: "7d", label: "7 天" }, { value: "30d", label: "30 天" }, { value: "all", label: "全部" }],
						value: range,
						onChange: setRange
					}),
					h("button", {
						type: "button",
						className: loading ? "dtp-refresh is-busy" : "dtp-refresh",
						title: "刷新",
						"aria-label": "刷新",
						disabled: loading,
						onClick: refresh
					}, h(IconRefresh)),
					h("span", { className: "dtp-count" }, "共 ", h("b", null, fmtPlain(totalRecords)), " 条记录")),
				h(Legend),
				error !== null ? h("div", { className: "dtp-banner" }, "加载失败：", error) : null,
				data === null && loading ? h(Skeleton) : null,
				data === null && !loading && error !== null
					? h(StateBlock, {
						title: "暂时无法读取 Token 数据",
						text: "请确认 dsh-token-panel 插件已启用，然后重试。",
						action: h("button", { type: "button", className: "dtp-retry", onClick: refresh }, "重试")
					})
					: null,
				data !== null && empty
					? h(StateBlock, { title: "暂无 Token 消耗记录", text: "当前时间范围内还没有产生模型调用。" })
					: null,
				data !== null && !empty
					? h("div", { className: "dtp-rows" }, rows.map((row) => group === "model"
						? h(ModelRow, { key: row.model, row, scale: barScale, billed })
						: h(DayRow, { key: row.day, row, scale: barScale, billed })))
					: null,
				data !== null && recordRows.length > 0
					? h("div", { className: "dtp-cards" }, recordRows.map((record, index) => h(RecordCard, {
						key: (record.sessionId || "record") + ":" + (record.ts || index) + ":" + index,
						record,
						billed
					})))
					: null,
				billed
					? h("div", { className: "dtp-note dtp-billing", title: billingRulesTitle },
						"计费：本地模型 $0 · 平台 API 按官方价 · 合计 ", h("b", null, fmtCost(totalCost)),
						unpricedCalls > 0 ? " · " + fmt(unpricedCalls) + " 次调用未定价" : "")
					: null,
				data !== null && data.records.length > MAX_CARDS
					? h("div", { className: "dtp-note" }, "仅显示最新 ", fmt(MAX_CARDS), " 条记录，共 ", fmt(data.records.length), " 条")
					: null,
				data !== null && generated !== ""
					? h("div", { className: "dtp-note" }, "更新于 ", generated)
					: null);
		}

		function Overlay({ onClose }) {
			React.useEffect(() => {
				const onKey = (event) => {
					if (event.key === "Escape") {
						event.stopPropagation();
						onClose();
					}
				};
				document.addEventListener("keydown", onKey);
				const previous = document.body.style.overflow;
				document.body.style.overflow = "hidden";
				return () => {
					document.removeEventListener("keydown", onKey);
					document.body.style.overflow = previous;
				};
			}, [onClose]);
			return ReactDOM.createPortal(
				h("div", {
					className: "dtp-overlay",
					onMouseDown: (event) => {
						if (event.target === event.currentTarget) onClose();
					}
				},
					h("div", { className: "dtp-modal", role: "dialog", "aria-modal": "true", "aria-label": "最近 Token 消耗" },
						h("button", { type: "button", className: "dtp-close", "aria-label": "关闭", title: "关闭", onClick: onClose }, h(IconClose)),
						h(Dashboard, { embedded: false }))),
				document.body);
		}

		function fmtCompact(value) {
			const number = n(value);
			if (number >= 1e9) return (number / 1e9).toFixed(2) + "B";
			if (number >= 1e6) return (number / 1e6).toFixed(number >= 1e7 ? 1 : 2) + "M";
			if (number >= 1e3) return (number / 1e3).toFixed(number >= 1e5 ? 0 : 1) + "K";
			return String(Math.round(number));
		}
		function MiniBar({ row, scale }) {
			const share = widths(row, scale);
			return h("span", { className: "dtp-mini-track", "aria-hidden": "true" },
				["input", "output", "cache"].map((key) => h("span", {
					key,
					className: "dtp-bar-" + key,
					style: { width: share[key].toFixed(3) + "%", minWidth: share[key] > 0 ? "2px" : "0" }
				})));
		}
		/** 侧边栏小卡：近 7 天总 token + 前 3 个模型各自的 token 条。 */
		function TokenMini() {
			const [nonce, setNonce] = React.useState(0);
			const [open, setOpen] = React.useState(false);
			const { data, loading } = useStats("7d", nonce);
			React.useEffect(() => {
				// 侧边栏常驻，定时轻量刷新（宿主侧 30s 缓存）
				const timer = setInterval(() => setNonce((value) => value + 1), 60000);
				return () => clearInterval(timer);
			}, []);
			const rows = data === null ? [] : [...data.byModel].sort((a, b) => rowTotal(b) - rowTotal(a)).slice(0, 3);
			const scale = barScaleOf(rows);
			const total = data === null ? 0 : n(data.totals.total);
			const mix = data === null ? null : totalShare(data.totals);
			return h(React.Fragment, null,
				h("button", {
					type: "button",
					// dtp-root 必须挂在卡片自身上：--dtp-blue/--dtp-green/--dtp-track
					// 都定义在 .dtp-root 里，侧边栏 slot 外层没有这个作用域。
					className: "dtp-root dtp-mini",
					title: "近 7 天 Token 消耗 · 点击查看明细",
					"aria-label": "打开 Token 消耗面板",
					onClick: () => setOpen(true)
				},
					h("span", { className: "dtp-mini-head" },
						h("span", { className: "dtp-mini-mark", "aria-hidden": "true" }),
						h("span", { className: "dtp-mini-label" }, "近 7 天"),
						h("span", { className: "dtp-mini-total" }, data === null ? (loading ? "…" : "—") : fmtCompact(total) + " tokens")),
					rows.length > 0
						? rows.map((row) => h("span", { className: "dtp-mini-row", key: row.model },
							h("span", { className: "dtp-mini-name", title: row.model }, row.model),
							h(MiniBar, { row, scale }),
							h("span", { className: "dtp-mini-value" }, fmtCompact(rowTotal(row)))))
						: (data !== null && !loading ? h("span", { className: "dtp-mini-empty" }, "近 7 天暂无消耗") : null),
					mix === null
						? null
						: h("span", { className: "dtp-mini-bar", "aria-hidden": "true" },
							["input", "output", "cache"].map((key) => h("span", {
								key,
								className: "dtp-bar-" + key,
								style: { width: mix[key].toFixed(3) + "%" }
							})))),
				open ? h(Overlay, { onClose: () => setOpen(false) }) : null);
		}

		function FooterAction() {
			return h(TokenMini, null);
		}

		function SettingsPanel() {
			return h(Dashboard, { embedded: true });
		}
		//#endregion

		//#region registration
		const inject = ["slots"];

		function apply(ctx) {
			ctx.slots.inject("sidebar.footer.action", () => ctx.slots.register({
				name: "sidebar.footer.action",
				id: "token-panel",
				order: 30
			}, FooterAction));
			ctx.slots.inject("settings.section", () => ctx.slots.register({
				name: "settings.section",
				id: "token-panel",
				order: 60,
				label: "Token 消耗"
			}, SettingsPanel));
		}
		//#endregion

		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});

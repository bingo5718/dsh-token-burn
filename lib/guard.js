/**
 * 只读 API 的访问栅栏。
 *
 * `/token-panel/api/*` 是宿主 Web 上的 HTTP 路由：浏览器里任意已打开的网页都可能
 * 直接朝 127.0.0.1:<port> 发请求。所以每个请求都要先过 DSH 的信任栅栏
 * `connection.requestRejection(request)`（它负责 Host/Origin 伪造即 DNS 重绑定、
 * 以及浏览器登录态），栅栏缺失时退回插件自带的回环/同源校验。
 *
 * 返回 null 表示放行；返回数字表示应当拒绝的 HTTP 状态码（403/401）。
 */

const LOOPBACK_NAMES = new Set(["127.0.0.1", "localhost", "::1", "[::1]", "0:0:0:0:0:0:0:1"]);

/**
 * @param {import("node:http").IncomingMessage} request
 * @param {{requestRejection?: (request: unknown) => (number | undefined)}} [connection]
 * @returns {number | null}
 */
export function accessRejection(request, connection) {
	const gate = connection !== null && connection !== undefined && typeof connection.requestRejection === "function"
		? connection
		: null;
	if (gate !== null) {
		try {
			const code = gate.requestRejection(request);
			return typeof code === "number" ? code : null;
		} catch {
			// 栅栏自身出错 → 拒绝（fail-closed），不要把异常当成“没被拒”
			return 403;
		}
	}
	return loopbackRejection(request);
}

/** 宿主没有栅栏时的兜底：Host 必须是回环，Origin 必须与之一致。 */
function loopbackRejection(request) {
	const headers = (request !== null && request !== undefined && request.headers) || {};
	let hostUrl;
	try {
		hostUrl = new URL("http://" + String(headers.host || ""));
	} catch {
		return 403;
	}
	const hostname = hostUrl.hostname.toLowerCase();
	if (!LOOPBACK_NAMES.has(hostname)) return 403;

	const origin = headers.origin;
	if (typeof origin === "string" && origin.length > 0 && origin !== "null") {
		try {
			if (new URL(origin).hostname.toLowerCase() !== hostname) return 403;
		} catch {
			return 403;
		}
	}
	return null;
}

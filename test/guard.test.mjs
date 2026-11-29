// 访问栅栏自测：node --test test/
// 覆盖：宿主栅栏可用时以它为准、放行/拒绝、栅栏抛错 fail-closed、
// 栅栏缺失时退回回环 + 同源校验。
import test from "node:test";
import assert from "node:assert/strict";
import { accessRejection } from "../lib/guard.js";

const request = (headers) => ({ method: "GET", headers });

test("宿主栅栏放行时返回 null", () => {
	const connection = { requestRejection: () => undefined };
	assert.equal(accessRejection(request({ host: "127.0.0.1:54043" }), connection), null);
});

test("宿主栅栏拒绝时沿用它的状态码", () => {
	assert.equal(accessRejection(request({ host: "evil.example" }), { requestRejection: () => 403 }), 403);
	assert.equal(accessRejection(request({ host: "evil.example" }), { requestRejection: () => 401 }), 401);
});

test("宿主栅栏抛异常时 fail-closed", () => {
	const connection = { requestRejection: () => { throw new Error("boom"); } };
	assert.equal(accessRejection(request({ host: "127.0.0.1:54043" }), connection), 403);
});

test("没有栅栏时：回环 Host 放行", () => {
	for (const host of ["127.0.0.1:54043", "localhost:54043", "[::1]:54043"]) {
		assert.equal(accessRejection(request({ host }), undefined), null, host);
		assert.equal(accessRejection(request({ host }), null), null, host);
	}
});

test("没有栅栏时：非回环 Host 一律 403", () => {
	assert.equal(accessRejection(request({ host: "evil.example" }), undefined), 403);
	assert.equal(accessRejection(request({ host: "192.168.1.10:54043" }), undefined), 403);
	assert.equal(accessRejection(request({}), undefined), 403, "缺 Host 必须拒绝");
});

test("没有栅栏时：Origin 必须同源", () => {
	const host = "127.0.0.1:54043";
	assert.equal(accessRejection(request({ host, origin: "http://127.0.0.1:54043" }), undefined), null);
	assert.equal(accessRejection(request({ host, origin: "http://evil.example" }), undefined), 403);
	assert.equal(accessRejection(request({ host, origin: "null" }), undefined), null, "同源请求可能带 null");
	assert.equal(accessRejection(request({ host, origin: "not a url" }), undefined), 403);
});

test("栅栏形状不对（非函数）时退回自校验", () => {
	assert.equal(accessRejection(request({ host: "127.0.0.1:1" }), { requestRejection: 42 }), null);
	assert.equal(accessRejection(request({ host: "evil.example" }), { requestRejection: 42 }), 403);
});

// 登录/注册报错不许再把英文原样甩给用户（她 2026-12-01 群里那位：「密码没有错，
// 就一直显示登录失败和登录失败的英文」）。翻译只有 Cloud.authErrText 一处。
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

test("authErrText 把常见几种说成人话", () => {
  const src = R("js/cloud.js");
  const i = src.indexOf("authErrText(e) {");
  assert.ok(i > 0, "cloud.js 要有 authErrText");
  const body = src.slice(i, i + 1800);
  for (const k of ["invalid login credentials", "email not confirmed", "already registered", "rate limit", "failed to fetch"]) {
    assert.ok(body.toLowerCase().includes(k), "认不出：" + k);
  }
  assert.ok(/return raw \|\|/.test(body), "认不出来的要把原文带出去，不许猜");
});

test("登录/注册的 toast 都走那一处，不再贴 e.message", () => {
  const ui = R("js/screens-ui.js");
  assert.match(ui, /toast\("登录失败：" \+ window\.Cloud\.authErrText\(e\)\)/);
  assert.match(ui, /toast\("注册失败：" \+ window\.Cloud\.authErrText\(e\)\)/);
  assert.ok(!/登录失败：" \+ \(e\.message/.test(ui), "不许再把 e.message 原样贴进 toast");
});

test("攻略里那一条按新说法写，不再钉英文原文", () => {
  const m = R("js/assistant-manual.js");
  assert.ok(m.includes("点登录一直说「登录失败」"), "攻略要有这一条");
  assert.ok(!m.includes("登录报「Invalid login credentials」"), "旧的英文那条要改掉，不是在后面再挂一句");
});

test("登录/注册/登录后那一拉都有硬超时，不许永远停在「登录中」", () => {
  const src = R("js/cloud.js");
  assert.match(src, /const AUTH_TIMEOUT_MS = \d+/);
  for (const call of [
    /withTimeout\(client\.auth\.signUp\(/,
    /withTimeout\(vpsClient\.auth\.signInWithPassword\(/,
    /withTimeout\(legacyClient\.auth\.signInWithPassword\(/,
    /withTimeout\(this\.getUser\(\), AUTH_TIMEOUT_MS/,
    /withTimeout\(this\.pull\(\), AUTH_TIMEOUT_MS/,
  ]) assert.match(src, call, "这一处没套超时：" + call);
  assert.ok(!/\bawait vpsClient\.auth\.signInWithPassword\(/.test(src), "不许再裸 await 登录");
  const i = src.indexOf("authErrText(e) {");
  assert.ok(src.slice(i, i + 1800).includes("auth_timeout"), "超时也要有一句人话");
});

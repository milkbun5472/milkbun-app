// 流式当传输方式用（她 2026-12-04 贴的调用记录：聊天回复耗时正好 180.0 秒、写着「一次给完」，
// 同一条线路同一个模型走流式的日记 60.3 秒写完 14,358 字）。
// 「一次给完」要整段写完才回第一个字节，所以总时限闸门必然掐死思考型模型的长回复；
// 流式只看「多久没来新东西」。这一份守住：判断只有一处、两条方言都接上、思考链不会因此丢。
const { test } = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");

const eng = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");

function makeStreamOk(canStream) {
  const i = eng.indexOf("function streamOk(");
  const j = eng.indexOf("function routeCanStream(", i);
  assert.ok(i > 0 && j > i, "抠不出 streamOk");
  return new Function("routeCanStream", eng.slice(i, j) + "; return streamOk;")(() => canStream);
}

test("调用方没要增量，线路能流就走流式", () => {
  assert.strictEqual(makeStreamOk(true)({}, {}), true);
  assert.strictEqual(makeStreamOk(true)({}, { logFrom: "日记" }), true);
});

test("⚠️stream:false 不当否决：聊天那一枪恒是 stream:false，当否决就等于白改", () => {
  assert.strictEqual(makeStreamOk(true)({}, { stream: false, timeout: 180000 }), true);
});

test("线路流不了就不流；手动退回有出口", () => {
  assert.strictEqual(makeStreamOk(false)({}, {}), false);
  assert.strictEqual(makeStreamOk(true)({}, { streamTransport: false }), false);
});

test("调用方要增量时照走，跟线路判断无关", () => {
  assert.strictEqual(makeStreamOk(false)({}, { onDelta() {} }), true);
  assert.strictEqual(makeStreamOk(false)({}, { stream: true }), true);
});

test("两条方言都接上了，不是只改了 openai 那一条", () => {
  // 两个调用点各自钉住，别去数出现几次——定义那一行自己也长这样
  assert.match(eng, /const gWantStream = streamOk\(p, opts\)/, "gemini 原生那条没接上");
  assert.match(eng, /const wantStream = !noStream && streamOk\(p, opts\)/, "openai 那条没接上");
});

test("没人盯着增量时，首字节多等一会儿——思考型模型想的时候一个字都不吐", () => {
  const i = eng.indexOf("const FIRST_SILENCE_MS");
  const j = eng.indexOf("let gotBytes", i);
  assert.ok(i > 0 && j > i, "抠不出 FIRST_SILENCE_MS");
  const seg = eng.slice(i, j);
  assert.match(seg, /_liveDelta \|\| _saidSilence \? SILENCE_MS : Math\.max\(SILENCE_MS, 180000\)/,
    "缓冲着收的那几枪没给够首字节时间，会把「还在想」错判成断线");
  assert.match(eng, /const _liveDelta = !!\(opts && typeof opts\.onDelta === "function"\)/,
    "分不出有没有人正听着");
});

test("流式也要收思考链，否则开了流式＝这条线路突然没有思考链了", () => {
  const i = eng.indexOf("const postOpenAI = async (withTemp, noStream) => {");
  const j = eng.indexOf("const _ntKey2 =", i);
  assert.ok(i > 0 && j > i, "抠不出 postOpenAI");
  const seg = eng.slice(i, j);
  ["reasoning_content", "reasoning", "thinking"].forEach(k => {
    assert.ok(seg.indexOf("choice.delta." + k) > 0, "流式没认 " + k + " 这个字段名");
  });
  assert.match(seg, /_sseMsg\[rznKey\] = rzn/, "收了却没挂回 message 上");
});

test("挂回去的字段名跟一次给完那条路捞的是同三个，不然捞不着", () => {
  const i = eng.indexOf("const _rzn = _msg &&");
  assert.ok(i > 0, "抠不出一次给完那条路的思考链");
  const seg = eng.slice(i, i + 300);
  ["reasoning_content", "reasoning", "thinking"].forEach(k => {
    assert.ok(seg.indexOf("_msg." + k) > 0, "一次给完那条路没认 " + k);
  });
});

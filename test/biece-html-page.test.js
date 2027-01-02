// 她 2027-01-02 别册截图：「没写成：解析失败：```html <!DOCTYPE html>…」
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const bc = R("js/biece.js"), i = bc.indexOf("  const S = v =>"), j = bc.indexOf("\n", i), a = bc.indexOf("  const unesc = v =>"), b = bc.indexOf("    return Object.assign(pageOf(t), { cut: true });\n  }", a) + 56;
const K = new Function(bc.slice(i, j) + "\n" + bc.slice(a, b) + "\nreturn { pageOf, finishPage, bodyOf, plainOf };")();
const words = "他把伞往她那边偏了一点，自己半边肩膀淋湿了也没说。".repeat(20);
const head = '<!DOCTYPE html>\n<html lang="zh-CN">\n<head><title>雨天</title><style>p{color:#333}</style></head>\n<body><p>' + words + "</p>\n<script>\nfunction go(){ const s='a\\nb'; for(let i=0;i<3;i++){ setTimeout(() => { add('x'); }, i * 750); } }\n";
const tail = "go();\n</script></body></html>";
test("写全了的一整页：收成一篇，标题取网页的，脚本里的 \\n 不动", () => {
  const r = K.pageOf("```html\n" + head + tail + "\n```");
  assert.equal(r.title, "雨天"); assert.ok(r.body.startsWith("<!DOCTYPE") && r.body.endsWith("</html>"));
  assert.ok(K.bodyOf(r.body).includes("'a\\nb'")); assert.ok(!/setTimeout|color/.test(K.plainOf(r.body)) && K.plainOf(r.body).includes("他把伞"));
});
test("照规矩交 JSON 的、普通正文不归这里管", () => {
  assert.equal(K.pageOf('{"title":"a","body":"<!DOCTYPE html><html></html>"}'), null);
  assert.equal(K.pageOf('```json\n{"body":"<html></html>"}'), null);
  assert.equal(K.pageOf("他笑了一下"), null); assert.equal(K.bodyOf("一\\n二"), "一\n二");
});
test("断在脚本里：接着写，重复的那截去掉", async () => {
  const h = K.pageOf("```html\n" + head); assert.ok(h.half); let n = 0;
  const r = await K.finishPage(h.half, async s => { n++; return "```html\n" + s.slice(-40) + tail + "\n```"; }, 2);
  assert.equal(n, 1); assert.ok(!r.cut); assert.equal(r.body, head + tail);
});
test("接不上：看得见的字够就收成没写完的一篇，不够就说清楚", async () => {
  const r = await K.finishPage(head, async () => { throw new Error("x"); }, 2);
  assert.equal(r.cut, true); assert.doesNotMatch(r.body, /<script/); assert.ok(r.body.includes("他把伞"));
  let n = 0; await assert.rejects(K.finishPage("<!DOCTYPE html><html><body><script>let a=", async () => { n++; }, 0), /写到一半断了/); assert.equal(n, 0);
});
test("接上了：先认网页再解析，别册把它传进去", () => {
  assert.match(R("js/engine.js"), /probe\.pre === "function"[^\n]*\n  let parsed = extractJSON\(raw\)/);
  assert.match(R("js/app.js"), /pre: raw => window\.BieceKit\.pageOf\(raw\), instruction: _bIns/);
});
test("格式选互动网页：提示词换成交一整份 HTML，进度记在这一篇上", () => {
  const app = R("js/app.js"), eng = R("js/engine.js");
  assert.match(bc, /isPage\(st\) \? PAGE_RULE : ""/); assert.match(bc, /pick\(\[\{ k: "text", zh: "普通文字" \}, \{ k: "page", zh: "互动网页" \}\]/);
  assert.match(bc, /bare: true,[^\n]*ls: st\.ls, onLs: v => patchOne\(st\.id, \(\) => \(\{ ls: v \}\)\)/);
  assert.match(app, /window\.BieceKit\.isPage\(st\) \? \{ \.\.\.LONG_WRITE, rawOut:/);
  assert.match(eng, /probe\.rawOut \? probe\.rawOut : "只输出合法 JSON/);
  const r = K.pageOf('<!DOCTYPE html><html><head><title>雨</title><meta name="description" content="雨里接她"></head><body></body></html>');
  assert.equal(r.gist, "雨里接她");
});

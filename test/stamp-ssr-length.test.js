// 她 2026-12-01：SSR 说是很长，实际每节三四句就到选择点 → 篇幅说具体、放在最后；节中小选择一节最多一次、写了大半之后
const test = require("node:test"), assert = require("node:assert/strict");
const app = require("fs").readFileSync(require("path").join(__dirname, "../js/app.js"), "utf8");
test("SSR 一次写完：篇幅放在指令最后，节中小选择放后面", () => {
  const a = app.indexOf("const stampWriteSSR = async"), b = app.indexOf("schemaHint:", a), ins = app.slice(a, b);
  assert.match(ins, /【篇幅】[^"]*一万字上下[^"]*一千字左右/);
  assert.ok(ins.lastIndexOf("【篇幅】") > ins.lastIndexOf("stampPrevLine("), "篇幅那句要排在最后");
  assert.match(ins, /一节中间可以有一次让她选[\s\S]*?写了大半之后/);
  assert.ok(!/停下来让她选一两次/.test(ins));
});
test("SSR 选项是她心里的念头，前面停在要她拿主意的情境里", () => {
  const a = app.indexOf("const stampWriteSSR = async"), b = app.indexOf("schemaHint:", a), ins = app.slice(a, b);
  assert.match(ins, /【选项】[^"]*也可以是你真的问了她一句、选项就是她的几种回法[^"]*底下那几个选项留给她自己看/);
});
test("隐藏结局要特别：不是同一种收法、更长", () => {
  const a = app.indexOf("const stampWriteSSR = async"), b = app.indexOf("schemaHint:", a), ins = app.slice(a, b);
  assert.match(ins, /隐藏的路（hidden:true）[^"]*最特别的那一个[^"]*不是同一种收法[^"]*写得比别的结局更长、更满/);
});

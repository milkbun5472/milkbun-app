// 防 [object Object]（她 2026-12-05：「好多都容易 obj obj，加个测试以后提前发现」）
//
// transShow（还有包它的 tx / TX / STX）吐出来的是 React 元素，不是字符串：
// 跟字符串用 + 拼、塞进 `${}`、或者当 title/placeholder 这种只收字符串的属性，屏幕上就是 [object Object]。
// 正确写法：当成子节点并排放 —— h("div", null, name + "：", tx(line))。
// 真要字符串（提示词、title），用原文，别过 transShow。
const assert = require("assert"), fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..", "js");
const NAMES = ["transShow", "tx", "TX", "STX"];
// 只认真正的 DOM 字符串属性；text/label 这种自家组件的 prop 会被当子节点画，没事
const STR_PROPS = /[{,]\s*(title|placeholder|alt|"aria-label")\s*:\s*$/;
// 从 i（左括号）找配对的右括号；跳过字符串
function close(s, i) {
  let d = 0, q = null;
  for (let j = i; j < s.length; j++) {
    const c = s[j];
    if (q) { if (c === "\\") { j++; continue; } if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === "`") { q = c; continue; }
    if (c === "(") d++; else if (c === ")" && --d === 0) return j;
  }
  return -1;
}
const bad = [];
for (const f of fs.readdirSync(dir).filter(x => x.endsWith(".js"))) {
  const s = fs.readFileSync(path.join(dir, f), "utf8");
  const re = new RegExp("(?<![\\w.$])(" + NAMES.join("|") + ")\\(", "g");
  let m;
  while ((m = re.exec(s))) {
    let a = m.index, b = close(s, a + m[1].length);
    if (b < 0) continue;
    // 函数定义本身（const tx = v => ...transShow(v)...、function transShow(v)）不算
    const lineStart = s.lastIndexOf("\n", a) + 1, line = s.slice(lineStart, s.indexOf("\n", a));
    if (/^\s*(\/\/|\*)/.test(line) || new RegExp("(function\\s+" + m[1] + "\\b|const\\s+\\w+\\s*=\\s*[\\w(), ]*=>)").test(s.slice(lineStart, a))) continue;
    // 「(typeof transShow === "function" ? transShow(x) : x)」整组算一个单位
    const pre = s.slice(Math.max(0, a - 60), a);
    const tern = pre.match(/\(\s*typeof\s+transShow\s*===\s*"function"\s*\?\s*$/);
    if (tern) { const open = a - (pre.length - pre.lastIndexOf("(")); const e = close(s, open); if (e > 0) { a = open; b = e; } }
    const before = s.slice(Math.max(0, a - 40), a).replace(/\s+$/, ""), after = s.slice(b + 1, b + 40).replace(/^\s+/, "");
    const hit = /\+$/.test(before) && !/\+\+$/.test(before) ? "前面用 + 拼"
      : /^\+(?!\+)/.test(after) ? "后面用 + 拼"
      : /\$\{$/.test(before) ? "塞进模板字符串"
      : /String\($/.test(before) ? "被 String() 转成字符串"
      : STR_PROPS.test(before) ? "当只收字符串的属性" : "";
    if (hit) bad.push(f + ":" + (s.slice(0, a).split("\n").length) + " " + hit + "：" + s.slice(a, Math.min(b + 1, a + 70)).replace(/\s+/g, " "));
  }
}
assert.deepEqual(bad, [], "这些地方会显示成 [object Object]——翻译出来的是元素，要并排放，别拼字符串：\n" + bad.join("\n"));
console.log("ok");

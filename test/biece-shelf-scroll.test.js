// 别册架子滑不动（群友 2026-12-07 截图）：多选那次改动括号放错，按月那几组掉出了滚动区，整页卡在一屏里。
//   真的把架子渲染一遍，看结构：顶栏、滚动区（月份在里面）、多选那一条（在滚动区外面、只在多选时有）
const assert = require("assert");
const mem = { x_biece: JSON.stringify([{ id: "a", title: "t", writerId: "c", ts: Date.now() }, { id: "b", title: "u", writerId: "c", ts: Date.now() - 1 }]) };
global.loadJSON = (k, fb) => (k in mem ? JSON.parse(mem[k]) : fb); global.saveJSON = () => true;
global.window = { addEventListener() {}, removeEventListener() {}, dispatchEvent() {} }; global.CustomEvent = function () {};
const h = (t, p, ...k) => ({ t: typeof t === "string" ? t : (t && t.name) || "?", p: p || {}, k: k.flat() });
let selInit = null;
global.React = { createElement: h, useState: v => [typeof v === "function" ? v() : v, () => {}], useEffect() {}, useRef: v => ({ current: v }), Fragment: "F" };
Object.assign(global, { h, useState: (v) => React.useState(v), useEffect() {}, useRef: React.useRef, useTheme: () => ({}), fs: x => x, tx: x => x, F_BODY: "", F_DISPLAY: "",
  Head: function Head() { return null; }, Avatar: function Avatar() { return null; } });
require("../js/biece.js");
const tree = window.BieceApp({ characters: [{ id: "c", name: "c" }] });
const kids = tree.k.filter(Boolean);
assert.equal(kids[0].t, "Head", "顶栏在最上面");
const scroll = kids[1];
assert.ok(/flex-1 overflow-y-auto/.test(scroll.p.className), "第二块是滚动区");
assert.ok(scroll.k.some(x => x && x.p && x.p["data-wk"] === "biecemonth"), "按月那几组在滚动区里面");
assert.equal(kids.length, 2, "不在多选时外面只有顶栏和滚动区");
const row = scroll.k.find(x => x && x.p && /flex items-center/.test(x.p.className || ""));
assert.ok(row && row.k.some(x => x && x.p && x.p["data-wk"] === "biecesel"), "「多选」在写一篇那一排里");
console.log("ok");

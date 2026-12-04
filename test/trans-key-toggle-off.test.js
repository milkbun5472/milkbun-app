// 「译」键关不掉（她 2026-12-04）：Toggle 传的是 v => !v，原来整个函数被当成「开」存进去
const fs = require("fs"), assert = require("assert");
const src = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
const store = {}; global.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
const transKeyOn = () => localStorage.getItem("x_noTranslate") !== "1";
const setTransKeyOn = on => localStorage.setItem("x_noTranslate", on ? "" : "1");
const m = src.match(/transOn, (v => \{ const nv = [^\n]*?setTransKeyOn\(nv\); \})\)/);
assert(m, "两处都要先算出新值"); assert.equal(src.split(m[1]).length - 1, 2);
let st = true; const setTransOn = v => { st = v; };
const fn = eval(m[1]);
fn(v => !v); assert.equal(st, false); assert.equal(transKeyOn(), false, "关掉要存下来");
fn(v => !v); assert.equal(st, true); assert.equal(transKeyOn(), true);
console.log("ok");

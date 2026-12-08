// 「同一个世界」也能写世界观（群里 2026-12-08）
const fs = require("fs"); const assert = require("assert");
const src = fs.readFileSync(__dirname + "/../js/screens.js", "utf8");
const store = {}; global.localStorage = { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); } };
const m = src.match(/const CHAR_WORLDS_KEY[\s\S]*?\nfunction charWorldOf[^\n]*\n/)[0] + src.match(/\/\/ 「同一个世界」也能写世界观[^\n]*\nfunction charWorldLore[^\n]*\n/)[0];
const ui = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8").match(/function charWorldsSave[^\n]*\n/)[0];
const api = new Function(m + ui + "return { charWorldsLoad, charWorldsSave, charWorldLore };")();
api.charWorldsSave({ worlds: [{ id: "w1", name: "古风", lore: "大唐" }], of: {}, sameLore: "赛博城" });
assert.strictEqual(api.charWorldLore(""), "赛博城");
assert.strictEqual(api.charWorldLore("w1"), "大唐");
api.charWorldsSave({ worlds: [], of: { c1: "w1" } });   // 别处改分组不带 sameLore，不许冲掉
assert.strictEqual(api.charWorldLore(""), "赛博城");
api.charWorldsSave({ worlds: [], of: {}, sameLore: "" });
assert.strictEqual(api.charWorldLore(""), "");
console.log("ok");

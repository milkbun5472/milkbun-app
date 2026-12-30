const fs = require("fs"), assert = require("assert"), vm = require("vm");
const c = fs.readFileSync(__dirname + "/../js/components.js", "utf8"), a = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const grab = n => { const i = c.indexOf("function " + n + "("); let d = 0; for (let k = c.indexOf("{", i); k < c.length; k++) { if (c[k] === "{") d++; else if (c[k] === "}" && !--d) return c.slice(i, k + 1); } };
const shelf = [{ id: "a", name: "甲", tpl: { html: "<b>a</b>", fields: [] } }, { id: "b", name: "乙", tpl: { html: "<b>b</b>", fields: [] } }, { id: "c", name: "丙", tpl: { html: "<b>c</b>", fields: [] } }];
const ctx = { Math, loadJSON: k => k === "x_stateTpls" ? shelf : null, STATE_TPL_HTML_MAX: 60000, STATE_TPL_MAX_FIELDS: 10, STATE_TPL_DESC_MAX: 400 };
vm.runInNewContext(["stateTplHtmlFields", "cleanStateTpl", "stateTplFor", "stateTplShelf", "stateTplBoxLive", "stateTplBoxOf", "stateTplRoll", "stateTplForTurn"].map(grab).join("\n") + ";this.roll=stateTplRoll;this.turn=stateTplForTurn;", ctx);
{ const ids = new Set(); for (let i = 0; i < 200; i++) ids.add(ctx.roll({ stateTplBox: ["a", "b"] }, "a").id); assert.strictEqual(ids.size, 2, "纯随机，上一轮那张也抽得到"); }
assert.strictEqual(ctx.roll({ stateTplBox: ["a"] }, "a").id, "a", "只勾一张就固定用它");
assert.strictEqual(ctx.roll({}, null), null, "不勾照旧");
const seen = new Set(); for (let i = 0; i < 200; i++) seen.add(ctx.roll({ stateTplBox: ["a", "b", "c"] }, null).id);
assert.strictEqual(seen.size, 3, "每张都抽得到");
assert.strictEqual(ctx.turn({}, "c").html, "<b>c</b>", "翻当时那张");
assert(/stateExtraSpec\(_tplTurn\)/.test(a) && /st\.tplId = _tplRoll \? _tplRoll\.id : null/.test(a), "回复前抽、收回来照同一张、记 tplId");

assert(/stateTplBox: Array\.isArray\(s\.stateTplBox\)/.test(a), "保存时盲盒那几张要存进去");
console.log("ok");

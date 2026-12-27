// 造物集再放开的几样（她 2026-12-24「都做了吧」）：每一样都有自己的闸，漏一道就是它自己动手了
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
const R = f => fs.readFileSync(__dirname + "/../" + f, "utf8");
const world = () => { const mem = {}, w = { React: { createElement: () => null, useState: () => [], useEffect() {}, useRef: () => ({}) }, loadJSON: (k, d) => k in mem ? JSON.parse(mem[k]) : d, saveJSON: (k, v) => { mem[k] = JSON.stringify(v); return true; } };
  w.window = w; w.globalThis = w; vm.createContext(w); vm.runInContext(R("js/maker-more.js"), w); return { M: w.MakerMore, mem }; };
const m = R("js/maker.js"), app = R("js/app.js"), eng = R("js/engine.js");

test("近况：没挑过人就一个字不记；同一天打开合成一行；删 app 一起收", () => {
  const { M, mem } = world(), a = { id: "a", name: "衣橱" };
  assert.equal(M.addLog(a, "挑了一件"), false); assert.equal(mem.x_makerLog, undefined);
  const b = { ...a, tell: ["c1"] }; M.addLog(b, "", true); M.addLog(b, "", true); M.addLog(b, "挑了\n一件"); M.addLog(b, "挑了 一件");
  assert.deepEqual(M.logs().map(x => [x.t, x.open || 0, x.to[0]]), [["", 2, "c1"], ["挑了 一件", 0, "c1"]]);
  M.dropLog("a"); assert.equal(M.logs().length, 0); assert.match(m, /g\.MakerMore\.dropLog\(id\)/);
});
test("近况喂到每一处：单聊一族走 buildBundle，群和多人通话走私有背景；隔离房和写作精简那份不带", () => {
  assert.match(app, /makerNote: makerNoteFor\(char\),/); assert.match(eng, /ctx\.makerNote && ctx\.makerNote\.trim\(\)\) parts\.push/);
  assert.match(app, /opts\.interop && _pn > 0 && makerNoteFor\(c\)/); assert.match(R("js/chat-rooms.js"), /"makerNote",/); assert.match(eng, /makerNote: "", periodNote: ""/);
  const f = app.slice(app.indexOf("const makerNoteFor ="), app.indexOf("const ctxFor0 =")); assert.match(f, /x\.to\.indexOf\(char\.id\) >= 0/); assert.doesNotMatch(f, /getHours|toLocaleTime/);
});
test("每天一份：默认不开、一天一次、三天没打开就停、有总闸", () => {
  assert.throws(() => world().M.cleanDaily({ ask: "写" }, [], [])); assert.throws(() => world().M.cleanDaily({ ask: "写", saveAs: "__ls" }, [], []));
  const f = app.slice(app.indexOf("const makerDailySweep ="), app.indexOf("// 伸手的那几样（她 2026-12-23）"));
  assert.match(f, /autoRefreshOn\("maker"\)/); assert.match(f, /x\.daily && Date\.now\(\) - \(x\.opened \|\| 0\) < 3 \* 86400000/); assert.match(f, /maxTries: 1/); assert.match(app, /astroSignSweep, makerDailySweep\]/);
  assert.match(m, /requestAppConfirm\("每天给你备一份？"/); assert.match(m, /AutoGate\.claim\("maker\|"/); assert.match(m, /drop\("x_mkDaily_" \+ id\)/);
});
test("衣柜要问、别人的要先选；发出去和录音都要她点", () => {
  assert.match(m, /closet: async[^\n]*allow\([^\n]*seeOk\(\["closet"\]\)/); assert.match(m, /schedule: async[^\n]*allow\(/); assert.match(m, /emotes: async[^\n]*allow\(/);
  assert.match(m, /post: async[^\n]*handAsk\(MM\(\)\.PostPage/); assert.match(m, /record: async[^\n]*handAsk\(MM\(\)\.RecordPage/);
  assert.equal((m.match(/\.onPost\(/g) || []).length, 0);
  assert.match(R("index.html"), /data-src="js\/maker-more\.js/);
});
test("说明书、小窗、执行那头三处对得上", () => {
  const box = R("js/gen-frame.js"); ["log", "daily", "closet", "schedule", "emotes", "post", "record"].forEach(k => { assert.ok(box.includes(k + ":function("), k); assert.match(m, new RegExp("\\n      " + k + ": async"), k); assert.ok(m.includes("- qiu." + k + "("), k); });
});

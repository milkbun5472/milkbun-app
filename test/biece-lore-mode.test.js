const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
const bc = fs.readFileSync(path.join(__dirname, "..", "js/biece.js"), "utf8");
test("别册这篇读哪些世界书：照平常（执笔＋出场的）／只用我挑的／都不读", () => {
  assert.ok(app.includes('const _bLore = st.loreMode === "none" ? ""'));
  assert.ok(app.includes('st.loreMode === "pick" ? (loreRef.current || []).filter(e => e && (st.loreIds || []).indexOf(e.id) >= 0)'));
  assert.ok(app.includes('loreForContext("creative", [w.id].concat(st.castIds || [])'));
  assert.ok(app.includes("worldbook: _bLore, loreWith: () => _bLore"));
});
test("存进这一篇、续写照上一段、默认照平常", () => {
  assert.ok(bc.includes('loreMode: "auto", loreIds: [], useMem: true, fmt: "text" };'));
  assert.ok(bc.includes('loreMode: cont.loreMode || "auto", loreIds: (cont.loreIds || []).slice()'));
  assert.ok(bc.includes('loreMode: ["pick", "none"].indexOf(f.loreMode) >= 0 ? f.loreMode : "auto"'));
  assert.ok(bc.includes('[["auto", "照平常"], ["pick", "只用我挑的"], ["none", "都不读"]]'));
});

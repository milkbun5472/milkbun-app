// 按 App 单独指定线路：认得出是哪个 App；只换全局那几条，角色／群专线和单聊线下通话不动
const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs"); const path = require("path"); const vm = require("vm");
process.chdir(path.join(__dirname, ".."));
const eng = fs.readFileSync("js/engine.js", "utf8");
const a = eng.indexOf("const APP_ROUTE_APPS"), b = eng.indexOf("async function callAI(");
function make(store, ctx) {
  const sb = { localStorage: { getItem: k => store[k] || null }, window: { __routeCtx: ctx } };
  vm.createContext(sb); vm.runInContext(eng.slice(a, b) + ";this.appRouteSwap=appRouteSwap;this.appRouteKeyOf=appRouteKeyOf;", sb); return sb;
}
const main = { id: "m" }, cheap = { id: "c" }, own = { id: "o" };
const ctx = { defaults: ["m"], list: [main, cheap, own] };
test("认 App", () => {
  const s = make({}, ctx);
  assert.equal(s.appRouteKeyOf("集邮·写小卡"), "stamps");
  assert.equal(s.appRouteKeyOf("朋友圈评论"), "moments");
  assert.equal(s.appRouteKeyOf("同人文·写文"), "fanfic");
  assert.equal(s.appRouteKeyOf("聊天回复"), "");
});
test("全局线路换，专线和聊天不换", () => {
  const s = make({ x_appRoutes: JSON.stringify({ stamps: "c" }) }, ctx);
  assert.equal(s.appRouteSwap(main, "集邮·写小卡", "").id, "c");
  assert.equal(s.appRouteSwap(own, "集邮·写小卡", "").id, "o");
  assert.equal(s.appRouteSwap(main, "朋友圈", "").id, "m");
  assert.equal(s.appRouteSwap(main, "集邮·写小卡", "chat").id, "m");
});
test("callAI 进门就换、设置页有那一格", () => {
  assert.match(eng.slice(b, b + 4000), /appRouteSwap\(p,/);
  assert.match(fs.readFileSync("js/screens-ui.js", "utf8"), /h\(AppRoutesBox, \{ t, profiles: list \}\)/);
  assert.match(fs.readFileSync("js/app.js", "utf8"), /window\.__routeCtx = /);
});

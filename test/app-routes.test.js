// 按 App 单独指定线路：认得出是哪个 App；只换全局那几条，角色／群专线和单聊线下通话不动
const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs"); const path = require("path"); const vm = require("vm");
process.chdir(path.join(__dirname, ".."));
const eng = fs.readFileSync("js/engine.js", "utf8");
const a = eng.indexOf("const APP_ROUTE_APPS"), b = eng.indexOf("async function callAI(");
function make(store, ctx) {
  const sb = { loadJSON: (k, fb) => (store[k] ? JSON.parse(store[k]) : fb), window: { __routeCtx: ctx } };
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
test("调用记录里的名字都归进了某个 App（聊天、线下、通话、翻译这几样本来就不归这里）", () => {
  const F = JSON.parse(eng.match(/const CALL_FN_LABEL = Object\.freeze\((\{[^\n]*\})\)/)[1]);
  const G = JSON.parse(eng.match(/const CALL_FILE_LABEL = Object\.freeze\((\{[^\n]*\})\)/)[1]);
  const T = [...eng.match(/const CALL_TAG_LABEL = Object\.freeze\(\{([^\n]*)\}\)/)[1].matchAll(/:\s*"([^"]*)"/g)].map(m => m[1]);
  const s = make({}, ctx);
  const NOT_APP = ["拍一拍后缀", "群线下", "场外问一句", "群里场外问一句", "通话", "问TA答不答应", "聊天回复", "重试", "群聊", "群投票", "拉黑反应", "页面配色", "线下照片", "线下小结", "线下改写", "生图标签", "日文注音", "翻译", "时刻", "加好友", "测试通知", "电台"];
  const left = [...new Set([...Object.values(F), ...Object.values(G), ...T])].filter(x => !s.appRouteKeyOf(x) && !NOT_APP.includes(x));
  assert.deepStrictEqual(left, [], "这些调用没归进任何 App：加进 js/engine.js APP_ROUTE_APPS，或者确实是聊天本身的就加进上面 NOT_APP");
});

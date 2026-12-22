const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const cut = (a, b) => { const i = app.indexOf(a), j = app.indexOf(b, i); assert.ok(i > 0 && j > i, a); return app.slice(i, j); };
const HOUR = 3600000;
// 真跑 forumBackTick：桩照 setMoodFor / bumpAff / forumBackSave 写的形状
function run(back, moodLabel, affLast) {
  const now = Date.now(), toasts = [];
  const code = cut("const FORUM_SULK_RE", "const forumBackSave") + cut("const forumBackTick = () => {", "// 走 ref 拿最新一版") + "forumBackTick();";
  const ref = { current: back };
  const M = Object.create(Math); M.random = () => 0.1;
  new Function("forumBackRef", "forumFollowsRef", "charactersRef", "moodsRef", "makeupSignalFor", "loadJSON", "toast", "addMemEntry", "forumBackSave", "forumBackDecide", "profile", "Math", code)(
    ref, { current: ["c1"] }, { current: [{ id: "c1", name: "甲" }] }, { current: { c1: { label: moodLabel, ts: now - HOUR } } },
    () => ({ on: true, kind: "mood" }), (k, d) => k === "x_affLast" ? affLast : d, t => toasts.push(t), () => {}, n => { ref.current = n; }, () => {}, { name: "我" }, M);
  return { b: ref.current.c1, toasts };
}
const long = () => ({ c1: { on: true, sulkSince: Date.now() - 3 * HOUR } });
test("替她憋屈（好感没掉）不取关；真生她的气才可能取关", () => {
  assert.equal(run(long(), "替她憋屈", {}).b.on, true);
  assert.equal(run(long(), "生气", { c1: { up: true, ts: Date.now() } }).b.on, true);
  assert.equal(run(long(), "生气", { c1: { up: false, ts: Date.now() - 20 * HOUR } }).b.on, true);
  assert.equal(run(long(), "生气", { c1: { up: false, ts: Date.now() - HOUR } }).b.on, false);
});
test("误取关的会自己关回来，不用等他心情变好", () => {
  const b = run({ c1: { on: false, offWhy: "sulk" } }, "心疼又憋屈", {}).b;
  assert.ok(!b.offWhy && b.pendingAt > Date.now());
  const back = run({ c1: { on: false, pendingAt: 1 } }, "憋屈", {});
  assert.equal(back.b.on, true); assert.match(back.toasts[0], /回关了你/);
});
test("好感变动记方向；定时器走 ref", () => {
  assert.match(app, /saveJSON\("x_affLast", [^\n]*up: inc > 0/);
  assert.match(app, /setInterval\(\(\) => forumBackTickRef\.current\(\), 120000\)/);
});

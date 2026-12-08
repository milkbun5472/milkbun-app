// 查手机·片刻（2026-12-03）：读 x_shua 真数据，只看不改
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("fs");
const { loadPhone } = require("./helpers/phone-render.js");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");

const DATA = { handle: "屿白", bio: "随手拍", followers: 120, cpHandle: "白与L",
  mine: [{ id: "v1", caption: "下班路上 #晚霞", tags: ["晚霞", "通勤"], scene: "天边很红", likes: 3, ts: 1, comments: [{ name: "网友", text: "好看" }] }],
  cp: [{ id: "v2", caption: "她睡着了", tags: [], scene: "沙发上", likes: 9, ts: 2, candid: true, comments: [{ name: "嗑糖", text: "啊啊", mine: false }, { name: "白与L", text: "嘘", mine: true }] }],
  said: [{ text: "拍得真好", ts: 3, author: "Lisa", caption: "猫", hers: true }, { text: "笑死", ts: 4, author: "路人", caption: "狗", hers: false, to: "某某" }] };
const char = { id: "c1", name: "沈屿白" };
const flat = n => JSON.stringify(n);

test("三页都渲得出来，情侣号排第一、偷拍有标", () => {
  const P = loadPhone();
  const out = flat(P.PhoneShuaView({ data: DATA, char, onBack: () => {} }));
  assert.match(out, /情侣号/); assert.match(out, /偷拍/);
  ["cp", "mine", "said"].forEach(tab => assert.doesNotThrow(() => loadPhone({ 0: tab }).PhoneShuaView({ data: DATA, char, onBack: () => {} }), tab));
  assert.match(flat(loadPhone({ 0: "said" }).PhoneShuaView({ data: DATA, char })), /在你的视频下/);
});

test("点开一条：评论区出来，文案里写过的话题不再挂第二遍", () => {
  const out = flat(loadPhone({ 1: DATA.mine[0] }).PhoneShuaView({ data: DATA, char }));
  assert.match(out, /好看/);
  assert.match(out, /#通勤/); assert.equal(out.split("#晚霞").length - 1, 1, "晚霞只出现一次");
  assert.doesNotThrow(() => loadPhone({ 1: DATA.cp[0] }).PhoneShuaView({ data: DATA, char }));
});

test("没数据、数据坏了都不炸", () => {
  const P = loadPhone();
  [null, { empty: true }, {}, { mine: "x", cp: null, said: 3 }].forEach(d => assert.doesNotThrow(() => P.PhoneShuaView({ data: d, char })));
});

test("数据来自 x_shua，零写入", () => {
  const i = app.indexOf("const phoneShuaFor = char =>"); assert.ok(i > 0);
  const body = app.slice(i, app.indexOf("\n  };", i));
  assert.match(body, /loadJSON\("x_shua"/);
  assert.doesNotMatch(body, /saveJSON|callAI|runProbe/);
  assert.match(app, /shuaFor: phoneShuaFor,/);
});

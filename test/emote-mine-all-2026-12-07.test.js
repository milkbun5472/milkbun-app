// 贴了名字的那一版，我自己在别人的聊天里也挑得到：新开的「不管贴谁我都能发」（她 2026-12-07）
//   起因是留言板那位：开着「我自己也能发」、把名字贴给了某几位，于是在别人的聊天里
//   选择列表整个是空的、打字也联想不出来——而拍平那份（emotesForCharMine）从来只看 mine，两份对不上。
//   这一份把真正那段 filter 从 app.js 里抠出来跑，不照着它重写一遍（施工规则/anchor-on-code.md）。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const app = R("js/app.js"), ui = R("js/screens-ui.js"), ts = R("js/theme-studio.js"), manual = R("js/assistant-manual.js");

test("贴了名字的那一版：开了「不管贴谁我都能发」就在谁的聊天里都摆", () => {
  const i = app.indexOf("const emotePacksForChar = charId =>");
  const seg = app.slice(i, i + 2200);
  const s = seg.indexOf(".filter(pk => pk.mineAll");
  const e = seg.indexOf("(pk.charIds || []).map(String).includes(String(charId))))", s) + "(pk.charIds || []).map(String).includes(String(charId))))".length;
  const body = seg.slice(s + ".filter(".length, e - 1);
  const f = charId => new Function("maskKeyOf", "charId", "return (" + body + ");")(id => (id === "c_mask" ? "m1" : ""), charId);

  const tagged = { id: "p1", charIds: ["c_a"] };
  assert.equal(f("c_a")(tagged), true, "贴了名字的人那里本来就该摆");
  assert.equal(f("c_b")(tagged), false, "没贴名字的人那里照旧不摆（她 2026-10-16 要的）");
  assert.equal(f("c_b")(Object.assign({ mineAll: true }, tagged)), true, "开了「不管贴谁我都能发」还是挑不到");

  const mask = { id: "p2", fromCharFace: "__me:m2" };
  assert.equal(f("c_mask")(mask), false, "面具对不上的人那里不该摆");
  assert.equal(f("c_mask")(Object.assign({ mineAll: true }, mask)), true, "自己画的那套开了这一格也要在谁那儿都摆");

  assert.equal(f("c_b")({ id: "p3", charIds: [] }), true, "一个名字都没贴的那版照旧哪儿都摆");
});

test("那一格真的摆得出来，开关写的是 mineAll", () => {
  const i = ui.indexOf('"data-part": "mineall"');
  assert.ok(i > 0, "表情包页没有这一行开关");
  const seg = ui.slice(i - 400, i + 1200);
  assert.match(seg, /onUpdatePack\(pack\.id, \{ mineAll: !pack\.mineAll \}\)/, "开关没写进 mineAll");
  assert.match(seg, /pack\.mine !== false && !pack\.global/, "开着「谁都能用」或者关着「我自己也能发」时还摆这一格，那是个没用的开关");
  assert.match(ts, /mineall 不管贴谁我都能发/, "主题工作台的挂点名单没登记（施工规则/four-surfaces-same-context.md）");
  assert.match(manual, /不管贴谁我都能发/, "攻略没跟着改");
});

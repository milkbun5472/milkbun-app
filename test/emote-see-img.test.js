// 她发的表情包，TA 看图还是看字（她 2026-12-09）：表情包页一个开关，默认看字
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const read = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const eng = read("js/engine.js");

function grab(src, name) {
  const i = src.indexOf("function " + name + "(");
  assert.ok(i >= 0, name);
  let d = 0, j = src.indexOf("{", i);
  for (; j < src.length; j++) { if (src[j] === "{") d++; else if (src[j] === "}" && --d === 0) break; }
  return src.slice(i, j + 1);
}

test("开关关着只给字，开着把图也送过去", () => {
  let store = {};
  const loadJSON = (k, d) => (k in store ? store[k] : d);
  const fn = new Function("loadJSON", grab(eng, "emoteSeeImg") + "\n" + grab(eng, "herImageRefsOf") + "\nreturn herImageRefsOf;")(loadJSON);
  const m = { role: "user", kind: "emote", url: "iv_abc", keyword: "开心", content: "[表情] 开心" };
  assert.deepStrictEqual(fn(m), []);
  store.x_emoteSeeImg = true;
  assert.deepStrictEqual(fn(m), ["iv_abc"]);
  assert.deepStrictEqual(fn({ ...m, role: "assistant" }), [], "TA 自己发的不算她发的图");
});

test("网上链接的表情包也能取图", () => {
  assert.match(grab(eng, "imageRefToDataUrl"), /https\?/);
});

test("表情包页有开关、朋友圈也认、钩子登记了", () => {
  const ui = read("js/screens-ui.js");
  assert.match(ui, /"emoseeimgtoggle"/);
  assert.match(ui, /saveJSON\("x_emoteSeeImg"/);
  assert.match(read("js/app.js"), /mom\.emote\.url && typeof emoteSeeImg === "function" && emoteSeeImg\(\)/);
  const ts = read("js/theme-studio.js");
  assert.match(ts, /"emoseeimgrow"/);
  assert.match(ts, /"emoseeimgtoggle"/);
});

test("画出来的表情包注明画的是谁，单聊、群聊、朋友圈都带", () => {
  const app = read("js/app.js");
  assert.match(app, /const emoteDrawnTag = \(url, viewerId\)/);
  assert.match(app, /画的是她自己）」，不再注第二遍/);
  assert.match(app, /照你画的/);
  assert.match(app, /emoteDrawnTag\(m\.url, charId\)/);
  assert.match(app, /b \+= emoteDrawnTag\(m\.url\)/);
  assert.match(app, /emoteDrawnTag\(m\.emote\.url\)/);
});

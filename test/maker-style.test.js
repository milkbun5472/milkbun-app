// 她 2027-01-01：造物集多一页美化，跟秋秋或角色边聊边改一页的 CSS
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const ms = R("js/maker-style.js"), app = R("js/app.js"), mk = R("js/maker.js"), idx = R("index.html");
test("用上／撤下只动自己那一截", () => {
  const g = {}; global.window = g; global.React = { createElement: () => null, useState: () => [], useRef: () => ({}), useEffect: () => {} };
  global.loadJSON = () => []; global.saveJSON = () => true;
  new Function(ms)();
  const M = g.MakerStyle, w = { id: "s1", name: "红", zh: "聊天窗", css: "a{b:c}" };
  const on = M.withBlock("x{}", w);
  assert.match(on, /美化·s1 开始[\s\S]*a\{b:c\}[\s\S]*美化·s1 结束/);
  assert.equal(M.strip(on, "s1"), "x{}");
  assert.equal(M.withBlock(on, Object.assign({}, w, { css: "a{d:e}" })).match(/美化·s1 开始/g).length, 1);
});
test("接上：造物集入口、秋秋／角色两路、回程条回到美化、脚本挂进 index", () => {
  assert.match(mk, /if \(v\.p === "style" && g\.MakerStyle\)/);
  assert.match(app, /const makerStyle = async o =>/);
  assert.match(app, /logLabel: "造物集·一起美化"/);
  assert.match(app, /pk\.back === "maker"\) \{ window\.__openSub = \{ screen: "maker", sub: "__style:"/);
  assert.match(idx, /js\/maker-style\.js\?v=/);
});
test("每一页写进那一页自己那格，某个人的聊天窗／线下写进那个人那格", () => {
  assert.match(ms, /pageCSS: pc/);
  assert.match(ms, /props\.onPatchChatSetting\(w\.charId, \{ customCSS: css \}\)/);
  assert.match(ms, /props\.onPatchOfflineSetting\(w\.charId, \{ customCSS: css \}\)/);
  assert.match(app, /onStyle: makerStyle, onPatchChatSetting:/);
});
test("美化是造物集首页的另一个标签，跟造 app 同一张启事、同一种吊牌", () => {
  assert.match(mk, /\[\["app", "造 app"\], \["style", "美化"\]\]/);
  assert.match(mk, /g\.MakerBits = \{ Top, css, Face, board, Tag, Label, Notice, PickPage, useColors \}/);
  assert.match(ms, /h\(Notice, \{[^\n]*onWay, pics, setPics, title: "想把哪一页改成什么样？"/);
});

// 恋爱剧本：你和一个角色演你们俩自己的相处故事；性格轴、满意度、性格牌、结局，最后 TA 写结局短篇。
const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const C = require("../js/romance-core.js");
const R = f => fs.readFileSync(f, "utf8");
const g = R("js/games.js"), list = R("js/games-list.js"), idx = R("index.html"), ts = R("js/theme-studio.js"), man = R("js/assistant-manual.js"), comp = R("js/romance-game.js");
const seq = xs => { let i = 0; return () => xs[i++ % xs.length]; };

test("牌够多：三章场景牌每章至少八张、每张三个以上选项；性格牌和结局齐全", () => {
  assert.ok(C.SCENES.length >= 24);
  C.CHAPTERS.forEach(c => assert.ok(C.SCENES.filter(s => s.ch === c.n).length >= 8, "第 " + c.n + " 章"));
  C.SCENES.forEach(s => {
    assert.ok(s.opts.length >= 3, s.id);
    s.opts.forEach(o => { assert.ok([-1, 0, 1].includes(o.warm)); Object.keys(o.ax).forEach(a => assert.ok(C.axis(a), s.id + " " + a)); });
  });
  assert.equal(new Set(C.SCENES.map(s => s.id)).size, C.SCENES.length);
  assert.ok(C.DESTINIES.length >= 5);
});

test("发牌：三张性格牌落在三条不同的轴，两人不重样；场景按章排、不重复", () => {
  for (let k = 0; k < 30; k++) {
    const s = C.newGame();
    ["me", "ta"].forEach(w => { assert.equal(s[w].traits.length, 3); assert.equal(new Set(s[w].traits.map(id => C.trait(id).axis)).size, 3); assert.equal(s[w].deal.length, 3); });
    assert.ok(s.me.traits.every(id => s.ta.traits.indexOf(id) < 0));
    assert.equal(s.scenes.length, C.total());
    assert.equal(new Set(s.scenes).size, s.scenes.length);
    const chs = s.scenes.map(id => C.scene(id).ch);
    assert.deepEqual(chs, chs.slice().sort());
  }
});

test("结算：选一样各 +2；不一样各吃对方那一项的冷暖；性格往自己选的那项挪", () => {
  const s = C.newGame(seq([0.1, 0.5, 0.9, 0.3]));
  s.scenes[0] = "c1e";   // 大方认了(warm 1, open+2 lead+1) / 岔开话题(0, open-1) / 当场否认(-1, open-1 close-1)
  let n = C.resolve(s, 0, 0, { line: "是挺配的" });
  assert.equal(n.me.sat, 7); assert.equal(n.ta.sat, 7); assert.ok(n.log[0].same);
  assert.equal(n.me.ax.open, 2); assert.equal(n.ta.ax.lead, 1);
  assert.equal(n.log[0].line, "是挺配的");
  const s2 = C.newGame(); s2.scenes[0] = "c1e";
  n = C.resolve(s2, 0, 2);
  assert.equal(n.me.sat, 4, "她吃 TA 那一项的 -1"); assert.equal(n.ta.sat, 6, "TA 吃她那一项的 +1");
  assert.equal(n.ta.ax.close, -1);
  // 夹在 0~10、-6~6
  const s3 = C.newGame(); s3.me.sat = 10; s3.me.ax.open = 6; s3.scenes[0] = "c1e";
  n = C.resolve(s3, 0, 0); assert.equal(n.me.sat, 10); assert.equal(n.me.ax.open, 6);
});

test("结局：第二章开头必须先定，换只能换一次、最后一幕不能换", () => {
  let s = C.newGame();
  assert.throws(() => C.setDestiny(s, "me", s.me.deal[0]), /第二章/);
  for (let i = 0; i < 3; i++) s = C.resolve(s, 0, 0);
  assert.ok(C.needDestiny(s, "me") && C.needDestiny(s, "ta"));
  assert.throws(() => C.resolve(s, 0, 0), /先定结局/);
  assert.throws(() => C.setDestiny(s, "me", "nope"), /手里没有/);
  s = C.setDestiny(s, "me", s.me.deal[0]);
  s = C.applyTaDestiny(s, { destiny: "", switch: "" });
  assert.equal(s.ta.destiny, s.ta.deal[0], "TA 没写就拿第一张兜底");
  assert.ok(C.canSwitch(s, "me"));
  s = C.setDestiny(s, "me", s.me.deal[1]);
  assert.ok(s.me.switched); assert.throws(() => C.setDestiny(s, "me", s.me.deal[2]), /换过/);
  while (s.i < s.scenes.length - 1) s = C.resolve(s, 0, 0);
  assert.ok(!C.canSwitch(s, "ta"), "最后一幕不能换");
  s = C.resolve(s, 0, 0);
  assert.equal(s.status, "reveal");
});

test("结局判定和计分", () => {
  const s = C.newGame();
  s.me.ax.lead = 3; s.me.sat = 8; s.ta.sat = 7; s.me.destiny = "together"; s.ta.destiny = "mine";
  assert.ok(C.destinyMet(s, "me"));
  assert.ok(!C.destinyMet(s, "ta"), "TA 满意度没她高");
  s.me.destiny = "mine"; assert.ok(C.destinyMet(s, "me"));
  s.me.sat = 3; s.ta.sat = 4; s.me.destiny = "part"; assert.ok(C.destinyMet(s, "me"));
  s.ta.sat = 1; assert.ok(!C.destinyMet(s, "me"));
  s.me.sat = 6; s.ta.sat = 8; s.me.ax.soft = 2; s.me.destiny = "devote"; assert.ok(C.destinyMet(s, "me"));
  s.me.ax.close = -2; s.me.sat = 5; s.ta.sat = 5; s.me.destiny = "free"; assert.ok(C.destinyMet(s, "me"));
  s.me.ax.open = 2; s.ta.sat = 6; s.me.destiny = "even"; assert.ok(C.destinyMet(s, "me"));
  // 性格牌：往牌的方向走到 2
  s.me.traits = ["face", "boss", "softheart"]; s.me.ax.open = -2; s.me.ax.lead = 1; s.me.ax.soft = 2;
  assert.ok(C.traitMet(s.me, "face")); assert.ok(!C.traitMet(s.me, "boss")); assert.ok(C.traitMet(s.me, "softheart"));
  assert.equal(C.score(s, "me"), 2 + (C.destinyMet(s, "me") ? 3 : 0));
  assert.equal(C.verdict(s).me.traits.filter(x => x.met).length, 2);
});

test("TA 的提示词里没有她的底牌，也没有她这一幕还没亮的选择和那句话", () => {
  let s = C.newGame();
  s = C.resolve(s, 1, 0, { line: "第一幕说的话" });
  for (let i = 0; i < 2; i++) s = C.resolve(s, 0, 0);
  s.me.traits = ["face", "boss", "softheart"]; s.ta.traits = ["clingy", "slow", "lazy"];
  s.me.deal = ["devote", "part", "even"]; s.ta.deal = ["together", "mine", "free"];
  s = C.setDestiny(s, "me", "devote");
  const p = C.scenePrompt({ uName: "她", who: "", state: s, sayFree: "" });
  ["爱面子", "爱拿主意", "心软", "全心付出", "好聚好散", "旗鼓相当", "devote", "part", "even"].forEach(w => assert.ok(p.indexOf(w) < 0, "漏了她的牌：" + w));
  ["黏人", "慢热", "怕麻烦", "together", "携手"].forEach(w => assert.ok(p.indexOf(w) >= 0, "TA 自己的牌要在：" + w));
  assert.match(p, /第一幕说的话/, "上一幕她说的那句，TA 下一幕看得到");
  assert.match(p, /"destiny"/); assert.match(p, /"pick"/); assert.match(p, /"thought"/);
  // 组件：问 TA 时只递 state，她手上的 pick / line 等 TA 回来才进 resolve
  assert.match(comp, /C\.scenePrompt\(\{ uName: uName, who: whoFor\([^)]*\), state: s, talk: talk, sayFree: K\.sayFree \}\)/);
  assert.doesNotMatch(comp, /scenePrompt\([^)]*(mine|said|pick)/);
  // 结局那一枪才摊开
  s.ta.destiny = "together";
  while (s.status === "play") s = C.resolve(s, 0, 0);
  const e = C.endingPrompt({ uName: "她", cName: "阿青", who: "", state: s });
  ["爱面子", "全心付出", "黏人"].forEach(w => assert.ok(e.indexOf(w) >= 0, w));
  assert.match(e, /"story"/);
});

test("读 TA 的回答：字母、数字都认；不认得的结局编号当没写", () => {
  let s = C.newGame(); s.ta.deal = ["together", "mine", "free"];
  assert.equal(C.readReply(s, { pick: "b" }).pick, 1);
  assert.equal(C.readReply(s, { pick: 3 }).pick, 2);
  assert.equal(C.readReply(s, { pick: "Z" }), null);
  assert.equal(C.readReply(s, { pick: "A", destiny: "part" }).destiny, "");
  assert.deepEqual(C.readReply(s, { pick: "A", say: "一句" }).say, ["一句"]);
});

test("挂进小游戏柜：目录、分派、懒加载、桌布颜色、开局页、攻略", () => {
  assert.match(list, /key: "romance", emoji: "🎭", zh: "恋爱剧本"[^}]*min: 2, max: 2/);
  assert.match(g, /if \(session\.game\.key === "romance" && window\.RomanceCore && window\.RomanceGame\) return h\(window\.RomanceGame,/);
  const a = idx.indexOf('data-src="js/romance-core.js?v='), b = idx.indexOf('data-src="js/romance-game.js?v='), c = idx.indexOf('data-src="js/games.js?v=');
  assert.ok(a > 0 && b > a && c > b);
  assert.match(g, /romance: +\{ paper: "#/); assert.match(g, /romance: \["#/);
  assert.match(g, /game\.key !== "lingxi" && game\.key !== "romance"\);/);
  assert.match(g, /useState\(game\.key === "romance"\)/);
  assert.match(man, /\*\*恋爱剧本：\*\*[^\\]*亮牌/);
  assert.match(man, /换一个结局/);
});

test("新挂点都是写死的字面量，并且登记在小游戏页；字号跟着缩放、没有渐变", () => {
  // 挂点名有的直接写在 "data-wk" 上，有的经 box / btn / dCard 递进去——都是 "romance…" 这样的字面量
  const wk = [...comp.matchAll(/"(romance[a-z]+)"/g)].map(m => m[1]);
  assert.ok(new Set(wk).size >= 14);
  const games = ts.slice(ts.indexOf('zh:"小游戏"'), ts.indexOf('zh:"小游戏"') + 80000);
  new Set(wk).forEach(k => assert.ok(games.indexOf('["' + k + '"') >= 0, k + " 没登记"));
  assert.doesNotMatch(comp, /fontSize: \d/);
  assert.doesNotMatch(comp, /gradient/);
  assert.doesNotMatch(comp, /maxTokens/);
  // TA 写的心里话、结局标题和正文都过 transShow
  assert.match(comp, /show\(r\.thought\)/); assert.match(comp, /show\(s\.ending\.story\)/); assert.match(comp, /show\(s\.ending\.title\)/);
});
test("恋爱剧本能单独说一句，TA 马上接（她 2026-12-05）：走公共的 seatTalk，不摆底牌", () => {
  const ui = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "romance-game.js"), "utf8");
  assert.match(ui, /const talkNow = \(\) =>/);
  assert.match(ui, /K\.talk\(api, \[\{ name: cName/);
  assert.match(ui, /"romancetalk"/);
  assert.doesNotMatch(ui.slice(ui.indexOf("const talkNow"), ui.indexOf("const submit")), /traits|deal|destiny/, "单独说话那一枪不许摆底牌");
});
test("ABCD（她 2026-12-05）：现编的场景、押对方选哪项、猜结局、亮牌前先谈、剧情接着上一幕", () => {
  const C = require("../js/romance-core.js");
  let s = C.newGame();
  assert.equal(C.ready(s), false, "每一幕开局先编");
  const w = C.writePrompt({ uName: "她", cName: "TA", state: s, memo: "去过海边" });
  assert.match(w, /去过海边/); assert.match(w, /这是第一幕/);
  assert.doesNotMatch(w, new RegExp(s.me.traits.map(id => C.trait(id).name).join("|")), "编剧看不到底牌");
  assert.equal(C.readScene(s, { title: "x", text: "y", opts: [{ t: "a", axis: "bad" }] }), null);
  const sc = C.readScene(s, { title: "雨天", text: "下雨了", opts: [{ t: "撑伞", axis: "close", dir: 1, size: 1, warm: 1 }, { t: "跑", axis: "lead", dir: -1, size: 2, warm: 0 }, { t: "等", axis: "serious", dir: 1, size: 1, warm: -1 }] });
  s = C.settleScene(s, sc); assert.equal(C.current(s).title, "雨天");
  s = C.resolve(s, 0, 1, { guessMe: 1, guessTa: 0 });
  assert.equal(s.me.reads, 1); assert.equal(s.ta.reads, 1);
  s = C.settleScene(s, null);
  assert.match(C.writePrompt({ uName: "她", cName: "TA", state: Object.assign({}, s, { ready: [true] }) }), /接着上一幕「雨天」/);
  assert.match(C.scenePrompt({ uName: "她", state: s, talk: "她：你会选哪个" }), /这一幕亮牌前你们聊的/);
  assert.match(C.talkWhy({ state: s, uName: "她", said: "猜猜我" }), /别直接说出来/);
  const g = C.setDestGuess(s, "me", "together"); assert.equal(g.me.destGuess, "together");
});

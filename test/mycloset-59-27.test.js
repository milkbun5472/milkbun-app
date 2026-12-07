// 我的衣柜（她 2026-09-01：「我的衣柜在哪儿设置，也给我搞个 AI 调用用关键词生成
// 几套，再加上可以自己填」）。
// ⚠️在这之前【压根没有正门】：x_myCloset 只能在情侣空间→照相馆里点「配一身约会装」
// 才长得出来，一次一身、还绑着某个角色——她问「在哪儿设置」是问不出来的。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8");
const app = R("app.js"), scr = (R("screens.js") + "\n" + R("screens-ui.js")), comp = R("components.js"), core = R("core.js");
const cut = (s, a, b) => { const i = s.indexOf(a); return s.slice(i, s.indexOf(b, i + a.length)); };

test("有正门：在微信「我」那一屏，一条路由、一页", () => {
  // v59.27 曾经在主屏单开一格，她当天说「删掉独立入口，放微信聊天『我的』那里吧，
  // 刚好人设也是在那里写的」——她的衣服和她的人设是同一类东西。
  assert.ok(comp.indexOf('mycloset: { kind: "app"') < 0, "主屏那一格又长回来了");
  assert.ok(comp.indexOf('"carry", "mycloset"') < 0, "默认布局里还摆着");
  // ⚠️只问【色相表】那一张：v63.44 起 core.js 里多了一份 SCREEN_ZH（全库页名单），
  //   衣柜是一页真的页面，本来就该在那份里。原来这条写成「core.js 里不许出现
  //   mycloset:」，那是拿文件当表查——多一张表就误伤。
  const hue = cut(core, "const APP_TONE_HUE = {", "\n};");
  assert.ok(hue.indexOf("mycloset:") < 0, "色相表里还留着一条没人用的");
  assert.match(comp, /onClick: onOpenMyCloset,/, "「我」那一屏上没有这一行");
  assert.match(comp, /"我的衣柜"\), h\("div", \{/, "那一行没有名字");
  assert.match(comp, /\n  onOpenMyCloset,/, "组件没收这个 prop");
  assert.match(app, /onOpenMyCloset: \(\) => (?:\{ setClosetBack\("messages"\); )?setScreen\("mycloset"\)/, "点了没人接");   // 2026-12-07 进门记下从「我」那页来，退出回去
  assert.match(app, /screen === "mycloset"\) body = h\(MyCloset, \{/, "没有路由");
  assert.match(scr, /function MyCloset\(\{ profile, data, busy, onGen, onAdd, onDrop, (?:onEdit, )?(?:onRenameOcc, )?(?:onPin, )?onBack(?:, masks, maskKey, onMask(?:, hasIn, onToggleMask(?:, shots)?)?)? \}\)/, "没有这一页");
  // 整页，不是半窗（施工规则/no-half-sheet.md）
  const ui = cut(scr, "function MyCloset({", "\nfunction ");
  assert.ok(ui.indexOf("h(Sheet") < 0, "用半窗了");
  assert.match(ui, /className: "h-full flex flex-col"/, "不是整页骨架");
  assert.match(ui, /className: "flex-1 min-h-0 overflow-y-auto/, "正文不是那个主滚动容器");
});

test("关键词生成：一次四身，不灌角色上下文", () => {
  const gen = cut(app, "  const myClosetGen = async keywords => {", "\n  };");
  // ⚠️不许走 runProbe：它一定要 buildBundle，而 buildBundle 要角色，没有就炸在
  // ctx.char.name 上（浏览器里报的就是 Cannot read properties of undefined）。
  // 而且这一条是关于【她自己】的，灌一份角色上下文既没用又要花钱。
  // ⚠️剥掉注释行再核：app.js 里那条说明本身就写着 runProbe，不剥会撞自己
  const bare = gen.split("\n").filter(l => !/^\s*\/\//.test(l)).join("\n");
  assert.ok(bare.indexOf("runProbe") < 0, "又走 runProbe 了，没有角色就会炸");
  assert.match(gen, /extractJSON\(await callAI\(bgActive \|\| active,/, "没自己拼一份最小 system");
  assert.match(gen, /配 4 身衣服/, "不是一次四身");
  assert.match(gen, /【她给的关键词】/, "关键词没发过去");
  assert.match(gen, /【她没给方向】|【她没给关键词】/, "留空那一档没兜住");
  assert.match(gen, /(?:profile|_mp)\.persona \? "\\n【她是这样一个人】/, "没带上她的人设，配出来换谁都能穿");
  assert.match(gen, /柜子里已经有这几身，别再配一样的/, "没避重，会配出一模一样的");
  // 这一栏最容易写坏的方向：写成时尚杂志的搭配建议
  assert.match(gen, /别用「知性优雅」「气场全开」这类换谁都贴得上的词/, "没挡住那种换谁都成立的形容词");
  assert.match(gen, /四身要【真的不一样】/, "没要求四身拉得开");
  assert.match(gen, /rows\.slice\(0, 6\)/, "模型多给几身没收口");
});

test("也能自己挂、拿得掉，且不会越攒越多", () => {
  const put = cut(app, "  const myClosetPut = (box, occ, set) => {", "\n  };");
  assert.match(put, /String\(occ \|\| ""\)\.trim\(\)\.slice\(0, 8\) \|\| "平常"/, "场合没兜底，空的会散成一堆无名格");
  assert.match(put, /if \(!one\.name\) return box;/, "没名字也往里塞");
  // 有上限，但满了是【不挂】，不是把最老的挤掉（群友 2026-10-13：「生成新的之后旧的就会被覆盖」）
  assert.match(put, /if \(\(cur\[i\]\.sets \|\| \[\]\)\.length >= MYCLOSET_MAX_SETS\) return box;/, "一个场合里没有上限，或者满了在挤旧的");
  // 分类满了挂进现成最空的那一格（2026-10-31），全满才不挂——还是不挤旧的
  assert.match(put, /if \(cur\.length >= MYCLOSET_MAX_OCC\) \{/, "场合数没有上限");
  assert.match(put, /if \(k < 0\) return box;/, "全满了还在挤旧的");
  const P = new Function("MYCLOSET_MAX_OCC", "MYCLOSET_MAX_SETS", "return " + put.slice(put.indexOf("(box, occ, set) =>")) + "\n  };")(2, 2);
  let box = {};
  ["一", "二", "三"].forEach(n => { box = P(box, "平常", { name: n }); });
  assert.deepEqual(box.closet[0].sets.map(x => x.name), ["二", "一"], "满了还把老的挤掉了");
  box = P(box, "上班", { name: "甲" }); box = P(box, "约会", { name: "乙" });
  assert.deepEqual(box.closet.map(g => g.occasion), ["上班", "平常"], "场合满了还把老的一类挤掉了");
  // 同一个场合挂到同一格里，不是每次新开一格
  assert.match(put, /cur\.findIndex\(g => g && String\(g\.occasion \|\| ""\) === occasion\)/, "同名场合会开出好几格");
  const add = cut(app, "  const myClosetAdd = (occ, name, note) => {", "\n  };");
  assert.match(add, /if \(!String\(name \|\| ""\)\.trim\(\)\) \{ toast/, "空的也能挂进去");
  const drop = cut(app, "  const myClosetDrop = (occ, name) => {", "\n  };");
  assert.match(drop, /\.filter\(g => \(g\.sets \|\| \[\]\)\.length\)/, "拿空了的场合还留着一个空格子");
  // 存的是同一份，照相馆那条路照旧
  assert.match(app, /next = myClosetPut\(cur0, occ, \{ name: name, note: note \}\);/, "自己挂的没走同一个口");
  assert.match(app, /nextMine = myClosetPut\(_mine0, occ, setOf\(d && d\.hers\)\);/, "照相馆配一对那条路没走同一个口");
  assert.ok(!/next\.slice\(0, 8\)/.test(app), "配一对那条路又自己写了一份会挤旧衣服的");
});

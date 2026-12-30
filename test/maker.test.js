"use strict";
// 造物集：自己造的 app 关在断网的小窗里，资料不经过它（她 2026-12-24）
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
function world() {
  const mem = {};
  const w = { React: { createElement: () => null, useState: () => [], useEffect() {}, useRef: () => ({}) }, loadJSON: (k, d) => k in mem ? JSON.parse(mem[k]) : d, saveJSON: (k, v) => { mem[k] = JSON.stringify(v); return true; }, dropStored: k => { delete mem[k]; }, dispatchEvent() {}, console, setTimeout, clearTimeout };
  w.window = w; w.globalThis = w; w.CustomEvent = function () {}; w.document = undefined; vm.createContext(w);
  for (const f of ["js/gen-frame.js", "js/phone-custom.js", "js/maker-sample-inn.js", "js/maker-samples.js", "js/maker-sample-day.js", "js/maker-hands.js", "js/maker-build.js", "js/maker.js", "js/maker-more.js", "js/maker-link.js"]) { try { vm.runInContext(R(f), w, { filename: f }); } catch (e) { if (f !== "js/phone-custom.js") throw e; } }
  return { w, mem };
}
const unq = s => s.replace(/&quot;/g, '"').replace(/&amp;/g, "&");

test("小窗断网：两层都有 CSP，外层还管着里面跳不出去", () => {
  const { w } = world(), G = w.GenFrame;
  for (const d of ["default-src 'none'", "frame-src 'none'", "form-action 'none'", "base-uri 'none'"]) assert.ok(G.APP_CSP.includes(d), d);
  assert.doesNotMatch(G.APP_CSP, /https?:|\*|connect-src/);
  assert.doesNotMatch(G.APP_SANDBOX, /allow-same-origin|allow-top-navigation|allow-popups/);
  const out = G.appDoc("<!-- <head> --><p>x</p>", {}, 2);
  assert.ok(out.indexOf("Content-Security-Policy") < out.indexOf("<iframe"));
  const inner = unq(out.slice(out.indexOf("srcdoc=\"") + 8));
  assert.ok(inner.indexOf("Content-Security-Policy") < inner.indexOf("<!-- <head>"), "我们那段要排在它的任何一行前面");
  assert.match(G.appDoc("<p>x</p>", {}, 1), /Content-Security-Policy[\s\S]*<p>x<\/p>/);
});
test("它自己带的 CSP 和自动跳转去掉；存过的字里有 </script> 也闭不掉我们那段", () => {
  const { w } = world(), one = w.GenFrame.appDoc('<meta http-equiv="refresh" content="0;url=x"><p>x</p>', { ls: { a: "</script><b>" } }, 1);
  assert.doesNotMatch(one, /http-equiv="refresh"/); assert.ok(!one.includes("</script><b>"));
});
test("导出再导入：名字、介绍、代码一字不差", () => {
  const { w } = world(), M = w.Maker, html = "<!doctype html><html><body><p>--> 你好</p></body></html>";
  const r = M.readFileText(M.packFile({ name: "甲-->乙", desc: "<b>一句" }, html));
  assert.equal(r.name, "甲-->乙"); assert.equal(r.desc, "<b>一句"); assert.equal(r.html, html);
  assert.throws(() => M.readFileText("只是一段话"), /没有网页代码/);
});
test("写到一半断了要说出来，不能装上去", () => {
  const { w } = world();
  assert.throws(() => w.Maker.parseBuilt("<!doctype html><html><body><script>let a"), /断了|没写出/);
});
test("删掉 app：清单、代码、存的东西都没有", () => {
  const { w, mem } = world(), M = w.Maker, a = M.newApp({ name: "一", html: "<p>1</p>" });
  M.putData(a.id, "k", 1); assert.equal(M.dataOf(a.id).k, 1); M.delApp(a.id);
  assert.equal(M.listAll().length, 0); assert.ok(!Object.keys(mem).some(k => k.includes(a.id)));
});
test("样板都是完整的一份：有名字、介绍，脚本能过语法，只用说明书里有的能力", () => {
  const { w } = world(); assert.equal(w.MakerSamples.length, 5);
  for (const s of w.MakerSamples) { const r = w.Maker.readFileText(s); assert.ok(r.name && r.desc); assert.match(s, /<\/html>$/); assert.doesNotMatch(s, /https?:\/\//);
    const js = /<script>\n([\s\S]*?)<\/script>/.exec(s)[1]; new vm.Script(js);
    for (const m of js.matchAll(/qiu\.(\w+)/g)) assert.ok(w.Maker.SPEC.includes("qiu." + m[1]), m[1]); }
});
test("没经过选人页的角色一律不认；花调用的两样都先过闸", () => {
  const s = R("js/maker.js");
  assert.match(s, /const ids = allow\(o\.who\)/); assert.match(s, /const id = allow\(o && o\.who\)\[0\]/);
  assert.match(s, /const work = async fn => \{ await gate\(\)/); assert.match(s, /e\.source !== w/);
  assert.match(s, /return work\(async \(\) =>/); assert.match(s, /return work\(\(\) => pr\.current\.onSay/);
});
test("主屏：每个造好的 app 一个图标，点开进造物集那一个", () => {
  assert.match(R("js/components.js"), /REG\["mk_" \+ a\.id\]/); assert.match(R("js/app.js"), /\/\^mk_\/\.test\(k\)/);
  assert.match(R("index.html"), /data-lazy="maker" data-src="js\/maker-samples\.js[^\n]*\n[^\n]*js\/maker-sample-day\.js[^\n]*\n[^\n]*js\/maker-hands\.js[^\n]*\n[^\n]*js\/maker-build\.js[^\n]*\n[^\n]*js\/maker\.js/);
});
test("一起造：只交上次动手以后聊的；没说话不许动手；收掉的桌子不会被晚到的话写回来", () => {
  const { w, mem } = world(), M = w.Maker, id = M.newDesk("c1");
  assert.equal(M.deskWant(M.deskOf(id), "我", "甲"), "");
  M.deskSay(id, [{ role: "user", content: "旧的" }, { role: "assistant", content: "行" }, { role: "note", content: "改好了" }, { role: "user", content: "新的" }]);
  const t = M.deskWant(Object.assign(M.deskOf(id), { cut: 2 }), "我", "甲"); const now = t.split("〔这一次要做的〕")[1]; assert.match(now, /我：新的/); assert.doesNotMatch(now, /旧的/); assert.match(t, /旧的[\s\S]*〔这一次/); assert.doesNotMatch(t, /改好了/);
  assert.equal(M.desksOpen().length, 1); M.dropDesk(id); M.deskSay(id, [{ role: "assistant", content: "晚到" }]);
  assert.equal(M.deskOf(id), null); assert.ok(!Object.keys(mem).some(k => k.includes(id)));
});
test("一起造：TA 说话不会自己动手，写代码只从按钮来；和谁一起做不跟着导出", () => {
  const s = R("js/maker.js"), talk = s.slice(s.indexOf("function startTalk("), s.indexOf("function newApp") > s.indexOf("function startTalk(") ? undefined : s.indexOf("function packFile"));
  assert.doesNotMatch(talk, /startBuild\(/);
  const { w } = world(); assert.doesNotMatch(w.Maker.packFile({ name: "一", mate: "c1", desk: "d1" }, "<p>1</p>"), /c1|d1/);
});
test("写东西带全套：一个人走单聊那份 buildBundle，好几个人每人都有心情、关系、好感、记忆", () => {
  const a = R("js/app.js"), w = a.slice(a.indexOf("const makerWrite"), a.indexOf("const makerSay")), s = a.slice(a.indexOf("const castSheet"), a.indexOf("const makerWrite"));
  assert.match(w, /return buildBundle\(x\)/); assert.match(w, /state: true/); assert.match(w, /withChat: o\.chat !== false/);
  for (const k of ["moodLabel", "affinity", "aMood", "schedNow", "personaGrown", "coupleStatusLines", "herStableLines"]) assert.ok(s.includes(k), k);
  assert.match(R("js/maker.js"), /chat: o\.chat !== false/);
});
test("顶栏跟着 app 自己的颜色，不是写死主题色", () => {
  const { w } = world(); assert.match(w.GenFrame.appDoc("<p>x</p>", {}, 1), /theme-color[\s\S]*__bar/);
  assert.match(R("js/maker.js"), /bg: barBg, ink: barInk/); assert.match(w.Maker.SPEC, /theme-color/);
});
const PAT = l => l.map(([a, b]) => "@@原文\n" + a + "\n@@改成\n" + b + (b ? "\n" : "") + "@@完").join("\n") + "\n@@全部写完";
test("只改那几段：一字不差、缩进走样都贴得上；有两处能对上、找不到的不许乱贴", () => {
  const B = world().w.MakerBuild, html = "<p>\n  <b>一</b>\n  <i>x</i>\n</p>\n<i>x</i>";
  const go = l => B.applyPatch(html, B.parsePatch(PAT(l)));
  assert.equal(go([["  <b>一</b>", "  <b>$& 二</b>"]]).html, html.replace("一", () => "$& 二"));
  assert.equal(go([["<b>一</b>\n<i>x</i>", "  <u>三</u>"]]).html, "<p>\n  <u>三</u>\n</p>\n<i>x</i>");
  assert.equal(go([["  <b>一</b>\n", ""]]).miss.length, 0);
  assert.equal(go([["<i>x</i>", "y"]]).miss[0].why, "many"); assert.equal(go([["<s>没有</s>", "y"]]).miss[0].why, "none");
});
test("脚本读不通查得出来，图标那段 svg 不算脚本", () => {
  const B = world().w.MakerBuild; assert.equal(B.syntaxBad("<script>(async () => { await qiu.me(); })()</script>"), "");
  assert.notEqual(B.syntaxBad("<script>let a = ;</script>"), ""); assert.match(B.syntaxBad("<script>\nconst top = 1;</script>"), /top/); assert.equal(B.syntaxBad("<script>{\n  const top = 1; }</script>"), ""); assert.equal(B.syntaxBad('<script type="image/svg+xml"><svg></svg></script>'), "");
});
test("写断了接着写：接口重复的几个字去掉；半路断线从写好的那截接；一直写不完要停", async () => {
  assert.equal(world().w.MakerBuild.joinCut("<b></div>\n</div>\n</div>\n", "</div>\n</div>\n<p>"), "<b></div>\n</div>\n</div>\n</div>\n</div>\n<p>");
  const B = world().w.MakerBuild, full = "<!doctype html><html><body>" + Array.from({ length: 80 }, (_, i) => "<p>第" + i + "行 abcdefgh</p>").join("") + "</body></html>", up = () => {};
  const sofars = []; let r = await B.writeAll(async (i, sofar) => { sofars.push(sofar.length); return sofar ? full.slice(sofar.length - 20) : full.slice(0, 700); }, "", B.doneHtml, up);
  assert.equal(r.text, full); assert.deepEqual(sofars, [0, 700]);
  let n = 0; r = await B.writeAll(async (i, sofar, on) => { if (!n++) { on(full.slice(0, 900)); throw new Error("断线"); } return full.slice(sofar.length); }, "", B.doneHtml, up); assert.equal(r.text, full);
  n = 0; await assert.rejects(B.writeAll(async () => { n++; return "<html>" + n + "一直写不完的一大段"; }, "", B.doneHtml, up), /还没写完/); assert.ok(n <= 5);
  await assert.rejects(B.writeAll(async () => { throw new Error("没钱了"); }, "", B.doneHtml, up), /没钱了/);
});
test("改坏了不存：对不上、读不通都报出来", async () => {
  const { w } = world(), cur = "<!doctype html><html><body><p>一</p><script>let a = 1;</script></body></html>", go = l => w.Maker.writeCode({ onBuild: async () => PAT(l) }, "", cur, () => {});
  assert.match((await go([["let a = 1;", "let a = 2;"]].map(x => [cur, cur.replace(x[0], x[1])]))).html, /a = 2/);
  await assert.rejects(go([["没有这句", "x"]]), /对不上/); await assert.rejects(go([[cur, cur.replace("= 1", "= ")]]), /读不通/);
});
test("app 存图：图进图库、格子里只留记号，读回来一样，没人提到的收掉", async () => {
  const { w } = world(), M = w.Maker, lib = new Map(), gone = [];
  w.idbImgPut = async (k, b) => { lib.set(k, b); }; w.idbImgDel = async k => { gone.push(k); lib.delete(k); };
  w.fetch = async u => ({ blob: async () => u }); w.imageRefToDataUrl = async k => lib.get(k) || null;
  const pic = "data:image/jpeg;base64," + "A".repeat(4000), known = new Map(), v = { list: [{ pic, t: "一" }, { pic, t: "二" }] };
  const kept = await M.stow("a1", v, known); assert.ok(JSON.stringify(kept).length < 300); assert.equal(lib.size, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(await M.unstow(kept, known))), v);
  M.putKept("a1", "x", kept, known); M.putKept("a1", "y", kept, known); M.putKept("a1", "x", null, known); assert.equal(gone.length, 0);
  M.putKept("a1", "y", null, known); assert.equal(gone.length, 1); assert.equal(known.size, 0);
});
test("画图和世界书：说明书写了、没挑过的世界书不认", () => {
  const s = R("js/maker.js"); assert.match(world().w.Maker.SPEC, /qiu\.draw[\s\S]*qiu\.lore/); assert.match(s, /要先挑世界书/); assert.match(R("js/gen-frame.js"), /draw:function[\s\S]*lore:function/);
  assert.match(R("js/app.js"), /onDraw: makerDraw,[\s\S]{0,300}loreEntries/);
});
test("样板的脚本都读得通；小旅馆把每样能力都用上了", () => {
  const { w } = world(); for (const x of w.MakerSamples) assert.equal(w.MakerBuild.syntaxBad(x), "");
  for (const k of ["write", "say", "draw", "pick", "cast", "lore", "send", "remember", "wait", "save", "load", "now"]) assert.match(w.MakerSamples[0], new RegExp("qiu\\." + k + "\\("), k);
});
test("转发和记住都要她点头，图先当照片发、卡在聊天里认得", () => {
  const s = R("js/maker.js"), a = R("js/app.js"); assert.match(s, /send: async \(\[o\]\) => outAsk\("send", o\), remember: async \(\[o\]\) => outAsk\("mem", o\)/); assert.match(world().w.Maker.SPEC, /qiu\.send[\s\S]*qiu\.remember/);
  assert.match(a, /kind: "makershare"/); assert.match(R("js/components.js"), /kind === "makershare"\) return MakerShareCard/); assert.match(a, /onSend: makerSend,\n\s*onRemember: makerRemember/);
});

test("小窝：造物集能传、能导，再导一次是换成新版；小窝那头认了才摆出来", () => {
  const nest = R("js/nest.js"), watch = R("js/nest-watch.js"), maker = R("js/maker.js");
  const M = world().w.Maker, f = b => '<!--qiu-app {"name":"钓鱼","desc":"d"}-->\n<html><body>' + b + "</body></html>";
  const a = M.putNest(f("一"), "钓鱼", "n1"); M.putData(a.app.id, "k", 1); const b = M.putNest(f("二"), "钓鱼", "n1"), c = M.putNest(f("三"), "钓鱼", "n2");
  assert.equal(b.app.id, a.app.id); assert.equal(b.updated, true); assert.match(M.htmlOf(a.app.id), /二/); assert.equal(M.dataOf(a.app.id).k, 1); assert.notEqual(c.app.id, a.app.id); assert.equal(M.listAll().length, 2);
  assert.match(nest, /key: "maker", zh: "造物集"[^\n]*hidden: !\(window\.NestWatch\.makerOn/);
  assert.match(nest, /if \(kind === "maker"\) return makerInto\(payload, title, opts && opts\.id\)/);
  assert.match(nest, /await importInto\(d\.kind, d\.payload, d\.title, props, \{ id \}\)/);
  assert.match(watch, /list\?kind=maker/); assert.match(watch, /MAKER_KEY = "qq_nestMaker"/);
  assert.match(maker, /__nestPending = \{ kind: "maker"/);
});
test("伸手的那几样：说明书、小窗、宿主三头对得上，都要她点头", () => {
  const s = R("js/maker.js"), boot = R("js/gen-frame.js"), a = R("js/app.js"), spec = world().w.Maker.SPEC;
  for (const k of ["photo", "remind", "event", "speak", "hush", "life", "widget"]) { assert.ok(spec.includes("qiu." + k + "("), k); assert.match(boot, new RegExp(k + ":function"), k); assert.match(s, new RegExp("\\n      " + k + ": async|, " + k + ": async"), k); }
  assert.match(s, /handAsk\(MH\.PlanPage/); assert.match(s, /让「" \+ app\.name \+ "」看一眼/); assert.match(s, /if \(!\(await ttsCached|voice\.speak\(p, text, S\(o\.emo\), gate, !!o\.quiet, o\.lips && part\)/);
  assert.match(a, /onRemind: makerRemind,\n\s*onEvent: makerEvent,\n\s*onLife: makerLife/); assert.match(a, /imageDataUrls: o\.images/);
  const life = a.slice(a.indexOf("const makerLife"), a.indexOf("工作间里TA说的话")); assert.doesNotMatch(life, /period|location:|note:/);
});
test("递过来的东西要收拾：假日期、网址图、脚本都不收", () => {
  const H = world().w.MakerHands, d = new Date(2026, 11, 23);
  assert.deepEqual(JSON.parse(JSON.stringify(H.pics(["https://x/y.png", "data:text/html;base64,aa", "data:image/png;base64,aa"]))), ["data:image/png;base64,aa"]);
  const p = H.cleanPlan("remind", { title: " 吃药 ", date: "2027-02-31", time: "8:05", repeat: "daily" }, d); assert.equal(p.date, "2026-12-23"); assert.equal(p.time, "08:05"); assert.equal(p.repeat, "daily");
  assert.equal(H.cleanPlan("event", { title: "x", time: "25:00", repeat: "daily" }, d).repeat, "none"); assert.throws(() => H.cleanPlan("remind", {}, d), /没说/);
  const w = H.cleanWidget('<style>a{}</style><meta http-equiv="refresh" content="0;url=//x"><script>1</script><b>三</b>'); assert.equal(w, "<style>a{}</style><b>三</b>"); assert.throws(() => H.cleanWidget("<script>1</script>"), /没给/);
  assert.deepEqual(JSON.parse(JSON.stringify(H.lifeKinds(["ledger", "wallet"]))), ["ledger"]);
});
test("主屏那一小块：日子自己走，不给脚本和网", () => {
  const c = R("js/components.js"), fn = c.slice(c.indexOf("function homeAppFaceFill"), c.indexOf("function HomeAppFace(")), fill = new Function(fn + ";return homeAppFaceFill")();
  assert.equal(fill("{{until:2027-01-02}}|{{since:2026-12-20}}|{{month}}/{{day}} {{weekday}}", new Date(2026, 11, 23, 23, 50)), "10|3|12/23 星期三");
  assert.notEqual(fill("{{daily:甲|乙}}", new Date(2026, 11, 23, 1)), fill("{{daily:甲|乙}}", new Date(2026, 11, 24, 1)));
  const f = c.slice(c.indexOf("function HomeAppFace("), c.indexOf("function HomeMakerWidget")); assert.match(f, /sandbox: ""/); assert.match(f, /default-src 'none'/);
});
test("备忘录到点弹一下：到了才弹、一天一次、太久不补、早就过点的新条不弹", () => {
  const src = R("js/memo.js"), db = {}, w = { React: { useState() {}, useEffect() {}, useRef() {}, createElement() {} } };
  new Function("window", "React", "loadJSON", "saveJSON", src)(w, w.React, (k, d) => (k in db ? JSON.parse(db[k]) : d), (k, v) => { db[k] = JSON.stringify(v); });
  const at = (h, m, d = 23) => new Date(2026, 11, d, h, m), made = w.memoAddByChar("", { title: "吃药", date: "2026-12-23", time: "21:00", repeat: "daily", ping: true, visibleTo: [] });
  const all = JSON.parse(db.x_memo); all.reminders[0].createdTs = +at(20, 0); db.x_memo = JSON.stringify(all); assert.ok(made);
  assert.equal(w.memoDuePings(at(20, 59)).length, 0); assert.equal(w.memoDuePings(at(21, 0)).length, 1); assert.equal(w.memoDuePings(at(21, 1)).length, 0);
  assert.equal(w.memoDuePings(at(21, 5, 24)).length, 1); assert.equal(w.memoDuePings(at(23, 59, 25)).length, 1);
  all.reminders[0].createdTs = +at(21, 30, 26); db.x_memo = JSON.stringify(all); assert.equal(w.memoDuePings(at(21, 31, 26)).length, 0); assert.equal(w.memoDuePings(at(0, 30, 27)).length, 0);
});
test("选照片那一页也能当场画一张：走开照样画完，画也算一次调用", () => {
  const p = R("js/maker-hands.js"); assert.match(p, /或者画一张/); assert.match(p, /BackgroundGeneration\.useTask\(key, take/); assert.match(p, /s\.status === "done"\) take\(s\.result\)/);
  assert.match(R("js/maker.js"), /MH\.PhotoPage, \{ req: o \|\| \{\}, early: soon\.current, draw: \(key, d\) => work\(\(\) => BG\(\)\.start/);
});
test("防八股两头都带：app 让模型写的、造的时候写在页面上的字", () => {
  const a = R("js/app.js"), f = a.slice(a.indexOf("const makerWrite"), a.indexOf("const makerSay")); assert.match(f, /NARRATIVE_ANTI_CLICHE/); assert.match(f, /!solo && typeof ANTI_CLICHE/); assert.match(world().w.Maker.SPEC, /【页面上的字】/);
});
test("一起造：点子从角色自己身上来，不照着手机的本事报，做过的不重提", () => {
  const a = R("js/app.js"), f = a.slice(a.indexOf("const makerDesk"), a.indexOf("const makerMadeWith")); assert.match(f, /【点子从哪儿来】/); assert.match(f, /o\.app \|\| o\.building \? ""/); assert.match(f, /had\.join/); assert.doesNotMatch(f, /花的钱/);
});
test("说明书里有「像个真 app」和「窄屏排版」两条，要单页的不硬加", () => {
  const { SPEC } = world().w.Maker; assert.match(SPEC, /【像个真 app】/); assert.match(SPEC, /不硬加页和栏/); assert.match(SPEC, /【窄屏排版】先按 360px/);
});
test("长期准则：带几个人都带上，写整篇用管正文的那几条，贴着要求再说一遍", () => {
  const a = R("js/app.js"), c = a.slice(a.indexOf("const proseRules"), a.indexOf("const makerLore ")), w = a.slice(a.indexOf("const makerWrite"), a.indexOf("const makerSay"));
  assert.match(c, /directivesFor\(directives\[id\], true\)/); assert.match(c, /立的长期准则/); assert.match(w, /x\.directives = proseRules\(lead\.id\)/); assert.match(w, /【长期准则·这一篇照样要守】/);
});
test("工作间发出去的那句当场从草稿里清掉，直接关掉 app 再进来不会又冒出来", () => {
  const m = R("js/maker.js"); assert.match(m, /draft\.current = ""; keepDraft\(\); setTxt\(""\); ask\(\)/); assert.match(m, /setTimeout\(keepDraft, 400\)/); assert.match(m, /=== t\.trim\(\)\) \? "" : t/);
});
test("一起造和让TA开口：贴着最后带上TA最近亲口发的话当口气", () => {
  const a = R("js/app.js"), say = a.slice(a.indexOf("const makerSay"), a.indexOf("const makerRemind")), f = a.slice(a.indexOf("const makerDesk"), a.indexOf("const makerMadeWith"));
  assert.match(say, /stampVoice\(char, true\)/); assert.match(f, /stampVoice\(char, true\) \+ "轮到你说了/); assert.match(a, /const stampVoice = \(char, chat\)/);
});
test("app 里写东西也贴着要求带上TA平时的话，要求里替TA定的口气不算数", () => {
  const a = R("js/app.js"), w = a.slice(a.indexOf("const makerWrite"), a.indexOf("const makerSay")), say = a.slice(a.indexOf("const makerSay"), a.indexOf("const makerRemind"));
  assert.ok(w.indexOf("【里面TA开口的话】") > 0 && w.indexOf("【里面TA开口的话】") < w.indexOf("【这一次要写的】")); assert.match(w, /stampSaid\(c\)/); assert.match(say, /MAKER_VOICE_RULE/);
});
test("格子被长字撑爆有兜底：只碰真撑爆的，说明书也写明 minmax(0, 1fr)", () => {
  assert.match(R("js/gen-frame.js"), /k\.style\.minWidth='0'/); assert.match(world().w.Maker.SPEC, /minmax\(0, 1fr\)/);
});
test("说明书写明不替用户编东西，游戏该备好的照常备", () => {
  const { SPEC } = world().w.Maker; assert.match(SPEC, /【不编用户的东西】/); assert.match(SPEC, /数字从 0 起/); assert.match(SPEC, /关卡和道具/);
});
test("选照片、选文件：收到消息那一刻就替它开选择器，只要一张的挑完直接给", () => {
  const m = R("js/maker.js"), p = R("js/maker-hands.js"); assert.ok(m.indexOf("MakerHands.pickNow(") < m.indexOf("Promise.resolve().then(() => { if (!fn)")); assert.match(p, /if \(max === 1 && got\.length\) \{ onDone\(got\); return; \}/); assert.match(m, /useEarly\(early, take\)/);
});
test("再打磨一遍：只动样子，少了能力或存东西的名字就不存", () => {
  const { w } = world(), B = w.MakerBuild, a = "<script>qiu.save('clothes',x);qiu.write({ask:1});qiu.toast('好');localStorage.getItem(\"old\")</script>";
  assert.deepEqual([...B.lostParts(a, a.replace("qiu.toast('好');", ""))], []);
  assert.deepEqual([...B.lostParts(a, "<script>qiu.save('cloth',x);localStorage.getItem('old')</script>")].sort(), ["qiu.write", "「clothes」"].sort());
  assert.match(B.polishInstruction("S", "CUR", "像木柜", 2), /跟着发来的 2 张/); assert.match(R("js/maker.js"), /if \(lost\.length\) throw/); assert.match(R("js/app.js"), /onBuild: \(instruction, onDelta, sofar, images\)/);
});
test("它里面的图不摆选人时存进来的头像，两种存法都认", () => {
  const { w } = world(), d = { cast: [{ id: "c1", avatar: "qiu-img:mk_img_a1" }], pic: "qiu-img:mk_img_b2", __ls: { x: JSON.stringify({ avatar: "qiu-img:mk_img_c3", img: "qiu-img:mk_img_d4" }) } };
  assert.deepEqual([...w.Maker.picsIn(d)].sort(), ["mk_img_b2", "mk_img_d4"]); assert.equal(w.Maker.refsIn(d).length, 4);
});

test("手机开了减弱动态：app 里一直循环的动画只放一遍，不会被压成狂闪", () => {
  const { w } = world(); assert.match(w.GenFrame.appDoc("<p>x</p>", {}, 1), /prefers-reduced-motion:reduce\)\{\*,\*::before,\*::after\{animation-iteration-count:1!important\}\}/);
});

test("qiu.now() 直接返回 Date（照外面的钟偏移），也能 await", async () => {
  const fs = require("fs"), path = require("path");
  const gf = fs.readFileSync(path.join(__dirname, "..", "js", "gen-frame.js"), "utf8");
  const a = gf.indexOf("now:function(){var d=new Date"), b = gf.indexOf("return d}", a);
  assert.ok(a > 0 && b > a, "now 不是同步返回");
  const I = { off: 86400000 }; const now = new Function("I", "return function(){" + gf.slice(a + 15, b + 9))(I);
  const d = now(); assert.strictEqual(typeof d.getFullYear, "function"); assert.ok(Math.abs(d.getTime() - Date.now() - 86400000) < 1000);
  const d2 = await now(); assert.strictEqual(typeof d2.getFullYear, "function");
  const mk = fs.readFileSync(path.join(__dirname, "..", "js", "maker.js"), "utf8");
  assert.ok(mk.includes("off: (() => { try { return Number(props.now()) - Date.now()") && mk.includes("直接返回一个 Date"));
});

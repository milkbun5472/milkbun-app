// 近在指尖转正（她 2026-12-28「可以然后就做个档案里看立绘吧」）
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm"), R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
function boot() {
  const mem = new Map(), pics = new Set(), w = { React: { createElement: () => null }, console, Event: class {}, CustomEvent: class {}, dispatchEvent() {}, addEventListener() {}, loadJSON: (k, d) => mem.has(k) ? JSON.parse(mem.get(k)) : d, saveJSON: (k, v) => { if (w.full && k.includes(w.full)) return false; mem.set(k, JSON.stringify(v)); return true; }, dropStored: k => { mem.delete(k); }, idbImgDel: async k => { pics.delete(k); }, idbImgKeys: async () => [...pics], setTimeout: () => 0, clearTimeout() {} };
  w.window = w; vm.createContext(w); for (const f of ["js/gen-frame.js", "js/maker-float.js", "js/fingertip.js", "js/maker.js", "js/fingertip-move.js"]) try { vm.runInContext(R(f), w); } catch (e) { if (!w.Maker && f === "js/maker.js") throw e; }
  return { w, mem, pics, M: w.Maker, F: w.Fingertip, V: w.FingertipMove };
}
const P = v => JSON.parse(JSON.stringify(v)), T = "<title>近在指尖</title><p>x</p>";
// 一份老指尖：ppl＝{ 人: 几张图 }
function old(b, ppl, tag) { const a = b.M.newApp({ name: "近在指尖", html: T }), d = { people: [], set: { tag }, sty: "anime" };
  Object.keys(ppl).forEach(id => { const n = ppl[id], ks = Array.from({ length: n }, (_, i) => tag + id + "k" + i); ks.forEach(k => { const m = "mk_img_" + a.id + "_" + k; d["img:" + k] = "qiu-img:" + m; b.pics.add(m); }); d.people.push({ id, name: "人" + id }); d["p:" + id] = { id, name: "人" + id, look: "L0", last: n, looks: [{ id: "L0", name: "第 1 身", img: ks[0], faces: Object.fromEntries(ks.slice(1).map((k, i) => ["表情" + i, k])) }] }; d["tale:" + id] = { done: [tag] }; });
  b.mem.set("x_mkData_" + a.id, JSON.stringify(d)); return a.id; }
test("自带的那份跟源文件一字不差；人人都有，删不掉、改不了代码", async () => {
  const { wrap } = await import("../scripts/build-fingertip.mjs"); assert.equal(R("js/fingertip-app.js"), wrap(R("造物集作品/近在指尖.html")), "改了指尖要跑一遍 node scripts/build-fingertip.mjs");
  const b = boot(); assert.equal(b.M.listAll().filter(a => a.builtin).length, 1); b.M.delApp("ft"); assert.ok(b.M.appOf("ft")); assert.throws(() => b.M.setHtml("ft", "x"), /自带/); b.w.FINGERTIP_HTML = "<p>a</p>"; assert.equal(b.M.htmlOf("ft"), "<p>a</p>");
});
test("一格一格拆开放：改一个人不碰别人的；换图把没人用的收掉", () => {
  const b = boot(); b.M.putData("ft", "p:1", { a: 1 }); b.M.putData("ft", "p:2", { a: 2 }); assert.ok(b.mem.has("x_mkFt_p:1") && b.mem.has("x_mkFt_p:2") && !b.mem.has("x_mkData_ft")); b.pics.add("mk_img_a").add("mk_img_b");
  b.M.putKept("ft", "img:x", "qiu-img:mk_img_a"); b.M.putKept("ft", "img:y", "qiu-img:mk_img_a"); b.M.putKept("ft", "img:x", "qiu-img:mk_img_b"); assert.ok(b.pics.has("mk_img_a"), "y 还在用"); b.M.putKept("ft", "img:y", null); assert.ok(!b.pics.has("mk_img_a")); assert.deepEqual(P(b.F.keys()), ["p:1", "p:2", "img:x"]);
});
test("搬家：十五个人六百张图，一张不少、不抄第二遍；旧的删了、新的照旧", async () => {
  const b = boot(), id = old(b, Object.fromEntries(Array.from({ length: 15 }, (_, i) => ["c" + i, 40])), "A"); b.w.MakerFloats.put(id, "c1", { image: "data:image/png;base64,A", name: "甲", lines: ["嗯"], spots: [] }); b.M.patchApp(id, { cast: ["c1"], daily: 1 }); b.mem.set("x_mkDaily_" + id, "{\"ask\":\"x\"}"); const before = b.M.dataOf(id); assert.equal(b.V.need(), true);
  const r = await b.V.move(); assert.deepEqual(P(r), { people: 15, imgs: 600, miss: 0 }); assert.deepEqual(P(b.M.dataOf("ft")), P(before)); assert.equal(b.pics.size, 600); assert.equal(b.V.need(), false); assert.deepEqual(P(b.M.dataOf(id)), P(before)); const o = b.M.appOf(id); assert.deepEqual([o.name, o.home, o.daily], ["旧指尖", false, 0]); assert.deepEqual(P(b.M.appOf("ft").cast), ["c1"]); assert.ok(b.mem.has("x_mkDaily_ft") && !b.mem.has("x_mkDaily_" + id)); assert.deepEqual(P(b.w.MakerFloats.list().map(x => [x.app, x.key])), [["ft", "c1"]]);
  b.M.delApp(id); await null; assert.equal(b.pics.size, 600, "删旧的不许带走新的在用的图"); assert.equal(b.F.looksOf("c3")[0].faces.length, 39);
});
test("好几份：每个人挑哪份就搬哪份，没挑的用图多的；图跟着那一份走", async () => {
  const b = boot(), A = old(b, { x: 5, y: 9 }, "A"), B = old(b, { x: 8, z: 2 }, "B"), s = P(b.V.survey()); assert.deepEqual(s.map(p => [p.id, p.in.length, p.in[0].pics]).sort(), [["x", 2, 8], ["y", 1, 9], ["z", 1, 2]]);
  await b.V.move({ x: A }); const d = b.M.dataOf("ft"); assert.equal(d["p:x"].looks[0].img, "Axk0"); assert.equal(d.people.length, 3); assert.equal(Object.keys(d).filter(k => k.startsWith("img:")).length, 5 + 9 + 2); assert.equal(b.F.looksOf("z")[0].img, "mk_img_" + B + "_Bzk0"); assert.equal(d.set.tag, "A");
});
test("存到一半存不下：整个退回去，旧的一点没动", async () => { const b = boot(), id = old(b, { x: 5 }, "A"), was = b.mem.get("x_mkData_" + id); b.w.full = "tale:"; await assert.rejects(b.V.move(), /存不下/); assert.equal(b.F.keys().length, 0); assert.equal(b.mem.get("x_mkData_" + id), was); assert.equal(b.V.need(), true); assert.equal(b.M.appOf(id).name, "近在指尖"); });
test("档案里看立绘：没画过给条去处，画过的一身一身带表情", () => { const s = R("js/screens-ui.js"), f = R("js/fingertip.js"); assert.match(s, /zh: "立绘", en: "Portraits" \}, h\(window\.CastLooks, \{ id: initial\.id/); assert.match(f, /还没给" \+ \(name \|\| "TA"\) \+ "画过立绘/); const b = boot(); assert.deepEqual(P(b.F.looksOf("没有")), []); const h = R("index.html"); assert.match(h, /<script src="js\/fingertip\.js/); assert.match(h, /data-lazy="maker" data-src="js\/fingertip-app\.js/); });
// 联动（她 2026-12-28「都可以，但是 234 这种设置搞个开关」）
test("心情换表情：自己起名的先用，没画过找近的，再没有就平时那张；只有通话默认开", () => {
  const b = boot(), F = b.F; ["a", "b", "c", "d"].forEach(k => b.M.putData("ft", "img:" + k, "qiu-img:mk_img_" + k)); b.M.putData("ft", "p:1", { look: "L", looks: [{ id: "L", name: "平时", img: "a", faces: { "笑": "b", "不高兴": "c", "嘴硬": "d" } }] });
  const f = (w, c) => F.faceKey("1", w, c); assert.deepEqual([f(""), f("开心"), f("不太开心"), f("委屈"), f("有点嘴硬"), f("困倦"), f("得意"), f("开心", "惊讶")], ["a", "b", "c", "c", "d", "a", "b", "a"].map(x => "mk_img_" + x)); assert.equal(F.faceKey("没画过", "开心"), "");
  assert.deepEqual([F.cueOf("哈哈你别闹"), F.cueOf("今天吃了面"), F.cueOf("什么？")], ["笑", "", "惊讶"]); assert.deepEqual(P(F.links("1")), { call: true, chat: false, meet: false, mind: false, blink: true, lips: true, breath: true, room: false });
  F.setLink("1", "mind", true); assert.deepEqual(P(b.M.appOf("ft").tell), ["1"]); F.setLink("1", "mind", false); assert.deepEqual(P(b.M.appOf("ft").tell), []); F.setLink("1", "chat", true); assert.equal(F.links("1").chat, true); assert.equal(F.links("2").chat, false);
});
test("四处都接上：单独设的通话背景优先；聊天、见面没开就照旧；别的 app 只拿得到选过的人的立绘", () => {
  const c = R("js/components.js"), m = R("js/maker.js"); assert.match(c, /const lookOk = !isGroup && !fixedBg/); assert.match(c, /chatLook \? Object\.assign\(\{\}, disp, \{ chatBg: chatLook/); assert.match(c, /style: meetLook \? \{[^}]*\} : os\.bg/); assert.match(m, /look: async \(\[k\]\) => \{[^\n]*grants\(\)\.some/); assert.match(m, /looks: async \(\[w\]\) => allow\(/); ["looks", "look"].forEach(k => assert.ok(R("js/gen-frame.js").includes(k + ":function("), k)); assert.match(R("js/app.js"), /moodAt: Number\(md && md\.ts\)/);
});
// 复杂的心情、照行程换衣服（她 2026-12-28「心情有认不出来的怎么办」「第五条按你说的」）
test("TA自己挑的表情排第一；挑过一次的词以后照用；挑了没画过的不算；没画表情就不提这件事", () => {
  const b = boot(), F = b.F; ["a", "b", "c"].forEach(k => b.M.putData("ft", "img:" + k, "qiu-img:mk_img_" + k)); b.M.putData("ft", "p:1", { look: "L", looks: [{ id: "L", name: "平时", img: "a", faces: { "笑": "b", "委屈": "c" } }] });
  assert.match(F.faceSpec("1"), /可选：笑、委屈、平时/); assert.equal(F.faceSpec("没画过"), ""); const say = (label, face) => b.mem.set("x_moods", JSON.stringify({ 1: F.learn("1", { label, face }) }));
  assert.equal(F.faceKey("1", "又气又想笑"), "mk_img_a"); say("又气又想笑", "笑"); assert.equal(F.faceKey("1", "又气又想笑"), "mk_img_b"); say("开心", "平时"); assert.equal(F.faceKey("1", "开心"), "mk_img_a", "心里高兴、脸上不露的人"); say("说不清", "翻白眼"); assert.equal(F.faceKey("1", "说不清"), "mk_img_a");
  assert.equal(F.faceKey("1", "又气又想笑"), "mk_img_b", "换了心情再回来，记得上回怎么挑的"); assert.equal(F.faceKey("1", "黏人"), "mk_img_c"); F.setLink("1", "call", false); assert.equal(F.faceSpec("1"), "", "四样都关了就不用挑");
});
test("行程写着在干嘛就穿标了那一类的；没标、说不准照旧；同一身的别的姿势算一起", () => {
  const b = boot(), F = b.F; ["a", "b", "c"].forEach(k => b.M.putData("ft", "img:" + k, "qiu-img:mk_img_" + k)); b.M.putData("ft", "p:1", { look: "L1", looks: [{ id: "L1", name: "毛衣", img: "a" }, { id: "L2", g: "s", name: "西装", img: "b", occ: ["上班上学"] }, { id: "L3", g: "s", name: "西装", img: "c" }] });
  assert.deepEqual(["在公司开会", "去健身房跑步", "和朋友喝咖啡", "回家做饭", "发呆"].map(x => F.occOf(x)), ["上班上学", "运动", "出门", "在家", ""]); assert.equal(F.occOf("开会", true), "睡觉"); assert.deepEqual(["", "上班上学", "运动"].map(o => F.faceKey("1", "", "", o)), ["mk_img_a", "mk_img_b", "mk_img_a"]); assert.deepEqual(P(F.looksOf("1")[2].occ), ["上班上学"]);
  b.w.__lookNow = () => ({ text: "晨会", asleep: false }); assert.equal(F.occNow("1"), ""); b.w.__lookNow = () => ({ text: "在公司 加班", asleep: false }); assert.equal(F.occNow("1"), "上班上学");
});
// 她 2026-12-28「照行程再加点可以自定义的」
test("自己加的场合：词排第一、教过的词第二、钟点第三，都盖过自带的；睡着了谁也盖不过", () => {
  const b = boot(), F = b.F; b.M.putData("ft", "set", { occ: [{ n: "直播", w: ["开播", "连麦"], h: null }, { n: "赖床", w: [], h: [22, 3] }], occw: { "上班上学": ["晨会"], "出门": ["公司团建"] } });
  assert.deepEqual([["在家开播"], ["晨会"], ["公司团建"], ["在家", false, 23], ["在家", false, 2], ["在家", false, 12], ["", false, 23], ["连麦", false, 23], ["连麦", true, 23], ["直播"]].map(x => F.occOf(...x)), ["直播", "上班上学", "出门", "赖床", "赖床", "在家", "赖床", "直播", "睡觉", "直播"]);
});
// 她 2026-12-29 截图「背景会被挡住 然后小房间背景电话啥的也能吗」
test("小房间没动过就跟聊天一样，动过就各管各的；每个地方能固定一身", () => {
  const b = boot(), F = b.F; ["a", "b"].forEach(k => b.M.putData("ft", "img:" + k, "qiu-img:mk_img_" + k)); b.M.putData("ft", "p:1", { look: "L1", looks: [{ id: "L1", name: "毛衣", img: "a" }, { id: "L2", name: "西装", img: "b", occ: ["见你"] }] });
  assert.equal(F.links("1").room, false); F.setLink("1", "chat", true); assert.equal(F.links("1").room, true); F.setLink("1", "room", false); assert.deepEqual([F.links("1").chat, F.links("1").room], [true, false]); F.setLink("1", "chatL", "L2"); assert.equal(F.links("1").chatL, "L2");
  assert.deepEqual([["", ""], ["", "L2"], ["见你", ""], ["见你", "L1"], ["", "删掉了的"]].map(([o, x]) => F.faceKey("1", "", "", o, x)), ["a", "b", "b", "a", "a"].map(x => "mk_img_" + x));
  const c = R("js/components.js"); assert.match(c, /room && !room\.main \? "room" : "chat"/); assert.match(c, /chatLook \? h\(window\.LookBg/); assert.match(c, /meetLook \? h\(window\.LookBg/);
});
// 她 2026-12-29「行程不是应该改过指尖穿的那身吗」：两边用同一个算法，过了那一段都换回来
test("背景和指尖穿的是同一身：到点一起换、过了一起换回；她自己换的那一段不动", () => {
  const b = boot(), F = b.F, src = R("造物集作品/近在指尖.html"), cut = (a, z) => { const i = src.indexOf(a); return src.slice(i, src.indexOf(z, i)); }, D = new Date(), day = D.getFullYear() + "-" + String(D.getMonth() + 1).padStart(2, "0") + "-" + String(D.getDate()).padStart(2, "0");
  const box = new Function("P", "today", "ymd", "keep", `const look=()=>P.looks.find(x=>x.id===P.look),gOf=x=>x.g||x.id,sameG=x=>P.looks.filter(y=>gOf(y)===gOf(x)),occOf=x=>[...new Set(sameG(x).flatMap(y=>y.occ||[]))];${cut("const mineNow=", "\n")}\n${cut("function onTime(", "\n")}\nreturn {onTime,mineNow}`);
  ["a", "b", "c"].forEach(k => b.M.putData("ft", "img:" + k, "qiu-img:mk_img_" + k)); const P0 = { id: "1", look: "A", looks: [{ id: "A", name: "毛衣", img: "a" }, { id: "B", name: "西装", img: "b", occ: ["上班上学"] }, { id: "C", name: "裙子", img: "c" }] }, today = { id: "1", occ: "" }, X = box(P0, today, () => day, () => {});
  const step = oc => { today.occ = oc; const before = F.looksOf("1").length ? F.faceKey("1", "", "", oc) : ""; X.onTime(oc); b.M.putData("ft", "p:1", P0); const after = F.faceKey("1", "", "", oc); if (before) assert.equal(before, after, "指尖没打开时背景先换的，跟打开以后换的得是同一身"); assert.equal(after, "mk_img_" + P0.looks.find(x => x.id === P0.look).img); return P0.look; };
  assert.deepEqual([step(""), step("上班上学"), step("上班上学"), step("出门"), step("上班上学"), step("")], ["A", "B", "B", "A", "B", "A"]); step("上班上学"); P0.look = "C"; X.mineNow(P0); b.M.putData("ft", "p:1", P0); assert.deepEqual([step("上班上学"), step("出门"), step("上班上学"), step("")], ["C", "C", "B", "C"]);
});
// 她 2026-12-29「上榜角色怎么才20个」：选过的人不许只记 60 个，跟选人页同一个上限
test("选过的人记得住一百个", () => { assert.match(R("js/maker.js"), /cast: \[\.\.\.new Set\(grants\(\)\.concat\(ids\)\)\]\.slice\(-CAST_MAX\)/); });
test("认过图的立绘把下巴和胸口的位置一起给出去，没认过是 null", () => {
  const b = boot(), F = b.F, pts = { hair: [50, 8], cheek: [42, 20], cheek2: [58, 20], ear: [63, 18], shoulder: [74, 36], hand: [28, 50], heart: [52, 44] }; ["a", "b", "c"].forEach(k => b.M.putData("ft", "img:" + k, "qiu-img:mk_img_" + k));
  b.M.putData("ft", "p:1", { look: "L1", looks: [{ id: "L1", name: "甲", img: "a", pts, box: { face: [[.4, .1, .6, .27]] } }, { id: "L2", name: "乙", img: "b", pts, set: true }, { id: "L3", name: "丙", img: "c", pts }] });
  const at = P(F.looksOf("1")).map(l => l.at); assert.deepEqual(at[0], { chin: .27, x: .5067, y: .43 }); assert.ok(at[1].chin > .29 && at[1].chin < .31); assert.equal(at[2], null);
  assert.match(R("js/maker.js"), /key: l\.img, at: l\.at,/);
});
test("画表情直说是什么表情，不一处处点名五官；要照TA定好的画细才写细节（她 2026-12-29）", () => {
  const s = R("造物集作品/近在指尖.html"), a = s.indexOf("const FSAY="), src = s.slice(a, s.indexOf("// 眼睛那句跟着表情走：", a)), mk = set => new Function("set", "FACES", "FKEEP", "faceLook", src + "; return faceSay;")(set, { 笑: "x", 惊讶: "x", 闭眼: "x" }, { 闭眼: "两只眼睛都闭上" }, f => ({ 笑: "嘴角先动一边", 憋着: "嘴抿成一条线" })[f] || "");
  const say = mk({}); assert.equal(say("惊讶"), "有点惊讶。淡淡的，像平时过日子时脸上会有的那样。"); assert.equal(say("闭眼"), "闭着眼睛。"); assert.ok(!say("笑").includes("嘴角")); assert.match(say("憋着"), /「憋着」.*嘴抿成一条线/); assert.match(say("咬嘴唇"), /「咬嘴唇」/);
  assert.match(mk({ fw: 0 })("笑"), /很淡/); assert.match(mk({ fd: true })("笑"), /嘴角先动一边.*不用一处处都做满/);
});

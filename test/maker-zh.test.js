// 造物集里的翻译（她 2026-12-24「咋没翻译」）
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), vm = require("vm");
const R = f => fs.readFileSync(__dirname + "/../" + f, "utf8");
const cut = (s, n) => { const i = s.indexOf("function " + n + "("), j = s.indexOf("\n}\n", i); assert.ok(i >= 0, n); return s.slice(i, j + 3); };
const E = R("js/engine.js");
function load() {
  const cache = new Map(), w = { console, JSON, Object, Array, String, Set, RegExp, Math, Map, localStorage: { getItem: () => null },
    transCachePut: (t, zh) => cache.set(t, zh), transCacheGet: t => cache.has(t) ? { zh: cache.get(t) } : null, onlineTranslationAuto: () => false,
    translatableLangLong: t => /[A-Za-z]{6}|[\u3040-\u30ff]/.test(t) ? "英文" : "" };
  w.window = w; vm.createContext(w);
  vm.runInContext(["bracketBilingual", "splitBilingual", "splitBilingualMany", "joinBilingualLines"].map(n => cut(E, n)).join("\n") + "\n" + R("js/maker-zh.js"), w);
  return { Z: w.MakerZh, cache };
}
const plain = v => JSON.parse(JSON.stringify(v));
test("一格里的「原文 | 中文」：app 只拿原文，译文进共用的缓存；数字和中文不动", () => {
  const { Z, cache } = load();
  assert.deepEqual(plain(Z.deep({ items: [{ no: 1, name: "Scarf cat | 围巾猫", why: "你说冷。" }] })), { items: [{ no: 1, name: "Scarf cat", why: "你说冷。" }] });
  assert.equal(cache.get("Scarf cat"), "围巾猫");
});
test("整封信写完末尾才跟中文：中文一行都不留在原文里，每一段也各自认得", () => {
  const { Z, cache } = load(), a = "I found it at the market.\nIt still works.";
  assert.equal(Z.text(a + " | 我在集市找到的。\n它还能用。"), a);
  assert.equal(cache.get(a), "我在集市找到的。\n它还能用。"); assert.equal(cache.get("It still works."), "它还能用。");
});
test("一段一段各带中文，和旁白引号里夹一句，都劈得开", () => {
  const { Z, cache } = load();
  assert.equal(Z.text("Good morning. | 早上好。\nSleep well? | 睡得好吗？"), "Good morning.\nSleep well?"); assert.equal(cache.get("Good morning.\nSleep well?"), "早上好。\n睡得好吗？");
  assert.equal(Z.text("他笑了一下。「Told you so. | 早跟你说了。」"), "他笑了一下。「Told you so.」"); assert.equal(cache.get("Told you so."), "早跟你说了。");
});
test("没劈的不许把竖线后面的中文旁白当译文吞掉", () => { const { Z } = load(); assert.equal(Z.text("Good morning. | 早上好。\n她推开了窗。"), "Good morning.\n她推开了窗。"); });
test("边写边显示只露原文", () => { const { Z } = load(); assert.equal(Z.live("Good morning. | 早上\n他走了"), "Good morning.\n他走了"); });
test("小窗来问：写死在界面里的外文、人名不挂；存着的外语挂上，等点了再翻", () => {
  const { Z } = load(), r = Z.ask(["Settings page", "Riley Hart", "An old untouched note", "你好"], { a: { t: "An old untouched note", n: "Riley Hart" } }, ["Riley Hart"]);
  assert.deepEqual(plain(r.list), [null, null, { lang: "英文" }, null]);
});
test("两头都接上了：写和说都过这一处，小窗会来问，跟着造物集一起加载", () => {
  const app = R("js/app.js"), i = app.indexOf("const makerWrite = async"), w = app.slice(i, app.indexOf("const makerCloset"));
  assert.match(w, /probeBiLine\(biWho\[0\]\)/); assert.match(w, /MZ\.deep\(d, han\)/); assert.match(w, /MZ\.text\(t, han\)/); assert.match(w, /window\.MakerZh\.text\(t0, hanLangOf\(char\)\)/);
  assert.match(R("js/maker.js"), /__zh: async[\s\S]{0,300}__tr: async/); assert.match(R("js/gen-frame.js"), /call\('__zh',\[ask\]\)/);
  assert.match(R("index.html"), /data-lazy="maker" data-src="js\/maker-zh\.js/);
});
test("用户自己不用先选：合照里勾了「我」照样画得了，没选过的角色还是拦着", () => {
  const m = R("js/maker.js"), src = m.match(/const allow = who => \{[^\n]*\};/)[0].replace("const allow =", "return");
  const allow = new Function("grants", "S", "CAST_MAX", src)(() => ["c1"], String, 8);
  assert.deepEqual(allow(["me", "c1"]), ["me", "c1"]); assert.throws(() => allow(["me", "c9"]), /要先选人/);
});
test("别人做的 app 点过一次可以就记着；从小窝换了新代码才重新问", () => {
  const m = R("js/maker.js");
  assert.match(m, /granted = useRef\(app\.src === "mine" \|\| !!\(appOf\(app\.id\) \|\| app\)\.callOk\)/);
  assert.match(m, /patchApp\(app\.id, \{ callOk: 1 \}\); \} ok\(\)|patchApp\(app\.id, \{ callOk: 1 \}\); ok\(\)/);
  assert.match(m, /if \(htmlOf\(had\.id\) !== r\.html\) patchApp\(had\.id, \{ callOk: 0, payOk: "" \}\)/);
});
test("让谁知道：去掉的人以前记的也收掉，留下的不动；全去掉就整份收", () => {
  const mem = {}, w = { console, React: { createElement() {} }, loadJSON: (k, d) => k in mem ? JSON.parse(mem[k]) : d, saveJSON: (k, v) => { mem[k] = JSON.stringify(v); } }; w.window = w; vm.createContext(w); vm.runInContext(R("js/maker-more.js"), w);
  const MM = w.MakerMore, app = { id: "a", name: "树", tell: ["c1", "c2"] }, all = () => Object.values(mem).map(x => JSON.parse(x)).find(Array.isArray) || [];
  MM.addLog(app, "挂了一个挂件"); MM.keepLog("a", ["c2", "c3"]); assert.deepEqual(all().map(x => x.to), [["c2"]]);
  MM.keepLog("a", []); assert.equal(all().length, 0);
});
test("人数不限：选人页没写 max 就不卡人数，说明书和真放行的数对得上", () => {
  const m = R("js/maker.js"), h = R("js/maker-hands.js"), o = R("js/maker-more.js");
  assert.match(m, /CAST_MAX = 500/); assert.match(m, /!Number\(req\.max\) \? "人数不限/);
  assert.match(h, /SEE_MAX = 9/); assert.match(m, /images 里（数组，最多 9 张）/);
  assert.match(o, /REC_MAX = 300/); assert.match(m, /不填就是 5 分钟/);
  assert.match(m, /最多 100 个点/); assert.match(m, /o\.points : \[\]\)\.slice\(0, 100\)/);
  assert.match(m, /最多 300）/); assert.match(m, /Math\.min\(300, Number\(o\.n\)/); assert.match(R("js/app.js"), /Math\.min\(300, Number\(o\.n\)/);
});
test("中文里夹外语词：词单独标了意思，后面的正话不许当译文收走（她 2026-12-27 截图）", () => {
  const { Z, cache } = load(), T = Z.text;
  assert.equal(T("Hark | 听着，又放这首《{歌}》，今天是想谁了"), "Hark，又放这首《{歌}》，今天是想谁了"); assert.equal(cache.get("Hark"), "听着");
  assert.equal(T("By my troth | 说真的，这首歌我能单曲循环到天亮 lol | 笑死"), "By my troth，这首歌我能单曲循环到天亮 lol");
  assert.equal(T("Methinks | 我觉得你今天心情不错所以才放这首歌"), "Methinks，我觉得你今天心情不错所以才放这首歌");
  // 正经一句外语配一句中文的照旧劈
  assert.equal(T("Goodnight | 晚安，做个好梦"), "Goodnight"); assert.equal(T("You came back late again. | 你又这么晚才回来，饭都凉了，我给你热一下。"), "You came back late again."); assert.equal(T("Oh wow | 哇，真的假的"), "Oh wow");
  assert.equal(T("看来某人今天也是这个 mood | 心情，那就开摆"), "看来某人今天也是这个 mood，那就开摆");
});
test("早先只剩半句的，从译文缓存里接回来；正经外语句和没存过的不动", () => {
  const { Z, cache } = load(); cache.set("Hark", "听着，又放这首{歌}，今天是想谁了"); cache.set("By my troth\nlol", "说真的，这首歌我能单曲循环到天亮\n笑死"); cache.set("Goodnight", "晚安，做个好梦");
  for (let i = 0; i < 2; i++) assert.equal(Z.mend("Hark"), "Hark，又放这首{歌}，今天是想谁了"); assert.equal(Z.mend("By my troth\nlol"), "By my troth，这首歌我能单曲循环到天亮 lol"); ["Goodnight", "Prithee", "你好 mood", ""].forEach(x => assert.equal(Z.mend(x), x));
});
// 她 2026-12-28「我花调用让他写好久都不出来」：要结构化结果的也能边写边用，只交写完整的那几项
test("还没写完的 JSON：末尾那一项、那一栏先不给；一路只多不少", () => {
  const { Z } = load(), w = {}; vm.createContext(w); const i = E.indexOf("function looseJSONWalk("), j = E.indexOf("\n}\n", i); vm.runInContext(E.slice(i, j + 3), w);
  const full = JSON.stringify({ title: "雨天", list: [{ t: "一", s: "带伞了吗" }, { t: "二", s: "没带" }, { t: "三", s: "走吧" }], next: "天晴" }); let was = 0;
  for (let k = 1; k <= full.length; k++) { const v = Z.whole(w.looseJSONWalk(full.slice(0, k))); if (!v) continue; const l = v.list || []; assert.ok(l.length >= was); was = l.length; l.forEach((x, n) => assert.deepEqual(plain(x), JSON.parse(full).list[n])); }
  assert.equal(was, 3); assert.equal(Z.whole(null), null);
  const A = R("js/app.js"); assert.match(A, /onDelta: o\.json \? onPart :/); assert.match(R("js/gen-frame.js"), /typeof o\.onPart==='function'/); assert.match(R("js/maker.js"), /parts: o\.parts === true/);
});

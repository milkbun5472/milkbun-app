// 别册（她 2026-12-05）：单独的番外 app。角色执笔、梗能放几千字、不连载、选进不进记忆
const assert = require("assert"), fs = require("fs"), path = require("path");
const mem = {};
global.loadJSON = (k, fb) => (k in mem ? JSON.parse(mem[k]) : fb);
global.saveJSON = (k, v) => { mem[k] = JSON.stringify(v); return true; };
global.window = { addEventListener() {}, removeEventListener() {}, dispatchEvent() {} };
global.CustomEvent = function () {};
global.React = { createElement() {}, useState() {}, useEffect() {}, useRef() {} };
require(path.join(__dirname, "..", "js", "biece.js"));
const K = window.BieceKit;
const src = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
(async () => {
  assert.ok(K.PROMPT_MAX >= 10000, "梗要放得下几千字的设定");
  const long = "设".repeat(6000);
  const ins = K.instruction({ prompt: long, pov: "char", len: 4000, withMe: true }, { userName: "她", writerName: "沈屿白", cast: [] });
  assert.ok(ins.includes(long), "长梗整段带过去，不截");
  assert.ok(/不是真发生过的事/.test(ins) && /一篇写完/.test(ins), "说清是番外、一篇写完不连载");
  assert.deepEqual([K.clampLen(6500), K.clampLen(50), K.clampLen(99999), K.clampLen("")], [6500, 300, 20000, 4000], "字数自己填，夹在范围里");
  // 文风：自己写的存进 x_bieceCfg，勾上的才进说明；预设台的也认
  K.setCfg({ styles: [{ id: "bs_1", name: "冷", text: "句子短。" }] });
  assert.ok(/句子短。/.test(K.instruction({ prompt: "x", styleIds: ["bs_1"] }, {})) && !/句子短。/.test(K.instruction({ prompt: "x", styleIds: [] }, {})), "勾上的文风才带进去");
  assert.ok(K.PAPERS.length >= 5 && K.PAPERS.some(p => p.k === "night"), "能选纸");
  // 人称两边分开选（她 2026-12-05）
  assert.deepEqual(K.personsOf({ taP: 1, meP: 3 }), { ta: 1, me: 3 }, "TA 第一人称、她第三人称");
  assert.deepEqual(K.personsOf({ taP: 1, meP: 1 }), { ta: 1, me: 2 }, "不能两个都是我");
  assert.deepEqual(K.personsOf({ pov: "third" }), { ta: 3, me: 3 }, "旧稿照 pov 折算");
  const i2 = K.instruction({ prompt: "x", taP: 1, meP: 3 }, { userName: "小李", writerName: "沈屿白" });
  assert.ok(/沈屿白写作「我」/.test(i2) && /小李写作「她」/.test(i2), "人称写进说明");
  // 写一篇：先落「正在写」，写完回填
  let seen = null;
  const ok = await K.write({ writerId: "c1", prompt: "梗", len: 2000, pov: "third" }, async st => { seen = K.load()[0].status; return { title: "题", body: "第一段\n\n第二段", gist: "一句" }; });
  assert.ok(ok && seen === "writing", "先落正在写");
  const st = K.load()[0];
  assert.deepEqual([st.status, st.title, st.gist, !!st.memId], ["done", "题", "一句", false], "写完回填；默认不进记忆");
  const bad = await K.write({ writerId: "c1", prompt: "梗" }, async () => ({ body: "" }));
  assert.ok(!bad && K.load()[0].status === "fail", "空稿记成没写成，不假装写好");
  // 接线
  const app = src("js/app.js");
  assert.ok(/screen === "biece"\) body = h\(window\.BieceApp/.test(app), "路由");
  assert.ok(/tag: "biece"/.test(app) && /voice: true, prose: true, story: true/.test(app) && /probe\.story && !ctx\.notRoleplay \? "\\n\\n" \+ OFFLINE_NARRATIVE_RUNTIME \+ "\\n\\n" \+ INTIMATE_ANTI_CLICHE/.test(src("js/engine.js")), "角色执笔：走 runProbe 的 voice＋prose");
  assert.ok(/onRemember: st =>/.test(app) && /onForget: st =>/.test(app) && /tags: \["番外"\]/.test(app), "进不进记忆两头都接上");
  assert.ok(/data-lazy="biece"/.test(src("index.html")), "懒加载");
  assert.ok(/biece: \{ kind: "app", zh: "别册"/.test(src("js/components.js")) && /placeNewAppOnce\(st, "biece", "fanfic"/.test(src("js/components.js")), "主屏图标，老用户放进脑洞");
  assert.ok(/h\(PhoneShotBtn,/.test(src("js/biece.js")) && /saveTextFile\(/.test(src("js/biece.js")), "存图走公共那颗，另能导出 txt");
  assert.ok(!/brief: String\(c\.persona \|\| ""\)\.slice/.test(src("js/app.js")), "出场的人人设不截");
  assert.ok(/mem: \[lt && "长期记忆：" \+ lt, ml\]/.test(src("js/app.js")) && /记得的事/.test(K.instruction({ prompt: "x" }, { cast: [{ name: "A", brief: "b", mem: "m" }] })), "出场的人记忆也带");
  assert.ok(/这一次是写小说，不是发消息/.test(K.instruction({ prompt: "x" }, {})), "台词按小说对白写，不是手机消息腔"); assert.ok(/梗、口头禅、称呼可以带进来/.test(K.instruction({ prompt: "x" }, {})), "聊天里的梗可以带");
  // 封面：存 img_ 键，读走 useIdbImgUrl（generated-images-show：存在哪儿就从哪儿读）
  const B = src("js/biece.js");
  assert.ok(/idbImgPut\(key, blob\)/.test(B) && /"img_biece_"/.test(B) && /useIdbImgUrl\(k \|\| null\)/.test(B) && !/resolveImg\(st\.cover/.test(B), "封面存图库、照 img_ 那一种读");
  const i3 = K.instruction({ prompt: "x", withMe: false, taP: 3, meP: 2 }, { userName: "小李", writerName: "沈屿白" });
  assert.ok(/叙述里不用第二人称/.test(i3) && /小李不在这个故事里/.test(i3) && !/小李写作/.test(i3), "她不在故事里：没有她那一行人称、叙述不写「你」");
  assert.ok(/叙述里不用第二人称/.test(K.instruction({ prompt: "x", taP: 1, meP: 3 }, {})) && !/叙述里不用第二人称/.test(K.instruction({ prompt: "x", taP: 1, meP: 2 }, {})), "只有选了第二人称才写「你」");
  assert.ok(/白描/.test(K.instruction({ prompt: "x", styleIds: ["b:plain"] }, {})), "自带的文风能勾");
  assert.ok(/f\.withMe \? pick\(opts\(false\)/.test(src("js/biece.js")), "她不在故事里就不给她人称选项");
  assert.ok(/她说过的原话（尤其她怎么评价你、评价别人的那些话）别原样搬进/.test(K.instruction({ prompt: "x" }, {})), "料是底子不是抄的：她的原话不搬进台词");
  assert.ok(/先打小稿，再动笔/.test(K.instruction({ prompt: "x" }, {})) && /"plan"/.test(K.SCHEMA), "动笔前先打创作小稿");
  assert.ok(/runProbe\(offlineApiFor\(w\.id\) \|\| apiFor\(w\.id\), \{ \.\.\.window\.BieceKit\.pickCtx\(ctxFor\(w, \{ loreScope: "creative"[^\n]*?\}\), st\), worldbook: _bLore, loreWith: \(\) => _bLore, recentChat: "" \}, \{ voice: true, prose: true, story: true, noBi: true, tag: "biece"/.test(app), "番外默认走线下线路");
  assert.ok(/\{ key: "biece", zh: "别册", pre: \["别册"\] \}/.test(src("js/engine.js")) && /logLabel: "别册·番外"/.test(app), "设置里「按 App 单独指定线路」有别册，调用名对得上");
  assert.ok(/他们之间是什么关系/.test(K.instruction({ prompt: "x" }, { relLines: "- A 眼中的 B：哥哥" })) && /directedRelationLines\(c, rels, ppl, profile\)/.test(app), "多人番外带关系网");
  assert.ok(["oldbook", "graybook", "yellowed", "binder"].every(k => K.PAPERS.some(p => p.k === k && p.real && /^url\("data:image\/svg\+xml/.test(p.tex.split(", ").find(x => /^url/.test(x)) || ""))), "仿真纸：旧书页、灰书页、泛黄、活页本，纸纹是现画的噪点");
  assert.ok(/data-wk": "biecelayout"/.test(src("js/biece.js")) && /"data-wk": "biecebook"/.test(src("js/biece.js")) && /"by: " \+ nm/.test(src("js/biece.js")) && /textAlign: "justify"/.test(src("js/biece.js")), "排版能换成书页：书眉、by、两端对齐");
  assert.ok(/async function drawCover\(id, lookOf\)/.test(src("js/biece.js")) && /drawCover\(st\.id, props\.coverLook\)/.test(src("js/biece.js")) && /coverLook: st =>/.test(src("js/app.js")) && /c\.refPhoto/.test(src("js/app.js").slice(src("js/app.js").indexOf("coverLook: st =>"), src("js/app.js").indexOf("coverLook: st =>") + 900)), "封面锁人：外貌原文＋参考照");
assert.ok(/【整篇读下来】/.test(src("js/biece.js")) && /旁白和台词加起来一两次就够/.test(src("js/biece.js")) && /不靠刚好撞上的巧合/.test(src("js/biece.js")) && /硬事实先定死/.test(src("js/biece.js")), "别册：职业比喻、感官清单、巧合、前后打架都压住");
assert.ok(/offlineTasteBlock\(st\.taste \|\| \{\}\)/.test(src("js/biece.js")) && /"data-wk": "biecetaste"/.test(src("js/biece.js")), "别册：节奏跟线下本场口味同一份");
assert.ok(/一件事只给一个真正的原因/.test(src("js/biece.js")) && /每一场的开法别一样/.test(src("js/biece.js")) && !/程序员|比哭还难看|耳根一热|劫后余生/.test(src("js/biece.js").slice(src("js/biece.js").indexOf("【整篇读下来】"), src("js/biece.js").indexOf("【整篇读下来】") + 900)), "别册：讲道理不点名，不照一篇样例写死");
assert.ok(/story: true, noBi: true, tag: "biece"/.test(src("js/app.js")) && /true, \{ noBi: true \}\), schemaHint: window\.BieceKit\.SCHEMA/.test(src("js/app.js")), "别册正文不带双语");
assert.ok(!/的样子】|meLook|meCloset|每个人最多两处|别借她的衣着/.test(src("js/biece.js")) && !/meLook|meCloset/.test(src("js/app.js").slice(src("js/app.js").indexOf('tag: "biece"') - 3000, src("js/app.js").indexOf('tag: "biece"') + 2000)), "别册不再单开一格强调她的外貌和衣服");
assert.ok(/【叙述的腔调是你自己的】/.test(src("js/biece.js")) && /别换成一个谁都能用的小说腔/.test(src("js/biece.js")), "别册：叙述也用执笔人自己的声纹");
{ const s = src("js/biece.js"); const k = s.indexOf("【交稿前最后看一眼】"), j = s.indexOf('"【交出来的东西】plan：'); assert.ok(k > 0 && j > k && j - k < 600, "交稿前那张短清单紧挨着交出来的东西"); }
assert.ok(/不是这一篇要逐条兑现的清单/.test(src("js/biece.js")), "别册：她的人设不逐条兑现");
assert.strictEqual(K.unesc("一段\\n\\n二段"), "一段\n\n二段", "字面的 \\n 还原成换行");
{ const s = src("js/biece.js"); assert.ok(/"biecedelsel"/.test(s) && /setSel\(v => v\.includes\(st\.id\)/.test(s) && /save\(load\(\)\.filter\(x => !gone\(x\)\)\)/.test(s), "别册架子：多选勾选、一次删掉"); }
// 续写／接力（2026-12-08）：前情带上一段全文、更早的带梗概；换了执笔人说清楚是接力；第二段起不是「一篇写完」
{ mem.x_biece = JSON.stringify([
    { id: "a", seriesId: "a", seq: 1, writerId: "w1", writerName: "甲", title: "初雪", gist: "两个人在雪里走", body: "第一段正文", status: "done" },
    { id: "b", seriesId: "a", seq: 2, writerId: "w1", writerName: "甲", title: "回程", gist: "回去的路", body: "第二段正文", status: "done" }]);
  const ins2 = K.instruction({ id: "c", seriesId: "a", seq: 3, writerId: "w2", prompt: "", withMe: true, len: 2000 }, { userName: "她", writerName: "乙", cast: [] });
  assert.ok(/你写的是第 3 段/.test(ins2) && /第 1 段《初雪》（甲写）：两个人在雪里走/.test(ins2) && /紧挨着的上一段《回程》（甲写）全文：\n第二段正文/.test(ins2), "前情：早的带梗概、上一段带全文");
  assert.ok(/你是接着甲往下写的/.test(ins2), "换人执笔＝接力，说清楚");
  assert.ok(/顺着前面的故事，自然往下写下一段/.test(ins2) && !/不要写成连载开头/.test(ins2), "第二段起：没梗就顺着写，不是「一篇写完」");
  const ins1 = K.instruction({ id: "x", prompt: "p", withMe: true, len: 2000 }, { userName: "她", writerName: "乙", cast: [] });
  assert.ok(!/接着写的故事/.test(ins1) && /不要写成连载开头/.test(ins1), "单篇不受影响");
  // 接手的人只执笔、不出场（她 2026-12-08「别的角色写，他应该出场还是不出场还是可以选」）
  const ins3 = K.instruction({ id: "d", seriesId: "a", seq: 3, writerId: "w2", writerIn: false, castIds: ["w1"], prompt: "", withMe: true, len: 2000, taP: 1, meP: 2 }, { userName: "她", writerName: "乙", cast: [{ name: "甲", brief: "x" }] });
  assert.ok(/你（乙）这一段只执笔，不在故事里/.test(ins3) && /里面有她，没有你/.test(ins3), "只执笔：说清楚不出场");
  assert.ok(/【出场的人】她（就是她本人），还有下面这几位/.test(ins3) && !/【出场的人】[^\n]*、乙/.test(ins3), "出场名单里没有接手的人");
  assert.ok(!/用你自己（乙）的第一人称/.test(ins3), "不出场就不用他的第一人称"); }
{ const b = src("js/biece.js");
  assert.ok(/castIds: storyPeople\.filter\(id => id !== c\.id\)/.test(b) && /writerIn: storyPeople\.indexOf\(c\.id\) >= 0/.test(b), "换人接力：前面的人都留着，接手的人本来在故事里才出场");
  assert.ok(/"data-wk": "biecewriterin"/.test(b), "可以自己选出不出场"); }
{ const b = src("js/biece.js");
  assert.ok(/const heads = list\.filter\(x => segsOf\(x\)\[0\] === x\);/.test(b), "架上一个系列叠成一本");
  assert.ok(/"data-wk": "biececont"/.test(b) && /"data-wk": "bieceseries"/.test(b), "写续集、系列前后翻");
  assert.ok(/Object\.assign\(st, \{ seriesId: sid, seq: contSeq, prevId: cont\.id \}\)/.test(b), "续集接进系列");
  assert.ok(/taste: Object\.assign\(\{\}, f\.taste \|\| \{\}\)/.test(b), "节奏那三样真存进这一篇"); }
console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });

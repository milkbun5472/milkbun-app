// 电台（她 2026-12-05）：几个主持、几种类型＋自定义、选谁收听；念哪几类、每段念多少；节目单能跳着听；单独 app
const assert = require("assert"), fs = require("fs"), path = require("path");
const mem = {};
global.loadJSON = (k, fb) => (k in mem ? JSON.parse(mem[k]) : fb);
global.saveJSON = (k, v) => { mem[k] = JSON.stringify(v); return true; };
global.window = { addEventListener() {}, removeEventListener() {}, dispatchEvent() {} };
global.CustomEvent = function () {};
global.React = { createElement() {}, useState() {}, useEffect() {}, useRef() {} };
require(path.join(__dirname, "..", "js", "radio.js"));
const K = window.RadioKit;
const src = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
(async () => {
  assert.ok(K.TYPES.some(x => x.k === "custom") && K.TYPES.length >= 5, "几种类型，也能自己写");
  const show = { id: "sh1", name: "夜航", hosts: ["a", "b"], type: "custom", desc: "两个人假装开美食节目", listeners: ["c"], read: { kinds: ["open", "letter"], cap: 10 } };
  const ins = K.instruction(show, { userName: "她", hosts: [{ name: "A" }, { name: "B" }], hostBrief: "【A】x", listenBrief: "【C】y", mail: [{ text: "想听晴天" }] });
  assert.ok(/A、B主持/.test(ins) && /几位主持一起播/.test(ins) && /两个人假装开美食节目/.test(ins), "几位主持、自定义类型带进去");
  assert.ok(/在收听、会写信来的人/.test(ins) && /想听晴天/.test(ins), "收听的人和她的信带进去");
  // 念哪几类、念多少
  assert.ok(K.readable(show, { kind: "open" }) && !K.readable(show, { kind: "talk" }), "只念勾了的那几类");
  assert.ok(K.readable(show, { kind: "song", text: "来一首晴天" }) && !K.readable(show, { kind: "song", text: "" }) && !K.readable(Object.assign({}, show, { read: Object.assign({}, show.read, { song: false }) }), { kind: "song", text: "x" }), "报歌那句默认念，关了不念；没话就不念");
  assert.equal(K.readText(show, { kind: "open", text: "一二三四五六七八九十十一" }), "一二三四五六七八九十", "每段最多念几个字");
  // 录一期：歌去搜成真曲，搜不到的留着歌名
  const ok = await K.record(show, async () => ({ title: "第一期", segs: [{ kind: "open", who: "A", text: "晚上好" }, { kind: "song", who: "B", text: "来一首", song: { title: "晴天", artist: "周杰伦" } }, { kind: "song", text: "", song: { title: "不存在" } }, { kind: "close", who: "A", text: "晚安" }] }),
    async w => (w.title === "晴天" ? { id: "sgr_1", title: "晴天" } : null));
  const ep = K.load().eps[0];
  assert.ok(ok && ep.status === "done" && ep.segs.length === 4 && ep.segs[1].song.id === "sgr_1" && ep.segs[2].song === null && ep.segs[2].want.title === "不存在", "录一期：歌搜成真曲，没搜到的标着");
  assert.ok(!(await K.record(show, async () => ({ segs: [] }))) && K.load().eps[0].status === "fail", "空的一期记成没录成");
  const app = src("js/app.js");
  assert.ok(/screen === "radio"\) body = h\(window\.RadioApp/.test(app) && /tag: "radio", logLabel: "电台·"/.test(app), "路由与调用名");
  assert.ok(/offlineApiFor\(hosts\[0\]\.id\) \|\| apiFor\(hosts\[0\]\.id\)/.test(app), "走主持的线下线路");
  assert.ok(/data-lazy="radio"/.test(src("index.html")) && /placeNewAppOnce\(st, "radio", "theater"/.test(src("js/components.js")) && /\{ key: "radio", zh: "电台", pre: \["电台"\] \}/.test(src("js/engine.js")), "懒加载、主屏、按 App 指定线路");
  assert.ok(/"data-wk": "radioseg"/.test(src("js/radio.js")) && /tp\.toggle\("rd" \+ i \+ "_" \+ first, spoken, r\.voice, undefined, go\)/.test(src("js/radio.js")) && /sentencesOf\(readText\(show, sg\)\)/.test(src("js/radio.js")), "节目单能跳着听；一句一句念，念完接下一段");
  assert.ok(/关系网里写好的/.test(K.instruction(show, { relLines: "- A 眼中的 B：死对头" })) && /directedRelationLines\(c, rels, all, profile\)/.test(app), "电台带主持、听众之间的关系");
  const RS = src("js/radio.js");
  assert.ok(/"data-wk": "radioflip", "data-side": flip \? "back" : "front"/.test(RS) && /"data-wk": "radioscript"/.test(RS) && /"data-bg": bgOn \? "img" : "tone"/.test(RS) && !/aspectRatio: "1 \/ 1", perspective/.test(RS), "正在播：没框，台词直接在屏幕上；画过图铺成背景");
  assert.ok(/idbImgPut\(key, blob\)/.test(RS) && /"img_radio_"/.test(RS) && /useIdbImgUrl\(k \|\| null\)/.test(RS), "节目照存图库、照 img_ 那一种读");
  assert.ok(/"data-wk": "radioline"/.test(RS) && /sentencesOf\(/.test(RS), "正面只显示正在念的那一句");
  assert.ok(/if \(ri \+ 1 < runs\.length\) warmRun\(runs\[ri \+ 1\]\)/.test(src("js/radio.js")) && /const r2 = runsOf\(f2, 0\)\[0\]; if \(r2\) warmRun\(r2, f2\)/.test(src("js/radio.js")), "念这一口气时先合成下一口气（或下一段的开头）");
  assert.ok(/patchEp\(ep\.id, \(\) => \(\{ img: key \}\)\)/.test(RS) && /const bgPic = ep\.img \|\| show\.img/.test(RS), "每一期能单独画一张，画过就用这一期的");
  assert.ok(/if \(over\) \{ songWait\.current = null; duck\(true\); playAt\(w\.i \+ 1\); \}/.test(RS) && /duck: on =>/.test(app), "歌放一会儿主持接着说，歌声压低");
  const ip = K.instruction(show, { private: true, userName: "她", hosts: [{ name: "A" }], listenBrief: "【C】y", mail: [{ text: "想听晴天" }] });
  assert.ok(/【私人点播】/.test(ip) && !/在收听、会写信来的人/.test(ip) && /没有 letter 段/.test(ip) && /想听晴天/.test(ip), "私人点播：只给她、没有听众和来信");
  assert.ok(/ex\.private \|\| ex\.request \? \[\]/.test(app), "私人点播、点歌台不带听众");
  // 插播来电（她 2026-12-05）
  const cs = Object.assign({}, show, { id: "sh2", calls: { on: true, who: "both", n: 2, voice: "v1" } });
  const ic = K.instruction(cs, { hosts: [{ name: "A" }], listenNames: ["C"] });
  assert.ok(/【插播来电】这一期有 2 通/.test(ic) && /来收听的人：C/.test(ic) && /陌生人/.test(ic), "来电：几通、谁打进来");
  assert.ok(!/【插播来电】/.test(K.instruction(cs, { private: true, hosts: [{ name: "A" }] })) && !/【插播来电】/.test(K.instruction(show, { hosts: [{ name: "A" }] })), "私人点播、没开来电的节目都没有");
  await K.record(cs, async () => ({ title: "带来电", segs: [{ kind: "call", from: "出租车司机", lines: [{ who: "出租车司机", text: "喂？" }, { who: "A", text: "您好。" }] }, { kind: "call", from: "空", lines: [] }] }), null);
  const ce = K.load().eps[0];
  assert.ok(ce.segs.length === 1 && ce.segs[0].kind === "call" && ce.segs[0].lines.length === 2 && /出租车司机：喂？/.test(ce.segs[0].text), "来电一句一句存下来，空电话不要");
  assert.ok(/const itemsOf = sg =>/.test(RS) && /caller \? caller\.voiceId \|\| callVoice : callVoice/.test(RS), "来听的人用自己的音色，陌生人用来电音色");
  const ci = K.callInstruction(cs, { title: "第一期", segs: [{ kind: "talk", who: "A", text: "晚上好" }] }, 0, [{ me: true, who: "她", text: "喂，我想点歌" }], { userName: "她", hostNames: ["A"] });
  assert.ok(/【她打电话进来了】/.test(ci) && /她：喂，我想点歌/.test(ci) && /A：晚上好/.test(ci), "她打进来：知道播到哪、她说了什么");
  assert.ok(/const radioCallIn = \(show, build\) =>/.test(app) && /"data-wk": "radiocallin"/.test(RS) && /patchEp\(ep\.id, e => \(\{ segs: \(e\.segs \|\| \[\]\)\.slice\(0, cur \+ 1\)\.concat\(\[seg\]\)/.test(RS), "挂断后这一通存进这一期");
  assert.ok(/只有你们/.test(K.callInstruction(cs, { private: true, segs: [] }, 0, [], {})) && !/别的听众也听得见/.test(K.callInstruction(cs, { private: true, segs: [] }, 0, [], {})), "私人点播打进去是只有你们的电话");
  // 点歌台、串门、深夜台（她 2026-12-05）
  const ir = K.instruction(cs, { request: { title: "晴天", artist: "周杰伦" }, hosts: [{ name: "A" }], listenBrief: "【C】y" });
  assert.ok(/【点歌台】这一期只做一首歌：她点了《晴天》—周杰伦/.test(ir) && !/【插播来电】/.test(ir) && !/会写信来的人/.test(ir), "点歌台：只这一首，没有来信来电");
  assert.ok(/打电话进来串门/.test(K.instruction(show, { visit: { how: "call", name: "夜航", who: ["Z"] }, hosts: [{ name: "A" }] })) && /今晚来当嘉宾/.test(K.instruction(show, { visit: { how: "guest", name: "夜航", who: ["Z"] }, hosts: [{ name: "A" }] })), "串门：嘉宾或打进来");
  assert.ok(K.TYPES.some(x => x.k === "late" && x.zh === "深夜台") && /【深夜台怎么做】/.test(K.instruction(Object.assign({}, show, { type: "late" }), { hosts: [{ name: "A" }] })), "深夜台分类");
  // 收藏
  K.flipFav("eps", ce.id); K.flipFav("segs", ce.id + "|" + ce.segs[0].id);
  assert.ok(K.favOf().eps.includes(ce.id) && K.favOf().segs.length === 1, "收藏整期、某一段");
  K.flipFav("eps", ce.id); assert.ok(!K.favOf().eps.includes(ce.id), "再点取消");
  assert.ok(K.allSongs().some(x => x.song.id === "sgr_1"), "放过的歌从每一期里数出来");
  // 定时开播
  assert.ok(/const maybeRadioSched = async/.test(app) && /autoRefreshOn\("radioSched"\)/.test(app) && /id: "radioSched"/.test(src("js/auto-refresh-policy.js")), "定时开播过总闸");
  // 节目记得自己的历史、收藏方块、发到聊天（她 2026-12-05）
  const nsh = { id: "sh9", name: "史", hosts: ["a"], type: "talk", notes: ["上周的出租车司机说还会打来"] };
  assert.ok(/往期留下的/.test(K.instruction(nsh, { hosts: [{ name: "A" }] })) && /上周的出租车司机/.test(K.instruction(nsh, { hosts: [{ name: "A" }] })) && /"notes"/.test(K.SCHEMA), "往期留下的带进来，这一期也交出留给以后的");
  K.save(Object.assign(K.load(), { shows: K.load().shows.concat([nsh]) }));
  await K.record(nsh, async () => ({ title: "x", notes: ["新梗：机房猫"], segs: [{ kind: "open", who: "A", text: "嗨" }] }), null);
  assert.ok(K.load().shows.find(x => x.id === "sh9").notes.includes("新梗：机房猫"), "这一期留下的记到节目上");
  assert.ok(/"data-wk": "radiofavtile"/.test(RS), "收藏一个一格");
  assert.ok(/kind === "radioshare"\) return RadioShareCard/.test(src("js/components.js")) && /kind: "radioshare"/.test(app), "发到聊天：卡片在 components 里画（电台是懒装的）");
  assert.ok(/const chunkOf = x =>/.test(RS) && !/WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" \} \},\s*sg\.kind === "song"/.test(RS), "长句在逗号处切开，正面不再截断");
  assert.ok(/bgSong\.current = sg\.song\.id/.test(RS), "电台放的歌放到头就停，不跟着单曲循环");
  assert.ok(/const playFrom = \(i, k\) => \{[^\n]*?setAuto\(true\); autoRef\.current = true; playAt\(i, k\); \}/.test(RS) && /ctl\(IcNext\(24\), \(\) => playFrom\(/.test(RS), "点一段、上一段下一段都从那儿顺着往下播，念完不会停在原地");
  // 新类别（她 2026-12-05）
  const zh = K.TYPES.map(x => x.zh);
  assert.ok(["心事台", "职业台", "情景剧场", "轮流答", "早安台", "听力台"].every(z => zh.includes(z)) && !zh.some(z => /深夜情感/.test(z)) && K.TYPES.find(x => x.k === "night").zh === "心事台", "新类别都在，深夜情感改名（老节目 k 不变）");
  const il = K.instruction(Object.assign({}, show, { type: "listen" }), { hosts: [{ name: "A" }], study: "· 日语（N4）：最近的词 雨、傘" });
  assert.ok(/【听力台怎么做】/.test(il) && /日语（N4）/.test(il) && /「原文 \| 中文」/.test(il), "听力台接一起学，原文和中文一行");
  assert.ok(/const speakOf = t =>/.test(RS) && /const runText = \(items, r\) => r\.ks\.map\(k => speakOf\(items\[k\]\.text\)\)/.test(RS), "双语行只念原文");
  assert.ok(/if \(show\.type === "listen" && window\.StudyCore/.test(app) && /radioStudyBrief\(/.test(app), "听力台从一起学取料");
  assert.ok(!/【插播来电】/.test(K.instruction(Object.assign({}, cs, { calls: { on: true, n: 0 } }), { hosts: [{ name: "A" }] })), "一期 0 通就没有来电");
  assert.ok(/不要编成凌晨/.test(K.instruction(Object.assign({}, show, { type: "late" }), { hosts: [{ name: "A" }] })) && !/后半夜/.test(K.TYPES.find(x => x.k === "late").desc), "深夜台几点播就是几点");
  assert.ok(/intimate: show\.type === "late", prose: show\.type === "drama"/.test(app) && /probe\.intimate && !probe\.story/.test(src("js/engine.js")), "深夜台带亲密场景反模板，情景剧场带叙事那份");
  assert.deepStrictEqual(K.sfxOf("（敲门）你好（下雨）"), ["knock", "rain"], "括号认出音效");
  assert.strictEqual(K.speakOf("（敲门）你好"), "你好", "音效括号不念");
  assert.ok(/【音效】/.test(K.instruction(show, { hosts: [{ name: "A" }] })), "提示词列了能用的音效");
  assert.ok(Math.abs(K.noteHz("1") - 523.25) < .01 && Math.abs(K.noteHz("1'") - 1046.5) < .01 && K.noteHz("0") === 0, "简谱换成频率");
  assert.strictEqual(K.specOf({ kind: "notes", notes: "1 0 3", len: .9 }).notes.length, 2, "0 是停一拍");
  mem.x_radioSfx = JSON.stringify([{ id: "sfx_a", zh: "猫叫", kind: "sweep", dir: "up" }]);
  assert.deepStrictEqual(K.sfxOf("（猫叫）喵"), ["sfx_a"], "括号里写她起的名字就响她写的那个");
  assert.ok(K.allSfx().sfx_a.sweep && /（猫叫）/.test(K.instruction(show, { hosts: [{ name: "A" }] })), "主持能挑到自己写的");
  delete mem.x_radioSfx;
  assert.ok(/x_radioSfx/.test(src("js/engine.js")) && /const SFX_KEY = "x_radioSfx"/.test(RS) && /mySfx\(\)\.map\(u => "（" \+ u\.zh/.test(RS), "自己写的音效存着、进提示词");
  assert.ok(/"radiosfxdel"/.test(RS) && /确定删/.test(RS) && /saveMySfx\(mine\.filter/.test(RS), "自己写的能删，删要再确认一下");
  assert.ok(/"radiofullbtn"/.test(RS) && /"radiofullseg", "data-cur": cur === i/.test(RS) && /scrollIntoView/.test(RS) && /onClick: \(\) => playFrom\(i\), className: "w-full active:opacity-70"/.test(RS), "播放时能看全稿，跟着当前段滚，点哪段播哪段");
  assert.ok(/instruction: ins \+ castVoiceLines\(all, true\)/.test(app) && /\+ castVoiceLines\(\[w\]\.concat/.test(app) && /\{ \.\.\.ctxFor\(hosts\[0\], \{ queryText: topic[^}]*\}\), recentChat: "" \}, \{ voice: true, intimate: show\.type === "late", prose/.test(app) && /\{ \.\.\.ctxFor\(w, \{[^}]*\}\), recentChat: "" \}, \{ voice: true, prose: true, story: true, noBi: true, tag: "biece"/.test(app), "电台和别册：每个人都带最近跟她聊的几句（多人共用那份）");
  assert.ok(/\\"scene\\"/.test(RS) && /scene: S\(out\.scene\)/.test(RS) && /S\(ep\.scene\) \? "画这一幕：/.test(RS) && /不要画录音间、麦克风/.test(RS) && !/在录音间里对着麦克风/.test(RS), "配图不再每张都对着麦克风：用这一期写下的那一幕，没有就随机取景");
  assert.ok(/playFrom\(i, k\)/.test(RS) && /const start = Math\.max\(0, Math\.min\(items\.length - 1, Number\(from\) \|\| 0\)\)/.test(RS) && /"data-wk": "radiosent"/.test(RS), "点哪一句从哪一句念");
  assert.ok(/if \(went\) return; went = true/.test(RS) && /dog = setTimeout\(\(\) => \{ if \(went \|\| runRef\.current !== run\) return;/.test(RS) && /tp\.stop\(\); go\(\); \}, 40000/.test(RS) && /songWait\.current === w && autoRef\.current/.test(RS), "某一句声音不回来、歌放不起来，都会自己接着往下，不会卡住");
  assert.ok(/if \(playing\) stopAll\(\); else playFrom\(cur, sent\);/.test(RS), "暂停再播接着那一句");
  // 按了暂停不再跳下一段（她 2026-12-07）：排好的接下一段到点再看一眼；声音被系统暂停时看门的不当卡住
  assert.ok(/const later = \(j, ms\) => \{ const g = runRef\.current; setTimeout\(\(\) => \{ if \(autoRef\.current && runRef\.current === g\) playAt\(j\)/.test(RS) && !/setTimeout\(\(\) => playAt\(i \+ 1\)/.test(RS), "暂停后排好的下一段不接");
  assert.ok(/a\.paused && !a\.ended && a\.currentTime > 0\) \{ clearInterval\(tick\); setAuto\(false\)/.test(RS), "系统那边按的暂停：整期停下");
  K.save({ shows: [{ id: "s1" }], eps: [{ id: "e1", showId: "s1" }, { id: "e2", showId: "s1" }], fav: { eps: ["e1", "e2"], segs: ["e1|g1", "e2|g2"] } });
  K.delEp("e1"); const dd = K.load();
  assert.ok(dd.eps.length === 1 && dd.eps[0].id === "e2" && dd.fav.eps.join() === "e2" && dd.fav.segs.join() === "e2|g2" && dd.shows.length === 1, "删一期连收藏里那几格一起拿掉，别的不动");
  const insA = K.instruction(show, { hosts: [{ name: "A" }] });
  assert.ok(/【来信和来电从哪儿来】/.test(insA) && /不是这一期的选题/.test(insA) && !/【来信和来电从哪儿来】/.test(K.instruction(show, { hosts: [{ name: "A" }], private: true })), "来信来电不拿主持自己的事打包");
  assert.ok(/prev\.voice === it\.voice && it\.voice && !sfxOf\(it\.text\)\.length\) prev\.ks\.push\(k\)/.test(RS) && /tick = setInterval\(follow, 250\)/.test(RS) && /audio: \(\) => audRef\.current/.test(src("js/components.js")), "同一个声音的几句并成一口气合成，字幕按放到哪儿换句");
  const p30 = K.planOf({ min: 30 }), p0 = K.planOf({});
  assert.ok(p0.words === 2500 && p30.words > p0.words && p30.songs >= 5 && /每期大约 30 分钟/.test(K.instruction(Object.assign({}, show, { min: 30 }), { hosts: [{ name: "A" }] })) && !/800 字/.test(K.instruction(Object.assign({}, show, { type: "morning", min: 30 }), { hosts: [{ name: "A" }] })), "每期多长自己填，字数歌数跟着走");
  assert.ok(/"radiosaveshow"/.test(RS) && /"radiosaveep"/.test(RS) && /window\.saveImgOriginal\(url/.test(RS), "节目照和这一期的图能存");
  assert.ok(!/refs\.length === hosts\.length/.test(RS) && (RS.match(/refs\.length \? refs\.slice\(0, 4\) : null/g) || []).length === 2, "电台生图：谁有参考照带谁的");
  assert.ok(/if \(at <= shown\) return; shown = at; setSent\(r\.ks\[at\]\)/.test(RS), "字幕只往前换，不来回闪");
  assert.ok(/ctxFor\(hosts\[0\], \{ queryText: topic, loreScope: "creative", loreText: topic \}\), recentChat: "" \}/.test(app) && /retrieveMemories\(memLibRef\.current, c\.id, topic, \{ limit: 3/.test(app), "记忆按节目挑，其他几位主持也各带几条");
  assert.ok(/loreScope: "creative", loreText: topic/.test(app) && /\{ \.\.\.ctxFor\(w, \{ loreScope: "creative"/.test(app) && /别册、电台/.test(src("js/screens-ui.js")), "电台、别册读世界书「故事创作」那一章");
  assert.ok(/【写信人、来电人叫什么】/.test(K.instruction(show, { hosts: [{ name: "A" }] })) && /不要写成「形容词＋的＋名词」/.test(RS), "署名别都是形容词的谁");
  const i1 = K.instruction(show, { hosts: [{ name: "A" }] });
  assert.ok(/【这一期来信来电的人】/.test(i1) && /情绪 正负 -?\d/.test(i1) && /年纪 \d+ 岁上下/.test(K.slotOf()) && !/【这一期来信来电的人】/.test(K.instruction(show, { hosts: [{ name: "A" }], private: true })) && !/TOPIC_POOL/.test(RS), "来信来电的人现掷几根轴，不给题目");
  const iT = K.instruction(Object.assign({}, show, { type: "talk" }), { hosts: [{ name: "A" }] });
  assert.ok(/【吐槽脱口秀怎么做】/.test(iT) && /歌 2 首左右/.test(iT) && !/【吐槽脱口秀怎么做】/.test(K.instruction(show, { hosts: [{ name: "A" }] })), "吐槽脱口秀有自己的做法，歌少段子多");
  ["night", "music", "story", "advice", "job", "qa"].forEach(k => { const ii = K.instruction(Object.assign({}, show, { type: k }), { hosts: [{ name: "A" }] }); assert.ok(ii.indexOf(K.HOW[k]) >= 0, k + " 有自己的做法"); });
  const iD = K.instruction(Object.assign({}, show, { desc: "每期都从一封旧信开场" }), { hosts: [{ name: "A" }] });
  assert.ok(iD.lastIndexOf("【这档节目自己的说明】") > iD.indexOf("【一期的结构】") && !/另外：每期都从/.test(iD), "她自己写的说明挪到最后、写明以它为准");
  for (let k = 0; k < 40; k++) assert.ok(+/年纪 (\d+)/.exec(K.slotOf(true))[1] >= 18, "深夜台来信来电的人都成年");
  assert.ok(K.planOf({ type: "drama" }).letters === 0 && /这一期没有 letter 段/.test(K.instruction(Object.assign({}, show, { type: "drama" }), { hosts: [{ name: "A" }] })), "情景剧场没有来信");
  assert.ok(/来信、来电也用同一门语言/.test(K.instruction(Object.assign({}, show, { type: "listen" }), { hosts: [{ name: "A" }] })), "听力台来信来电也用那门语言");
  assert.ok(!/【早安台怎么做】[^【]*800/.test(K.instruction(Object.assign({}, show, { type: "morning" }), { hosts: [{ name: "A" }] })) && K.planOf({ type: "morning" }).words === 800, "早安台长短走 planOf，不在两处写数");
  assert.ok(K.defaultName([{ name: "甲" }, { name: "乙" }]) === "甲和乙的电台" && K.defaultName([{ name: "甲" }]) === "甲 的电台" && /他们的电台/.test(K.defaultName([{ name: "甲" }, { name: "乙" }, { name: "丙" }])), "没写名字时几位主持都写上");
  Object.keys(K.FLOW).forEach(k => assert.ok(K.instruction(Object.assign({}, show, { type: k, desc: "" }), { hosts: [{ name: "A" }] }).indexOf(K.FLOW[k]) >= 0, k + " 用自己的一期结构"));
  const cu = Object.assign({}, show, { type: "custom", songs: 0, letters: 5, flow: "先连放三首歌再一起读信", fixed: "开头念一条天气" });
  const iC = K.instruction(cu, { hosts: [{ name: "A" }] });
  assert.ok(K.planOf(cu).songs === 0 && K.planOf(cu).letters === 5 && /一期的流程：先连放三首歌再一起读信/.test(iC) && /每一期都要有的：开头念一条天气/.test(iC) && /照这档节目自己定的流程排/.test(iC), "自己写：歌几首、信几封、流程、固定环节都能定");
  assert.ok(K.planOf(Object.assign({}, show, { songs: "" })).songs === K.planOf(Object.assign({}, show)).songs, "空着就照默认");
  assert.ok(/【主持那边此刻的天气】/.test(app) && /WorldWeather\.dayOf\(r\.world\.id \+ "\|" \+ \(r\.node \|\| ""\), r\.terrain, worldWxNow\(c\.id\)\)/.test(app.slice(app.indexOf("const wxOf = c =>"), app.indexOf("const wxOf = c =>") + 800)), "电台天气：架空世界照那个世界的天气");
  // 收听的人（她 2026-12-07）：下期投票（她那一票算两票）、留言、老听众都进下一期
  assert.deepStrictEqual(K.voteWinner({ next: ["甲", "乙"], votes: { C: 0, D: 0 }, myVote: 1 }).i, 0, "她一票算两票，平了取靠前");
  assert.strictEqual(K.voteWinner({ next: ["甲", "乙"], votes: { C: 0, D: 0, E: 1 }, myVote: 1 }).i, 1);
  K.patch(() => ({ shows: [{ id: "shv", hosts: ["a"], listeners: ["c"] }], eps: [{ id: "e9", showId: "shv", status: "done", title: "上期", next: ["聊猫", "聊狗"], votes: { C: 1 }, myVote: 0, board: [{ who: "C", text: "好听" }],
    segs: [{ kind: "letter", from: "C", text: "信" }, { kind: "call", from: "C", text: "电话" }] }] }));
  const iv = K.instruction({ id: "shv", type: "night", hosts: ["a"], listeners: ["c"] }, { hosts: [{ name: "A" }], listenNames: ["C", "D"] });
  assert.ok(/【这一期的题目】[^\n]*聊猫/.test(iv) && /好听/.test(iv) && /C（来过 3 次）/.test(iv) && /dedic/.test(iv) && /意见对不上/.test(iv) && /另交 next/.test(iv), "投出来的题、留言、老听众、点歌、互掐都进下一期");
  assert.ok(!/另交 next/.test(K.instruction({ id: "shv", type: "night" }, { hosts: [{ name: "A" }], request: { title: "x" } })), "点歌台不出下期题目");
  // 出事故、连载、投稿、点歌接力（她 2026-12-07「6789可以」）
  const sv = { id: "shs", type: "story", hosts: ["a"], listeners: ["c"], serial: { on: true, sofar: "女孩在找一只猫", hook: "门开了", n: 2 } };
  K.patch(d => ({ eps: [{ id: "e8", showId: "shs", status: "done", title: "x", segs: [{ kind: "song", dedic: { from: "C", next: "D" } }] }].concat(d.eps) }));
  const is = K.instruction(sv, { hosts: [{ name: "A" }], listenNames: ["C", "D"], accident: "出状况的是外面" });
  assert.ok(/第 3 期/.test(is) && /女孩在找一只猫/.test(is) && /门开了/.test(is) && /另交 serial/.test(is), "连载：前情和钩子");
  assert.ok(/【这一期出了点状况】[^\n]*出状况的是外面/.test(is), "出事故掷轴");
  assert.ok(!/【这一期出了点状况】/.test(K.instruction(sv, { hosts: [{ name: "A" }], accident: "" })), "没掷到就没有");
  assert.ok(/【点歌接力】[^\n]*D/.test(is) && /sub:true/.test(is), "接力棒、投稿");
  console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });

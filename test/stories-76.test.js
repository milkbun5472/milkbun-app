const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const R = f => fs.readFileSync(__dirname + "/../js/" + f, "utf8");
test("版面：模型给的 0~1 位置换成拼壁纸画布的坐标，越界的夹住", () => {
  global.window = { Collage: { BGS: { cream: {}, night: {} } } };
  global.loadJSON = () => []; global.saveJSON = () => true;
  new Function(R("stories.js"))();
  const L = window.Stories.layoutFrom({ bg: "night", font: "serif", texts: [{ t: "下雨了", x: 0.5, y: 2, size: 999, color: "#fff" }], stickers: [{ ch: "☔", x: 0.1, y: 0.1, size: 100 }] }, true);
  assert.equal(L.tpl, "blank"); assert.equal(L.bg, "night");
  assert.equal(L.free[0].type, "photo"); assert.equal(L.free[1].text, "下雨了");
  assert.ok(L.free[1].y <= 2340 * 0.95 && L.free[1].size <= 180);
  assert.equal(L.deco[0].ch, "☔");
  assert.equal(window.Stories.layoutFrom({ bg: "nope" }, false).bg, "cream");
});
test("接线：聊天回复里的 story、开关跟着朋友圈、TA 看得到她的动态、聊天列表头像框、朋友圈主页过往", () => {
  const A = R("app.js"), C = R("components.js"), E = R("engine.js"), I = fs.readFileSync(__dirname + "/../index.html", "utf8");
  assert.match(A, /const storyOnFor = id => \{ const s = settingsFor\(id\) \|\| \{\}; return s\.autoStory != null \? !!s\.autoStory : !!s\.autoMoment; \};/);
  assert.match(A, /story:string=顺手发一条限时动态/); assert.match(A, /if \(_st\) storyMake\(char, _st\);/);
  assert.match(A, /storyLine: \(\(\) => \{/); assert.match(E, /if \(!ctx\.notRoleplay && ctx\.storyLine\) parts\.push\(ctx\.storyLine\);/);
  assert.match(A, /onStoryReply: \(st, tx, kind\) => \{/);
  assert.match(C, /storyRing\(c\.id, h\(Avatar/); assert.match(C, /startTpl: "blank"/); assert.match(C, /h\(window\.Stories\.StoryArchive/);
  assert.match(C, /settings\.autoStory != null \? !!settings\.autoStory : !!settings\.autoMoment/);
  assert.match(I, /<script src="js\/stories\.js\?v=/);
});
test("每 24 小时最多挂几条：满了就不给 story 这一格", () => {
  const A = R("app.js"), C = R("components.js");
  assert.match(A, /const storyRoomFor = id => storyOnFor\(id\) && !\(window\.Stories && window\.Stories\.activeOf\(id\)\.filter\(s => !s\.manual\)\.length >= storyMaxFor\(id\)\);/);
  assert.equal((A.match(/storyRoomFor\(charId\)\) openCaps\.push\("story"\)/g) || []).length, 1);
  assert.match(C, /"data-wk": "storymax"/); assert.match(A, /storyMax: Math\.max\(1, Math\.min\(10, Number\(s\.storyMax\) \|\| 3\)\)/);
});
test("她叫出来的那条不占名额", () => {
  const A = R("app.js"), C = R("components.js");
  assert.match(A, /activeOf\(id\)\.filter\(s => !s\.manual\)\.length >= storyMaxFor\(id\)/);
  assert.match(A, /onStoryNow: id => \{[^\n]*storyMake\(c, "", true\)/);
  assert.match(C, /\["让 TA 发", "[^"]*", \(\) => setStAsk\(true\), "storynow"\]/); assert.match(C, /onStoryNow\(c\.id\)/);
});
test("朋友圈里头像带框、点头像看动态、点名字进主页", () => {
  const C = R("components.js");
  assert.match(C, /onClick: \(\) => \{ const act = mfAct\(c\.id\); if \(act\.length\) setMfStory\(act\); else onOpenProfile\(c\.id\); \}/);
  assert.match(C, /role: "button", onClick: \(\) => onOpenProfile\(c\.id\)/);
  assert.match(C, /MomentsFeed, \{ onStoryReply,/);
});
test("第二版：贴纸、只给谁看、精选", () => {
  const S = window.Stories;
  assert.equal(S.normSticker({ type: "poll", q: "吃啥", opts: ["火锅"] }), null);
  assert.deepStrictEqual(S.normSticker({ type: "poll", q: "吃啥", opts: ["火锅", "烤肉"] }).opts, ["火锅", "烤肉"]);
  assert.ok(S.normSticker({ type: "countdown", q: "见面", days: 3 }).at > Date.now());
  assert.equal(S.visibleTo({ by: "me", audience: ["a"] }, "b"), false); assert.equal(S.visibleTo({ by: "me", audience: ["a"] }, "a"), true);
  assert.equal(S.visibleTo({ by: "c1" }, "b"), true);
  const A = R("app.js"), C = R("components.js");
  assert.match(A, /storyVote:string=投她限时动态上那个投票/); assert.match(A, /window\.Stories\.vote\(_p\.id, charId, _k\)/);
  assert.match(A, /SK\.activeFor\("me", char\.id\)/); assert.match(A, /sticker: d && d\.sticker,/);
  assert.match(C, /"data-wk": "storypost"/); assert.match(C, /h\(window\.Stories\.StoryHighlights/);
});
test("跟 TA 有关系的人也会看、会投、会回——排卡那一次顺便写，不另花调用", () => {
  const S = window.Stories, A = R("app.js");
  assert.equal(typeof S.applyCrowd, "function");
  assert.match(A, /const related = \(characters \|\| \[\]\)\.filter\(c => c && c\.id !== char\.id && \(\(rels \|\| \{\}\)\[char\.id \+ "->" \+ c\.id\]/);
  assert.match(A, /window\.Stories\.applyCrowd\(_row\.id, d\.crowd\.map/);
  assert.match(A, /\\"crowd\\":\[/);
});
test("去重、自动翻页、头像、补图", () => {
  const S = window.Stories, A = R("app.js"), J = R("stories.js");
  assert.equal(S.similar("更衣室走廊温度正常", "更衣室走廊温度正常！"), true);
  assert.equal(S.similar("下雨了", "今天吃火锅"), false);
  assert.match(A, /if \(idea && window\.Stories\.dupOf\(char\.id, idea\)\) return;/);
  assert.match(J, /const paused = held \|\| typing \|\| !!draft \|\| !!ans/); assert.match(J, /const DUR = 10000/);
  assert.match(J, /window\.__storyAvatar/); assert.match(A, /window\.__storyGenPhoto = async st =>/);
  assert.match(A, /raw: d \|\| null, photoDesc: d && d\.photo, photoKind: d && d\.photoKind,/);
  assert.ok(J.indexOf("const DUR = 10000") < J.indexOf("if (!s) return null;"), "hook 在提前 return 前面");
});
test("谁的动态都能删、图会画什么默认收着", () => {
  const J = R("stories.js");
  assert.match(J, /"data-wk": "storydel", onClick: \(\) => \{ const doIt/); assert.ok(!/mine && onDelete \? h\("button", \{ "data-wk": "storydel"/.test(J));
  assert.match(J, /const \[photoOpen, setPhotoOpen\] = React\.useState\(false\)/);
});
test("TA 自己挑谁能看：仅她、密友、所有人", () => {
  const S = window.Stories, A = R("app.js");
  assert.equal(S.visibleTo({ by: "c1", audience: ["me"] }, "c2"), false); assert.equal(S.visibleTo({ by: "c1", audience: ["me"] }, "me"), true);
  assert.equal(S.audLabel({ by: "c1", audience: ["me"] }), "仅你可见"); assert.equal(S.audLabel({ by: "c1", audience: ["me", "c2"] }), "密友可见");
  assert.match(A, /const _aud = _who === "me" \? \["me"\] : _who === "close" && _close\.length \? \["me"\]\.concat\(_close\) : null;/);
});
test("第三版：表情回应、存图、秒删、深夜、信息贴纸、转发、同框、群里", () => {
  const J = R("stories.js"), A = R("app.js"), C = R("components.js");
  assert.match(J, /\["❤️", "😂", "😮", "😢", "🔥", "👏"\]/); assert.match(J, /markSaved\(s\.id, viewer\)/);
  assert.match(J, /function sweep\(\)/); assert.match(J, /"data-wk": "storyghost"/);
  const L = window.Stories.layoutFrom({ bg: "night", texts: [{ t: "睡不着", color: "#111111" }], chips: [{ type: "location", text: "江边", x: .3, y: .1 }] }, false);
  assert.equal(L.free.find(f => f.text === "睡不着").color, "#f3eee8"); assert.ok(L.free.some(f => f.text === "📍 江边" && f.tstyle === "strip"));
  assert.match(A, /deleteAt: _regret \? Date\.now\(\) \+ _regret \* 60000 : 0/); assert.match(A, /if \(d && _night\) d\.bg = "night";/);
  assert.match(A, /storyRepost:string=/); assert.match(A, /const storyRepost = async \(char, comment\) =>/);
  assert.match(A, /看过了，什么也没说/); assert.match(A, /把这张存下来了/);
  assert.match(C, /"data-wk": "storyco"/); assert.match(A, /const gStoryHint = /);
});
test("动态上的歌真的能听", () => {
  const J = R("stories.js"), A = R("app.js"), C = R("components.js");
  assert.match(J, /"data-wk": "storymusic", onClick: \(\) => window\.__storyPlay\(cur\.music\)/);
  assert.match(A, /window\.__storyPlay = async \(m, auto, keep\) => \{[\s\S]{0,900}await playSong\(/); assert.match(A, /music: _music,/);
  assert.match(C, /"data-wk": "storywithsong"/);
});
test("没一起听也能挂歌：TA 点名一首，去云村搜到才挂；搜歌跟唱片共用一份", () => {
  const A = R("app.js");
  assert.match(A, /const searchSong = async query =>/); assert.match(A, /const song = Object\.assign\(songFromSearch\(sr\), \{ by: "me"/);
  assert.match(A, /if \(!_song && d && d\.song\) \{ const sg = await searchSong\(/);
});

test("歌自动放、做成顶上的横幅；补的图贴在原卡上", () => {
  const J = R("stories.js"), A = R("app.js");
  assert.match(J, /window\.__storyPlay\(m, true\);\s*\n\s*return \(\) => \{ if \(window\.__storyStop\) window\.__storyStop\(\); \};/);
  assert.match(J, /async function overlayPhoto\(cardBlob, photoBlob, raw\)/); assert.match(J, /await overlayPhoto\(card, photoBlob, s0\.raw\)/);
  assert.match(A, /window\.__storyStop = async \(\) =>/);
  assert.ok(J.indexOf("window.__storyPlay(m, true)") < J.indexOf("if (!s) return null;"), "hook 在提前 return 前面");
});
test("歌能从中间一段开始放，她和 TA 都能挑", () => {
  const A = R("app.js"), C = R("components.js");
  assert.match(A, /const at = Math\.max\(0, Number\(m\.at\) \|\| 0\)/); assert.match(A, /at: Math\.max\(0, Math\.min\(600, Math\.round\(Number\(d\.songAt\) \|\| 0\)\)\)/);
  assert.match(C, /"data-wk": "storysongat"/);
});

test("生图竖版、可藏字、可单独存照片", () => {
  const fs = require("fs"); const st = fs.readFileSync("js/stories.js", "utf8"), app = fs.readFileSync("js/app.js", "utf8");
  assert.ok(/size: "1024x1536"/.test(app));
  assert.ok(st.includes("photoKey") && st.includes('"storybare"') && st.includes('"storyphotosave"'));
});

test("第四批：TA 回她的动态、时间贴纸、连发、月回顾", () => {
  const st = fs.readFileSync("js/stories.js", "utf8"), app = fs.readFileSync("js/app.js", "utf8");
  assert.ok(app.includes('openCaps.push("storyReact")') && app.includes("parsed.storyReact"));
  assert.ok(st.includes('time: "🕐"') && app.includes("_chipVals.time"));
  assert.ok(app.includes("const _more =") && st.includes("async function recap"));
});

test("她发动态的编辑器不是壁纸那一套", () => {
  const c = fs.readFileSync("js/collage.js", "utf8"), cp = fs.readFileSync("js/components.js", "utf8");
  assert.ok(cp.includes('startTpl: "blank", story: true'));
  assert.ok(c.includes('story ? "发一条限时动态"') && c.includes('story ? "下一步"') && c.includes("def.n > 0 ? h(\"div\", { style: { display: \"grid\""));
});

test("拼卡贴纸能自己打 emoji", () => { const c = fs.readFileSync("js/collage.js", "utf8"); assert.ok(c.includes('"collageemojiin"') && c.includes("x_collageEmoji")); });

test("看动态时底下那块叠在图上", () => { const st = fs.readFileSync("js/stories.js", "utf8"); assert.ok(st.includes('zIndex: 5, padding: "40px 12px calc(env(safe-area-inset-bottom')); });

test("按住只看图", () => { const st = fs.readFileSync("js/stories.js", "utf8"); assert.equal((st.match(/opacity: held \? 0 : 1/g) || []).length, 2); });

test("论坛楼中楼回复匿名标签用的是 post", () => { const s = fs.readFileSync("js/screens-ui.js", "utf8"); assert.ok(!s.includes("(p.anon || cm.anon || r.anon)")); });

test("互动贴纸不被底下那块压住", () => { const st = fs.readFileSync("js/stories.js", "utf8"); assert.ok(st.includes('top: "52%", transform: "translateY(-50%)", zIndex: 6,')); });

test("顶上一截让给头像名字", () => { const st = fs.readFileSync("js/stories.js", "utf8"); assert.ok(st.includes("num(tx.y, 0.2,") && st.includes("num(c.y, 0.2,") && st.includes('className: "truncate", style: { fontWeight: 600')); });

test("日程换段有几率发一条", () => { const a = fs.readFileSync("js/app.js", "utf8"); assert.ok(a.includes("window.__storySeg") && a.includes("saveJSON(\"x_storySeg\"") && /Math\.random\(\) >= 0\.2\) return;/.test(a) && a.includes("storyQ.push(c.id)")); });

test("TA 翻到健康就翻到这周", () => { const a = fs.readFileSync("js/app.js", "utf8"), hl = fs.readFileSync("js/health.js", "utf8"); assert.ok(a.includes('window.__openSub = { screen: "health", sub: "week" }') && hl.includes('["today", "body", "week"]') && hl.includes('["走路",')); });

test("健康每天步数一格、查手机能快进", () => { const hl = fs.readFileSync("js/health.js", "utf8"), pk = fs.readFileSync("js/peek-phone.js", "utf8"); assert.ok(hl.includes('"healthsteps"') && pk.includes('"peekspeed"') && pk.includes("ms / speed()")); });

test("翻手机等待那句提示", () => { const pk = fs.readFileSync("js/peek-phone.js", "utf8"); assert.ok(pk.includes('"peekwait"') && fs.readFileSync("js/app.js", "utf8").includes("waitStage:")); });

test("记忆库选了人能手动抽、能导入旧长期记忆", () => { const u = fs.readFileSync("js/screens-ui.js", "utf8"); assert.ok(u.includes('"memextract"') && u.includes('"memimportold"') && fs.readFileSync("js/app.js", "utf8").includes("onExtractFor: extractMemForChar")); });

test("朋友圈分享音乐：她能带歌、TA 能配歌、模型看得到", () => {
  const c = fs.readFileSync("js/components.js", "utf8"), a = fs.readFileSync("js/app.js", "utf8");
  assert.ok(c.includes("function MomentMusic(") && c.includes('"momusicpick"') && c.includes("music: withMusic && music ? music : null"));
  assert.ok(a.includes("momentSong:string=") && a.includes("parsed.momentSong") && (a.match(/momMusicLine\(m/g) || []).length >= 3);
});

test("朋友圈顶上照微信：封面、相机菜单（发朋友圈／让角色发／自动配图），发朋友圈的挂点还在", () => {
  const c = fs.readFileSync("js/components.js", "utf8");
  assert.ok(c.includes('"data-wk": "mocoverhead"') && c.includes('"data-wk": "mocammenu"') && c.includes('"data-wk": "mocompose"') && c.includes("h(MomentAutoImgSwitch, null)"));
});

test("朋友圈：按面具看、换封面、每条的操作收进「··」（首页和主页同一份）", () => {
  const c = fs.readFileSync("js/components.js", "utf8"), a = fs.readFileSync("js/app.js", "utf8");
  assert.ok(c.includes("function MomentActions(") && (c.match(/h\(MomentActions, \{/g) || []).length === 2);
  assert.ok(c.includes('"data-wk": "momaskview"') && c.includes('"data-wk": "mocoverpick"') && a.includes("window.__momMaskOf =") && a.includes("onSetMomCover:"));
});

test("朋友圈相机在顶栏、换封面小图标两处共用一份", () => { const c = fs.readFileSync("js/components.js", "utf8"); assert.ok(c.includes('tab === "moments" ? h("button", { "data-wk": "mocam"') && (c.match(/h\(MomentCoverPick, \{/g) || []).length === 2); });

test("看完动态换回原来在放的那首", () => { const a = fs.readFileSync("js/app.js", "utf8"); assert.ok(a.includes("if (!storySongRef.current) roomMusicEnter(() => false, null);") && a.includes("await roomMusicLeave(() => String(playerSongIdRef.current) === sid);")); });

test("朋友圈能带定位：她发时取「我在哪」那一份、TA 能写 momentPlace、模型看得到", () => {
  const c = fs.readFileSync("js/components.js", "utf8"), a = fs.readFileSync("js/app.js", "utf8");
  assert.ok(c.includes("function MomentLoc(") && (c.match(/h\(MomentLoc, \{/g) || []).length === 2 && c.includes("fetchLocalEnv()"));
  assert.ok(a.includes("momentPlace:string=") && a.includes('"（定位：" + m.location'));
});

test("朋友圈新消息提醒在封面下面", () => { const c = fs.readFileSync("js/components.js", "utf8"); assert.ok(c.includes("newsBar: momNews.length ? h(\"div\", { \"data-wk\": \"momnews\"") && c.includes(", newsBar || null, gen &&")); });

test("朋友圈五样：小锁、点名字进主页、看过没吭声、转进聊天、最近多久可见", () => {
  const c = fs.readFileSync("js/components.js", "utf8"), a = fs.readFileSync("js/app.js", "utf8");
  assert.ok(c.includes('"data-wk": "molock"') && c.includes('"data-wk": "molikername"') && c.includes('"data-wk": "moseen"') && c.includes('"data-wk": "momshare"') && c.includes('"data-wk": "momrange"'));
  assert.ok(a.includes("seenBy: [...(m.seenBy || []), charId]") && a.includes("const shareMomentTo = (m, cid) =>") && a.includes("momInRange(m) && !friendCut(charId)"));
  assert.ok(!/pChat\(cid[\s\S]{0,200}replyNow/.test(a.slice(a.indexOf("const shareMomentTo"), a.indexOf("const openMomProfile"))), "转过去不许替 TA 开口");
});

test("查手机朋友圈：机主自己那条用机主的脸、没人赞评不画空灰条", () => { const p = fs.readFileSync("js/phone-ui.js", "utf8"); assert.ok(p.includes("? selfFace : person(m.author)") && p.includes("!arr(m.likes).length && !arr(m.comments).length ? null")); });

test("查手机朋友圈：他自己那条底下的赞和评论全抄上", () => { const a = fs.readFileSync("js/app.js", "utf8"); assert.ok(a.includes("(m.comments || []).filter(c => c && (String(m.characterId) === String(char.id) || known.has(c.author)")); });

test("查手机能用 TA 的名义评论朋友圈；TA 主页只许上下滑", () => {
  const p = fs.readFileSync("js/phone-ui.js", "utf8"), a = fs.readFileSync("js/app.js", "utf8"), c = fs.readFileSync("js/components.js", "utf8");
  assert.ok(p.includes('"data-wk": "pmomreply"') && a.includes("window.__peekMomentComment = (cid, mid, text)") && a.includes("_real: true, _id: m.id"));
  assert.ok(c.includes('overscrollBehavior: "contain", overflowX: "hidden"'));
});

test("朋友圈评论框 16 号字、不撑宽（首页和主页）", () => { const c = fs.readFileSync("js/components.js", "utf8"); assert.ok(c.includes('style: { minWidth: 0, width: 0, fontFamily: F_BODY, fontSize: 16, background: t.bg2,') && c.includes("fontSize: 16,   // 小于 16 苹果")); });

test("周刊：采访没写成的那位留个位子能重刷", () => { const w = fs.readFileSync("js/weekly.js", "utf8"); assert.ok(w.includes("auto: true, failed: true,") && w.includes("Object.assign({}, en, fresh, { failed: false })")); });

test("TA 朋友圈主页铺白、赞和评论一个框", () => { const c = fs.readFileSync("js/components.js", "utf8"); assert.ok(c.includes('overflowX: "hidden", background: momPaper(t) } },') && c.includes('"data-wk": "mocomments", className: "mt-2.5 rounded-lg px-3 py-2"')); });

test("限时动态的字：长了折行、靠边的挪进来，整行都在卡里", () => {
  global.window = { Collage: { BGS: { cream: {} } } }; global.loadJSON = () => []; global.saveJSON = () => true;
  delete require.cache[require.resolve("../js/stories.js")]; require("../js/stories.js");
  const L = window.Stories.layoutFrom({ texts: [{ t: "某人单方面宣布我不够健康还说我应该多运动多喝水早点睡觉", x: 0.92, y: 0.3, size: 120 }, { t: "短句", x: 0.92, y: 0.5, size: 90 }] }, false);
  assert.ok(L.free.length >= 3);
  L.free.forEach(f => { const w = Array.from(f.text).length * f.size * 1.02; assert.ok(w >= 1080 - 120 || (f.x - w / 2 >= 59 && f.x + w / 2 <= 1021), f.text); });
});

test("看动态从第一条没看过的翻起，全看过才从头", () => { const st = fs.readFileSync("js/stories.js", "utf8"); assert.ok(st.includes("if (start || archive || fixed) return") && st.includes(".seen || {})[viewer]);\n      return k >= 0 ? k : 0;")); });

test("聊天那个 app 的顶栏底栏、评论框用微信那种浅灰", () => { const c = fs.readFileSync("js/components.js", "utf8"); assert.ok(c.includes("function wxGrey(t)") && c.includes("background: wxGrey(t),") && (c.match(/background: wxGrey\(t\)/g) || []).length >= 3); });

test("锁脸能多放两个角度：出图拼成一张三视图，云备份带得走", () => {
  const e = fs.readFileSync("js/engine.js", "utf8"), u = fs.readFileSync("js/screens-ui.js", "utf8"), a = fs.readFileSync("js/app.js", "utf8"), cl = fs.readFileSync("js/cloud.js", "utf8");
  assert.ok(e.includes("async function refWithAngles(r)") && e.includes(".map(refWithAngles));"));
  assert.ok(u.includes('"data-wk": "refextras"') && u.includes("refExtras: (refExtras || []).filter(Boolean).slice(0, 2),"));
  assert.ok(a.includes("window.__refExtrasOf = r =>") && (cl.match(/row\.refExtras/g) || []).length >= 4);
});

test("你自己的资料和面具也能放三个角度", () => { const c = fs.readFileSync("js/components.js", "utf8"), a = fs.readFileSync("js/app.js", "utf8"); assert.ok((c.match(/"data-wk": "refextras"/g) || []).length === 1 && c.includes("refExtras: (refExtras || []).filter(Boolean).slice(0, 2), photoOutfit") && a.includes("(profile && profile.refPhoto === r ? profile : null) || (masks || []).find(x => x && x.refPhoto === r)")); });

test("线下这一场原文最多带几拍能调", () => { const a = fs.readFileSync("js/app.js", "utf8"), c = fs.readFileSync("js/components.js", "utf8"); assert.ok(a.includes("const offSumPlan = rawN =>") && a.includes("offlineSumBlock(sess, _plan)") && c.includes('"data-wk": "offrawbeats"') && c.includes("rawBeats: sRawN,")); });

test("外卖挪到购物旁边（一次）", () => {
  const c = fs.readFileSync("js/components.js", "utf8");
  assert.ok(!c.includes('joinAppOnce("takeout", "shop"'), "老用户的主屏不替她挪");
  assert.ok(/f_def_daily: \{ name: "每日看", keys: \[[^\]]*"shop", "takeout"/.test(c), "第一次开的人外卖跟购物在一个文件夹");
  const S = {}; global.loadJSON = (k, d) => (k in S ? JSON.parse(S[k]) : d); global.saveJSON = (k, v) => { S[k] = JSON.stringify(v); };
  const src = c.slice(c.indexOf("function joinAppOnce("), c.indexOf("// 一个 app 还在当初自动放的那个文件夹里"));
  const join = new Function("loadJSON", "saveJSON", src + "; return joinAppOnce;")(global.loadJSON, global.saveJSON);
  S.x_homeLayout = JSON.stringify({ 0: ["chat", "shop", "diary"], 1: ["memlib"], 2: ["takeout"] }); S.x_homeFolders = "{}";
  join("takeout", "shop", "f1");
  assert.deepEqual(JSON.parse(S.x_homeLayout), { 0: ["chat", "shop", "takeout", "diary"], 1: ["memlib"] });
});

test("论坛小号被她当面点破时有反应", () => { const a = fs.readFileSync("js/app.js", "utf8"); assert.ok(a.includes("她要是在楼里当面点破这个小号就是你，你就不再只是一个陌生网友")); });

test("限时动态可以只是 TA 自己的日子", () => { const a = fs.readFileSync("js/app.js", "utf8"); assert.ok(a.includes("限时动态是你自己日子的一角——照你今天的日程此刻在干嘛")); });

test("她攒着没让 TA 回的几条，说清各是多久以前发的", () => { const a = fs.readFileSync("js/app.js", "utf8"); assert.ok(a.includes("const herPendingAgoHint = ") && a.includes("const pendHint = (!roomClockOn || (opts.proactive && !_herWaiting)) ? \"\" : herPendingAgoHint(") && a.includes("+ gapHint + pendHint + crossChannelHint") && a.includes("const gPendHint = ") && a.includes("gTimeHint + gPendHint + ")); });

test("线上话照带，中间隔着的前几场线下插一行", () => { const a = fs.readFileSync("js/app.js", "utf8"); assert.ok(a.includes('_surface: "offmark"') && !a.includes("_prevOffEnd") && fs.readFileSync("js/engine.js", "utf8").includes('m._surface === "offmark"')); });

test("带最近几场线下：从早到晚排、写清几点到几点；群线下也只带上一场之后的群聊", () => {
  const a = fs.readFileSync("js/app.js", "utf8");
  assert.ok(a.includes(".sort((a, b) => (b.endTs || 0) - (a.endTs || 0)).slice(0, n).reverse();") && a.includes("这之间大家线下见过一面"));
});

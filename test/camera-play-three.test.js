// 相机·漂流相机／巡演／真人秀：首页三张卡、三个页面、app.js 那几枪都接上；调用记录有名字、归进「相机」那条线路
const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs"); const path = require("path");
process.chdir(path.join(__dirname, ".."));
const app = fs.readFileSync("js/app.js", "utf8"), cam = fs.readFileSync("js/camera.js", "utf8"), story = fs.readFileSync("js/camera-story.js", "utf8"), eng = fs.readFileSync("js/engine.js", "utf8");
test("三样都接上了", () => {
  for (const [w, fns] of [["CameraDrift", ["driftShot", "driftDevelop"]], ["CameraTour", ["tourPlan", "tourStop", "tourFinale"]], ["CameraShow", ["showPlan", "showEp", "showFinale"]]]) {
    assert.match(story, new RegExp("window\\." + w + " = " + w));
    assert.match(cam, new RegExp("h\\(window\\." + w + ","));
    for (const f of fns) { assert.match(app, new RegExp("const " + f + " = async")); assert.match(app, new RegExp(": " + f + "[,}]")); assert.match(eng, new RegExp('"' + f + '": "相机·')); }
  }
});
test("三样都留草稿（跟旅行同一个 useDraft）", () => {
  for (const k of ["x_driftDraft", "x_tourDraft", "x_showDraft"]) assert.match(story, new RegExp('useDraft\\("' + k + '"'));
});
test("漂流相机没冲洗之前照片盖着", () => {
  assert.match(story, /dev \? h\("div", \{ style: \{ position: "relative", width: "84%"/);
  assert.match(story, /"data-wk": "driftunseen"/);
});
test("巡演：好几个人、她跟着去、每站重拍、安可和台下", () => {
  assert.match(app, /const tourIds = tour =>/);
  assert.match(app, /camInFrame\(camMeIds\(ids, tour\.meGo \|\| tour\.meIn\), names\)/);   // v91.172 起她也能上台：跟着去或上台都算入镜
  assert.match(story, /const playAt = async at =>/);
  assert.match(story, /"data-part": "redostop"|"redostop"/);
  assert.match(story, /"tourencore"/); assert.match(story, /"tourfan"/);
});
test("漂流相机：她也能传相机、冲洗后投最佳最丑", () => {
  assert.match(story, /myTurn = holderId === "me" && !full/);
  assert.match(story, /withMe: true, wk: "driftone"/);
  assert.match(app, /best: no\(bs\.no\) \? \{ no: no\(bs\.no\), why: camT\(bs\.why\) \} : null/);
});
test("真人秀：题材自己挑、每期重录、她写这期行动、匿名短信到收官才揭晓", () => {
  assert.match(story, /const GENRES = \[/);
  assert.match(app, /const showEp = async \(show, idx, move\) =>/);
  assert.match(story, /"redoep"/);
  assert.match(story, /show\.finale \? "发件人：" \+ e\.done\.sms\.from : "发件人收官那期揭晓"/);
  assert.match(app, /const showLove = show =>/);
});
test("漂流相机每张都有人：没有不带人的那一枝", () => {
  const body = app.slice(app.indexOf("const driftShot = async"), app.indexOf("const driftDevelop = async"));
  assert.ok(!/buildScenePrompt/.test(body));
  assert.match(body, /if \(!cast\.length\) cast = \[holder\];/);
});
test("TX 出来的可能是一块显示件，不能拿去跟字拼（她 2026-12-01 截图「背面：[object Object]」）：拼字的地方用 flat", () => {
  const bad = story.split("\n").filter(l => /" \+ TX\(|TX\([^()]*\) \+ "/.test(l));
  assert.deepStrictEqual(bad, []);
});
test("一次写好几个人的话：每个人用自己的声音（tripCastLines 末尾带 castVoiceLines），电影台词和映后采访带上本人那几层", () => {
  assert.match(app, /\+ castVoiceLines\(cs\);\n  \};/);
  assert.match(app, /const castVoiceLines = \(cs, one, opt\) =>/);
  for (const f of ["movieScene", "moviePremiere"]) { const a = app.indexOf("  const " + f + " = async"), b = app.indexOf("\n  const ", a + 10); assert.match(app.slice(a, b), /voiceScene: true/); }
  for (const f of ["driftShot", "driftDevelop", "tourStop", "tourFinale", "showEp", "showFinale", "worldCard"]) { const a = app.indexOf("  const " + f + " = async"), b = app.indexOf("\n  const ", a + 10); assert.match(app.slice(a, b), /voice: true/, f); }
});
test("漂流相机能提前冲洗：拍到两张以上就有按钮，冲洗时这一卷到已拍的为止", () => {
  assert.match(story, /!full && !dev && n >= 2 \? h\("div", \{ key: "early"/);
  assert.match(story, /onDriftDevelop\(Object\.assign\(\{\}, roll, \{ total: roll\.frames\.length \}\)\)/);
});
test("漂流相机冲洗后能重拍一张：只重新出图、跟拍照那一枪共用 driftDraw", () => {
  assert.match(app, /const driftDraw = async \(roll, holder, photo, shot, inFrame, wear\) =>/);
  assert.match(app, /const driftReshoot = async \(roll, idx\) =>/);
  assert.match(app, /return await driftDraw\(roll, holder,/);
  assert.match(story, /const reshoot = async i =>/);
});
// 2026-12-01 她「能不能支撑多写点」→ 三样各多一段第三人称短篇；漂流相机、真人秀跟巡演一样先存字、再拍图
test("巡演一站、真人秀一期、漂流相机一张都多一段 story，页面折叠着放；漂流和真人秀先存字再拍图", () => {
  assert.match(app, /const camStorySpec = what =>/);
  ["相机·巡演一站", "相机·真人秀一期", "相机·漂流相机\""].forEach(lf => {
    const i = app.indexOf('logFrom: "' + lf.replace('\\"', '') + (lf.endsWith('"') ? '' : '"'));
    assert.ok(i > 0, lf); const blk = app.slice(Math.max(0, i - 6000), i);
    assert.match(blk, /camStorySpec\(/, lf + " 没要短篇"); assert.match(blk, /\\"story\\":/, lf + " 的格子里没有 story");
  });
  assert.equal((story.match(/h\(StoryFold, \{/g) || []).length, 6);   /* 2026-12-04 漫展「这一刻」也用这一格 */
  const trip = fs.readFileSync("js/camera-trip.js", "utf8");
  assert.match(trip, /function StoryFold\(/); assert.match(trip, /kit = \{ (?:biWrap, )?(?:askFix, fixThen, )?StoryFold,/);
  assert.match(trip, /h\(StoryFold, \{ th: \{\}, text: c\.story/);
  const tc = app.slice(app.indexOf("const tripCard = async"), app.indexOf("logFrom: \"相机·旅行明信片\""));
  assert.match(tc, /camStorySpec\(/); assert.match(tc, /\\"story\\":/);
  // 写字那一枪不再出图：图交给 driftReshoot / showDraw
  const ds = app.slice(app.indexOf("const driftShot = async"), app.indexOf("const driftDraw = async"));
  assert.ok(!/castShotBlob|driftDraw\(/.test(ds));
  const se = app.slice(app.indexOf("const showEp = async"), app.indexOf("const showDraw = async"));
  assert.ok(!/castShotBlob/.test(se));
  assert.match(app, /onShowDraw: showDraw/);
  assert.match(story, /const drawStill = async at =>/);
});
test("巡演台上那张是台下拍的演出照：机位钉在台下／台侧，不走通用机位轮盘", () => {
  const a = app.indexOf("const tourDraw = async"), b = app.indexOf("\n  const ", a + 10), body = app.slice(a, b);
  assert.match(body, /shotLine: "机位：现场摄影师在台下前排或台侧/);
  assert.match(app, /const tourReshoot = async \(tour, idx, which\) =>/);
  assert.match(story, /const reshootOne = async \(at, which\) =>/);
});
test("每个人穿什么：写画面时写 wear、按人送进生图；旅行不拿衣柜，巡演台上穿整轮那套", () => {
  const eng = fs.readFileSync("js/engine.js", "utf8");
  assert.match(eng, /const of = String\(x\.outfit \|\| x\.photoOutfit \|\| ""\)\.trim\(\);/);
  for (const [f, how] of [["driftShot", "daily"], ["showEp", "daily"], ["tripCard", "trip"]]) {
    const a = app.indexOf("  const " + f + " = async"), b = app.indexOf("\n  const ", a + 10), body = app.slice(a, b);
    assert.ok(body.indexOf('camWearSpec(') >= 0 && body.indexOf('"' + how + '")') >= 0, f);
  }
  const t = app.slice(app.indexOf("  const tripCard = async")); assert.match(t.slice(0, 6000), /camApplyWear\(cast\.map\(x => \(\{ \.\.\.x, closet: "" \}\)\), camWithLock\(camWearOf\(d\), trip\.wearLock, uName\)\)[\s\S]{0,200}costume: true/   /* 2026-12-03 开局定了的那几个人整趟一身（camWithLock）*/);
  assert.match(app, /tour\.costumes \|\| \[\]\)\.map\(x => \(\{ who: x\.who, outfit: x\.look \}\)\)/);
  assert.match(story, /card\("costumes", "台上造型"/);
});
test("巡演台上几个人轮着说（mcs），安可、台下写成散场后观众讲起来的口气", () => {
  const a = app.indexOf("  const tourStop = async"), b = app.indexOf("\n  const ", a + 10), body = app.slice(a, b);
  assert.match(body, /mcs 是这一站在台上对全场说的话/);
  assert.match(body, /encore 是散场后一个台下观众随手发到网上的一条/);
  assert.match(story, /s\.done\.mcs && s\.done\.mcs\.length \? s\.done\.mcs/);
});
test("巡演谢幕也轮着说（speeches）", () => {
  assert.match(app, /speeches 是谢幕时在台上对全场说的最后的话/);
  assert.match(story, /tour\.finale\.speeches && tour\.finale\.speeches\.length/);
});
test("巡演、真人秀详情有路线图翻页：一站／一期一页，共用 routeBar／pageNav", () => {
  assert.match(story, /const routeBar = \(th, k, items, cur, onPick, hk\) =>/);
  assert.match(story, /routeBar\(th, k, tour\.stops\.map/);
  assert.match(story, /routeBar\(th, k, show\.episodes\.map/);
  assert.match(story, /s\.done && i === page0 \? h\("div", \{ key: i, "data-wk": "tourstop"/);
  assert.match(story, /e\.done && i === page0 \? h\("div", \{ key: i, "data-wk": "showep"/);
});
test("巡演一站分三步各存一次：先写字落下，再拍台上、再拍后台；断了能补拍", () => {
  const a = app.indexOf("  const tourStop = async"), b = app.indexOf("\n  const ", a + 10), body = app.slice(a, b);
  assert.ok(!/tourDraw\(/.test(body), "开这一场那一枪只写字");
  assert.match(story, /const shootInto = async \(at, which, tourNow\) =>/);
  assert.match(story, /await shootInto\(at, "stage", fresh\(\)\);[\s\S]{0,120}await shootInto\(at, "back", fresh\(\)\);/);
  assert.match(story, /"补拍台上这张"/); assert.match(story, /"补拍后台这张"/);
});
test("一次写好几个人：每个人带上最近跟她聊的几句和心情；巡演、真人秀说明是本人在演", () => {
  assert.match(app, /【每个人最近跟 " \+ uN \+ " 聊到的】/);
  assert.match(app, /这是一场巡演，台上的人是他们本人在演出/);
  assert.match(app, /嘉宾是他们本人在录节目/);
});
test("巡演后台单人照不总是领头：前几站拍过谁告诉模型，没认出就按站轮着来", () => {
  assert.match(app, /cast = storyCast\(\[ids\[idx % ids\.length\]\]\)/);
  assert.match(app, /这一站后台照里的人换一换，几个人轮着来/);
});
test("巡演谢幕后的信一人一段各自过翻译；早先合成一段的照「名字：」拆开", () => {
  assert.match(app, /letters 是散场以后写给她的/);
  const a = story.indexOf("  const splitByWho"), b = story.indexOf("  const scrollTopOf");
  const f = new Function(story.slice(a, b) + ";return splitByWho;")();
  assert.deepStrictEqual(f("裴照川：\nBonjour | 你好\n\n顾朝：\n宝宝", ["裴照川", "顾朝"], "X"), [{ who: "裴照川", text: "Bonjour | 你好" }, { who: "顾朝", text: "宝宝" }]);
  assert.deepStrictEqual(f("一整段", ["裴照川"], "X"), [{ who: "X", text: "一整段" }]);
});
test("真人秀题材能让他们想几个：showGenres 接上，想出来的排进题材那排", () => {
  assert.match(app, /const showGenres = async \(ids, brief\) =>/);
  assert.match(app, /onShowGenres: showGenres/);
  assert.match(story, /GENRES\.concat\(\(d\.aiGenres \|\| \[\]\)/);
});
test("真人秀花字底色模型定，字色按底色深浅换（深底白字、浅底深字）", () => {
  assert.match(app, /color 是这句花字的底色，#六位色号/);
  assert.match(story, /ink = lum > 160 \? "#2a1a20" : "#fff"/);
});

const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
const st = fs.readFileSync(__dirname + "/../js/camera-story.js", "utf8"), cam = fs.readFileSync(__dirname + "/../js/camera.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), eng = fs.readFileSync(__dirname + "/../js/engine.js", "utf8"), ts = fs.readFileSync(__dirname + "/../js/theme-studio.js", "utf8");
test("漫展：入口、页面、四步接上；接下来她挑、不定张数、每张配字（她 2026-12-04）", () => {
  assert.match(st, /function CameraCos\(props\)/); assert.match(st, /window\.CameraCos = CameraCos;/);
  assert.match(cam, /props\.onCosPlan && \["cos", "出 cos"/); assert.match(cam, /cos: "stage"/);
  for (const f of ["onCosPlan", "onCosShot", "onCosReshoot", "onCosWrap"]) { assert.ok(cam.includes(f + ": props." + f), f); assert.ok(st.includes("props." + f), f); }
  assert.match(app, /onCosPlan: cosPlan, onCosShot: cosShot, onCosReshoot: cosReshoot, onCosWrap: cosWrap/);
  assert.match(app, /nexts 是接下来可能发生的三件事/);
  for (const f of ["moment:", "say:", "thought:", "fan:"]) assert.ok(app.slice(app.indexOf("const cosShot"), app.indexOf("const cosReshoot")).includes(f), f);
  assert.match(st, /const pickNext = async txt =>/);
  for (const fn of ["cosPlan", "cosShot", "cosWrap"]) assert.ok(eng.includes('"' + fn + '": "相机·出cos'), fn);
  for (const wk of ["cospage", "cosbtn", "cosshot", "cosnext", "cositem"]) assert.ok(ts.includes('["' + wk + '", '), wk);
});
test("cos 那一张：发型发色发饰瞳色照角色，只锁脸（她 2026-12-04）", () => {
  assert.match(app, /closet: "", cosplay: true/);
  assert.match(eng, /const cosplay = !!\(opts && opts\.cosplay\);/);
  assert.match(eng, /if \(!cosplay && soloLook && RARE_LOOK\.test/);
  assert.match(eng, /【这一张是 cosplay·还原角色】/);
  assert.match(eng, /if \(accessories && !cosplay\)/);
  assert.match(app, /假发（发型和发色）、发饰、瞳色（美瞳）/);
});
test("场照评论每张换一个人写、摆出前几条（她 2026-12-04「每次开头都是救命」）", () => {
  assert.match(app, /const COS_FAN_VOICES = \[/);
  assert.match(app, /写的人是" \+ COS_FAN_VOICES\[Math\.floor\(Math\.random\(\) \* COS_FAN_VOICES\.length\)\]/);
  assert.match(app, /前几张底下已经有的评论：/);
});
test("cos 发型不被拉回：外貌、人设、身份锁都写明例外，最后再说一遍（她 2026-12-04）", () => {
  assert.match(eng, /这一张 cos 例外：发型、发色、发饰、瞳色和衣着照 cos 的角色/);
  assert.match(eng, /这一张 cos：发型、发色、发饰、瞳色照 cos 的角色，不算改了身份/);
  assert.match(eng, /【最后确认·cos 还原】/);
  assert.match(eng, /const cosing = opts && opts\.cosplay && \/\^cos \/\.test/);
});
test("出 cos 去哪拍：漫展、外景、都去；外景那几张是摄影手记（她 2026-12-04「明明出cos也可以拍外场大片」）", () => {
  assert.match(app, /const COS_WHERE = \{ con:/); assert.match(app, /const cosPlan = async \(ids, brief, where(?:, meGo)?\)/);
  assert.match(app, /note 是外景那几张跟拍摄影的拍摄手记/); assert.match(app, /cos 外景大片：/);
  assert.match(st, /props\.onCosPlan\(ids\.filter\(x => x !== "me"\), d\.brief, d\.where \|\| "con"(?:, ids\.indexOf\("me"\) >= 0)?\)/); assert.match(st, /"data-wk": "cosnote"/);
});
test("出 cos 默认他自己去，你选了才跟着；旧的那几趟照旧带着你（她 2026-12-04「好像每次都带上我」）", () => {
  assert.match(st, /const blank = \(\) => \(\{ ids: \[\], where: "con",/);
  assert.match(st, /ids, onToggle: tog, withMe: true, wk: "cosone"/);   // 「选的时候可以选我的头像吗」：头像就在挑人那一排
  assert.match(st, /meGo: ids\.indexOf\("me"\) >= 0/);
  assert.match(app, /camInFrame\(\(cs\.meGo !== false\) \? ids\.concat\(\["me"\]\) : ids, dn\.inFrame\)/);
  assert.match(app, /没去，在别处，他们拍到哪儿会给她发消息/);
});
test("发型那一句放最前面；穿戏服的照片都放开发型（群里 2026-12-05「发型还是用的参考图」「穿越到别的时代发型还是现代」）", () => {
  assert.match(eng, /parts\.unshift\("【先看这一句·cos】/); assert.match(eng, /每个人照这身画，发型发色以这里为准：/);
  assert.match(eng, /else if \(opts && opts\.hairFree\) parts\.unshift\("【先看这一句·发型】/);
  assert.match(app, /\.\.\.\(o\.costume && !o\.keepHair \? \{ hairFree: true \} : \{\}\), \.\.\.\(o\.popts \|\| \{\}\)/);
});
test("只锁衣服的（旅行整趟一身、寻物觅食打工）发型照旧跟参考照（她 2026-12-05「另外几个换发型换衣服的弄了吗」）", () => {
  assert.match(app, /\.\.\.\(o\.costume && !o\.keepHair \? \{ hairFree: true \} : \{\}\)/);
  assert.match(app, /costume: true, keepHair: true, popts: \{ closet: "", \.\.\.camShotOpts\(shotTx\) \}/);
  assert.match(app, /keepHair: !S\.hairFree/);
  for (const k of ["opera", "award", "shoot"]) assert.ok(app.includes("    " + k + ": { hairFree: true, zh: "), k);
});

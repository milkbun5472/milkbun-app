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
  // 「这个人在出 cos 吗」搬去了 cosWear 那一处（2026-12-07），各人外貌那一句只跟着问它
  assert.match(eng, /const cosWear = x => cosplay && \/\^cos \/\.test/);
  assert.match(eng, /const cosing = cosWear\(x\);/);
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

// 她 2026-12-07「怎么感觉 cos 了不锁脸啊」：合照里【参考图对应关系】是把每张脸钉在自己那张参考图上的
//   唯一一句，原来它也要求「发色发型、瞳色照参考图」——跟 cos 那几句（发型发色照角色）对着干，
//   两句都挂【最高优先级】，模型就连带脸的对应关系一起放掉。这一条看那一句在 cos 时有没有让开。
test("cos 不丢脸：参考图对应关系在出 cos 时只钉脸，不再要求发色发型照参考图（她 2026-12-07）", () => {
  const i = eng.indexOf("const cosWear = x =>"), j = eng.indexOf("const withRef = cast.map");
  assert.ok(i > 0 && j > i, "抠不出 cosWear 到参考图对应关系这一段");
  const line = eng.slice(j, eng.indexOf("cast.forEach((x, i) => {", j));
  assert.match(line, /cast\.some\(cosWear\)/, "对应关系那一句没问「这张里有没有人在出 cos」");
  assert.match(line, /出 cos 的人只有发型、发色、瞳色照 cos 的角色，脸照参考图/);
  assert.ok(!/还原各自的五官、脸型、发色发型、瞳色、肤色与年龄感；/.test(line) || /cast\.some\(cosWear\) \?/.test(line),
    "发色发型还是写死在对应关系里，cos 时让不开");
  // 最前面那一句改成正面说「脸照参考图」：不许再写「参考照只用来认脸」那种把整张参考图说轻的话
  const head = eng.slice(eng.indexOf('parts.unshift("【先看这一句·cos】'), eng.indexOf('else if (opts && opts.hairFree) parts.unshift("【先看这一句·发型】'));
  assert.ok(head.length > 40, "抠不出 cos 最前面那一句");
  assert.match(head, /五官、脸型、脸的轮廓、肤色和年龄感一律照参考图还原/);
  assert.ok(!/参考照只用来认脸/.test(head), "又写回「参考照只用来认脸」：排第一的那句把整张参考图说轻了，脸跟着不像");
});

// 她 2026-12-07「但是我不出 cos 为啥要跟着」：点上自己就一定排一身（她同一天前半句要的），
//   可只想跟着逛的时候没有出口。「这一趟」那张单子上点掉谁那一身 = TA 不出 cos，人还在。
test("不 cos，跟着逛：单子上点掉那一身，人还在这一趟里（她 2026-12-07）", () => {
  // 界面：每一行有一颗「不 cos，跟着逛」，按下去就是把那一行从单子里拿掉
  assert.match(st, /btn\("不 cos，跟着逛", \(\) => set\(\{ cos: cos\.filter\(\(_, j\) => j !== i\) \}\), "nocos"\)/);
  assert.match(st, /card\("cos", "这一趟", "都能改；谁只是跟着逛，点掉 TA 那一身"/);
  // 谁出 cos 只认这张单子，写在一处
  assert.match(app, /const cosNoCos = \(cs, name\) => !\(cs\.cos \|\| \[\]\)\.some\(x => String\(x\.who \|\| ""\)\.trim\(\) === String\(name \|\| ""\)\.trim\(\)\);/);
  // 写字那一处点名谁没出 cos；出图那一处不清他们的衣柜
  assert.match(app, /这一趟没出 cos，穿自己平常的衣服跟着逛。/);
  assert.match(app, /cast\.map\(x => x\.id === "me" \|\| cosNoCos\(cs, x\.name\) \? x : \(\{ \.\.\.x, closet: "", outfit: "", photoOutfit: "" \}\)\)/);
  // 提示词：出 cos 的那几位点名，没出 cos 的也点名（别把 cos 的发型套到他们头上）
  assert.match(eng, /const _cosNo = /);
  assert.match(eng, /没出 cos：发型、发色、瞳色照各自的参考图和外貌来，穿的是自己的衣服。/);
});

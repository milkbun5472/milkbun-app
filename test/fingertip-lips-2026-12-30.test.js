// 念的时候嘴跟着声音动（她 2026-12-30「能不能实现立绘对口型之类的」→「先在指尖做一版试试」）
const { test } = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const hands = R("js/maker-hands.js"), src = R("造物集作品/近在指尖.html");
test("响度：响的地方高、停的地方是 0，整段没声就全是 0", () => {
  const ft = R("js/fingertip.js"), a = ft.indexOf("const envelope ="), env = new Function(ft.slice(a, ft.indexOf("\n", a)) + "; return envelope;")(), r = 8000, d = new Float32Array(r);
  for (let i = 0; i < r / 2; i++) d[i] = Math.sin(i * .6) * .5; const e = env(d, r); assert.equal(e.length, 25); assert.ok(e[3] > .8 && e[3] <= 1); assert.equal(e[20], 0); assert.ok(env(new Float32Array(r), r).every(v => v === 0));
});
test("声音那头：拿的是正在放的那一段，不另合成；停了、出错都把嘴合上", () => {
  assert.match(R("js/engine.js"), /if \(hooks\.onPiece\) try \{ hooks\.onPiece\(blob\); \}/); assert.match(hands, /const ok = v => \{ if \(lips\) lips\.end\(\); ok0\(v\); \}, no = e => \{ if \(lips\) lips\.end\(\); no0\(e\); \}/);
  assert.match(R("js/gen-frame.js"), /onLevel==='function'\?o\.onLevel:null;return call\('speak',\[Object\.assign\(\{\},o,\{lips:!!f\}\)\],f\)/); assert.match(R("js/maker.js"), /!!o\.quiet, o\.lips && part\)/);
});
test("指尖：两处念都报响度，念的时候先退回平时的脸、底下不冒那条，删一身把嘴那两张也带走", () => {
  assert.equal((src.match(/onLevel:lipUp/g) || []).length, 2); assert.match(src, /o\.mix\*\(1-lip\.q\)/); assert.match(src, /text:shown\.s,quiet:true,onLevel:lipUp/); assert.match(src, /l\.mouth\?\[l\.mouth\.a,l\.mouth\.b\]/); assert.ok(R("js/fingertip-app.js").includes("fitMouth"), "没重新打包");
});
test("贴的那块比嘴宽，嘴角也盖住；以前画好的自己重裁，不用再画", () => {
  assert.match(src, /rx=clamp\(\(x1-x0\)\/2\*1\.8,fw\*\.35,fw\*\.42\)/); assert.match(src, /pow\(abs\(mv\.x\),3\.2\)/); assert.match(src, /if\(w&&w\.mouth\.v!==2\)await lipMend\(w\)/); assert.match(src, /Object\.assign\(\{\},l\.mouth,\{v:2\}\)/);
});
test("眨眼：用画过的「闭眼」那张，不另花调用；挂着表情不眨（她 2026-12-30「能不能做到眨眼」）", () => {
  assert.match(src, /faceSrc\(l,"闭眼"\)/); const a = src.indexOf("function blkTick("), tick = new Function("GL", "lip", "blk", "const look=()=>GL.l;const Math=Object.create(globalThis.Math,{random:{value:()=>.5}});" + src.slice(a, src.indexOf("\n", a)) + "; return blkTick;"), b = { ok: true, v: 0, t: -1, next: .05 }, GL = { face: "", mix: 0, m2: 0 }, T = tick(GL, { q: 0 }, b);
  let top = 0; for (let i = 0; i < 30; i++) { T(.016); top = Math.max(top, b.v); } assert.equal(top, 1); assert.equal(b.v, 0);
  Object.assign(GL, { face: "笑", mix: 1 }); b.next = 0; for (let i = 0; i < 20; i++) T(.016); assert.equal(b.v, 0);
  GL.l = { live: { f: ["笑"] } }; b.t = -1; b.next = 0; let m = 0; for (let i = 0; i < 8; i++) { T(.016); m = Math.max(m, b.v); } assert.equal(m, 1, "头没歪的那几张表情也眨");
});
test("电话、聊天背景、见面：同一张立绘上贴嘴和眼皮；放的是哪段声音就照哪段动（她 2026-12-30「接上电话那些的」）", () => {
  const c = R("js/components.js"), ft = R("js/fingertip.js"); assert.match(c, /window\.LookTalk\.buffer\(abuf, st\.ttsCtx\)/); assert.match(c, /window\.LiveFace, \{ id: primary\.id, kind: "call", py: 14 \}/); assert.equal((c.match(/window\.LookBg, \{[^}]*kind:/g) || []).length, 2); assert.match(ft, /if \(!g\.LookTalk\.users\) return;/); assert.match(R("js/engine.js"), /window\.LookTalk\.element\(aud, blob\)/);
  assert.match(src, /async function liveAll\(\)/); assert.match(R("js/maker.js"), /Object\.values\(l\.live \|\| \{\}\)\.some\(x => x\.img === k\)/);
});
test("没画嘴的那一身要说清楚是哪一身、摆在哪儿；说的话里露出来的神情认得出，不乱认", () => {
  const ft = R("js/fingertip.js"); assert.match(ft, /这会儿穿的「" \+ n \+ "」还没有/); assert.match(ft, /，会动嘴/); assert.ok(!/\(\?<[!=]/.test(ft), "老 iOS 不认后顾断言");
  const i = ft.indexOf("const cueOf ="), cue = new Function("S", "return " + ft.slice(i + 14, ft.indexOf("\n", i)).trim().replace(/;$/, ""))(v => String(v || ""));
  assert.deepEqual(["他笑着看你", "皱了皱眉", "愣了一下", "耳尖有点红", "别开脸", "嘴角往上翘"].map(cue), ["笑", "不高兴", "惊讶", "羞", "看别处", "笑"]); assert.deepEqual(["今天吃什么", "别笑了", "腰弯了", "不生气了", "擦擦嘴角"].map(cue), ["", "", "", "", ""]);
});

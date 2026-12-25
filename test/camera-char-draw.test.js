// 相机·让TA画：只画人（她 2026-12-24）
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs");
const R = f => fs.readFileSync(__dirname + "/../js/" + f, "utf8"), app = R("app.js"), cam = R("camera.js"), eng = R("engine.js");
const cut = (s, a, b) => { const i = s.indexOf(a); assert.ok(i >= 0, a); return s.slice(i, s.indexOf(b, i) + b.length); };
const build = new Function(cut(eng, "function buildCharArtPrompt(", "\n}\n") + "return buildCharArtPrompt;")();
const run = async (by, ids, scene, style) => {
  let got; const env = { imgApiReady: () => true, characters: [{ id: "a", name: "阿甲", persona: "美术生", appearance: "黑发", refPhoto: "RA" }, { id: "b", name: "阿乙", appearance: "金发" }],
    userName: () => "小林", camP: () => ({}), camMe: () => null, meSubject: () => ({ appearance: "短发", refPhoto: "RM" }), buildCharArtPrompt: build, generateSelfieImage: async (p, r, o) => { got = { p, r, o }; return { blob: "B" }; } };
  env.GROUP_SHOT_MAX = 10;
  const f = new Function(...Object.keys(env), cut(app, "const cameraDrawArt = async", "\n  };\n") + "return cameraDrawArt;")(...Object.values(env));
  assert.equal(await f(by, ids, scene, style), "B"); return got;
};
test("画里几个人都写进去，参考图按顺序对上，只画人", async () => {
  const g = await run("a", ["b", "me", "a"], "在喝茶", "彩铅");
  assert.deepEqual(g.r, ["RM", "RA"]);
  assert.match(g.p, /只画人/); assert.match(g.p, /画法：彩铅。在喝茶/);
  assert.match(g.p, /「阿乙」：金发\n/); assert.match(g.p, /「小林」：短发。第1张参考图/); assert.match(g.p, /「阿甲」（就是画画的人自己）：黑发。第2张参考图/); assert.match(g.p, /美术生/);
});
test("都没参考照也能画；画面、画法空着就让TA自己定；聊天里那条不受影响", async () => {
  const g = await run("a", ["b"], "", ""); assert.equal(g.r, null); assert.match(g.p, /画法他自己挑/);
  assert.doesNotMatch(build({ name: "阿甲" }, "一只猫"), /只画人/);
  await assert.rejects(run("x", ["b"]), /先挑谁来画/); await assert.rejects(run("a", []), /先挑画里是谁/);
});
test("相机接上：入口、动笔的人记进胶卷，给TA看、发进聊天都知道是谁画的", () => {
  assert.match(app, /onDrawArt: cameraDrawArt/); assert.match(cam, /\["art", "让TA画"/);
  assert.match(cam, /await props\.onDrawArt\(art\.by, ids, genScene, art\.style\)/);
  assert.match(cam, /props\.onShare\(pid, shot\.blob, "", shot\.art \|\| null\)/); assert.match(app, /你亲手画的一张画/);
});

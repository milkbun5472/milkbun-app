// 相册照片：描述里有人，就不许画成空场（她 2026-12-23「为啥没有人！」：描述是英文的）
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const R = f => fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8"), app = R("app.js"), eng = R("engine.js");
const a = app.indexOf("const drawKeptPhoto = async");
const draw = app.slice(a, app.indexOf("finally { setGen(g => ({ ...g, phoneShot: null })); }", a) + 60);
const fnOf = n => { const i = eng.indexOf("function " + n + "("); return eng.slice(i, eng.indexOf("\n}\n", i) + 3); };
const consts = eng.slice(eng.indexOf("const SCENE_ONLY_WORDS"), eng.indexOf("function noFaceKindFor("));
const run = async (photo, brief, char, override) => {
  let got = null;
  const env = { imgApiReady: () => true, loadImgApi: () => ({}), toast: () => {}, gen: {}, setGen: () => {}, window: {}, loadJSON: () => ({}), saveJSON: () => {}, userName: () => "Lisa", profile: {}, bgActiveRef: {}, statesRef: { current: {} },
    scenePhotoBrief: async () => brief, buildScenePrompt: (c, s, o) => o.body ? "PART" : "EMPTY", buildPhotoPrompt: (c, s, st, o) => "HIM-" + o.kind, buildMinimalPhotoPrompt: () => "", closetTextFor: () => "",
    albumHerShot: (c, s, g, f) => f ? { prompt: "HER-" + f, refs: ["h"] } : null, generateSelfieImage: async (p, r) => { got = { p: p.split("【")[0], r }; return { url: "u" }; } };
  const f = new Function(...Object.keys(env), consts + fnOf("noFaceKindFor") + fnOf("photoBriefSplit") + draw + ";return drawKeptPhoto;")(...Object.values(env));
  await f(char || { id: "c", name: "Riley", refPhoto: "r" }, photo, "k", override); return got;
};
const EN = { id: "p", caption: "game night", desc: "A candid shot from the stands of a blonde guy in a navy #14 jersey, skating toward the bench with helmet tucked under his arm." };
test("英文描述、拍的是他：画他，带参考照，不画成自拍；标错成没有人也一样", async () => {
  for (const [who, b] of [["他", "WHO=me | A blonde player"], ["没有人", "WHO=me | A"], ["", "WHO=me | A"], ["他", ""]]) assert.deepEqual(await run({ ...EN, who }, b), { p: "HIM-other", r: ["r"] }, who + b);
  assert.deepEqual(await run({ ...EN, who: "他" }, "WHO=me | A", { id: "c", name: "R" }), { p: "HIM-other", r: null });
});
test("她、合照、局部、真的没人，各走各的", async () => {
  assert.equal((await run({ ...EN, who: "她" }, "WHO=other | A")).p, "HER-her");
  assert.equal((await run({ ...EN, who: "" }, "WHO=both | A")).p, "HER-both");
  assert.equal((await run({ desc: "搭在胸口的手", who: "他" }, "WHO=part | hand")).p, "PART");
  assert.equal((await run({ desc: "搭在胸口的手指", who: "他" }, "")).p, "PART");
  assert.equal((await run({ desc: "an empty rink", who: "没有人" }, "WHO=none | rink")).p, "EMPTY");
  assert.equal((await run({ desc: "窗外的手扶梯", who: "没有人" }, "WHO=none | x")).p, "EMPTY");
  assert.equal((await run({ desc: "对镜自拍，笑着", who: "他" }, "WHO=me | x")).p, "HIM-selfie");
});
test("改过描述就不信旧的 who；标签不会混进画面描述", async () => {
  assert.equal((await run({ ...EN, who: "没有人" }, "WHO=me | x", null, "him on the ice")).p, "HIM-other");
  const S = new Function(fnOf("photoBriefSplit") + "return photoBriefSplit;")();
  assert.deepEqual(S("WHO=other | A girl"), { who: "her", text: "A girl" }); assert.deepEqual(S("A rink at night"), { who: "", text: "A rink at night" });
});

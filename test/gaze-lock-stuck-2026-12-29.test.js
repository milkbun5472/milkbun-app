// 锁住的那一块被删空之后解不开（她 2026-12-29 报：「她之前不想要锁了现在解锁不了」）。
//   信纸上「已锁住 · 点开锁」原来整行挂在「这块有字」上，块一空按钮就没了；
//   而锁着的块他往后再想、整份重写都不碰——锁解不开，他也写不回来，这一块永远是「他还没往这想过」。
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const SRC = fs.readFileSync(path.join(__dirname, "..", "js", "gaze.js"), "utf8");
function boot() {
  const store = {};
  const win = { localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } } };
  const ctx = { window: win, localStorage: win.localStorage, document: { createElement: () => ({}) },
    React: { useState: v => [v, () => {}], createElement: () => null }, h: () => null, F_BODY: "", F_DISPLAY: "", console };
  ctx.globalThis = ctx; ctx.self = ctx; vm.createContext(ctx); vm.runInContext(SRC, ctx);
  return { G: win.Gaze, box: () => JSON.parse(store.x_gaze || "{}").c1 || {} };
}
const K = "me.person";

test("块被删空的时候，锁跟着一起走", () => {
  const { G, box } = boot();
  G.apply("c1", "me", "person", "他写的那一版");
  G.setLock("c1", K, true);
  assert.equal((box().locks || {})[K], 1, "没锁上，前提就不成立");
  G.delVersion("c1", K, 0, "", true);        // 一版旧的都没有 → 这一块整个空掉
  assert.ok(!box().blocks[K], "块没删掉");
  assert.ok(!(box().locks || {})[K], "块空了锁还留着——这就是解不开的那个死结");
});

test("锁跟着走了，他才写得回来", () => {
  const { G, box } = boot();
  G.apply("c1", "me", "person", "头一版");
  G.setLock("c1", K, true);
  G.delVersion("c1", K, 0, "", true);
  assert.ok(G.apply("c1", "me", "person", "后来又想到的"), "锁没清干净，他永远写不进来");
  assert.equal(box().blocks[K].text, "后来又想到的");
});

test("还有字的块锁上，照旧谁都不许改", () => {
  const { G, box } = boot();
  G.apply("c1", "me", "person", "她很喜欢这一版");
  G.setLock("c1", K, true);
  assert.equal(G.apply("c1", "me", "person", "他后来改的"), false, "锁没拦住");
  assert.equal(box().blocks[K].text, "她很喜欢这一版");
});

test("信纸：锁着就一定画那颗按钮，哪怕这块空了（给已经卡住的存档解套）", () => {
  const i = SRC.indexOf('"data-wk": "gazelock"');
  assert.ok(i > 0);
  const seg = SRC.slice(Math.max(0, i - 400), i);
  assert.ok(seg.includes("(locked || box.blocks[openK])"), "那一行还只挂在「这块有字」上");
  assert.ok(!/\n\s*box\.blocks\[openK\] && h\("div", \{ className: "flex items-center"/.test(seg), "旧的那个条件还在");
});

test("删块只有一个口子", () => {
  assert.equal(SRC.split("delete box.blocks[k];").length - 1, 1, "还有地方绕开 dropBlock 直接删块");
  assert.ok(SRC.includes("const dropBlock = (box, k)"), "公共那一层没了");
  assert.equal(SRC.split("dropBlock(box, k);").length - 1, 2, "调用点不是两处，数对不上");
});

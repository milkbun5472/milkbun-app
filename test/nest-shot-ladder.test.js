// 小窝预览图：大图和缩略图压不进上限就一档一档往下压，不再一档没压进就整张不收（她 2026-12-08）
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../js/nest.js"), "utf8");

const a = src.indexOf("const dataBytes = u =>");
const b = src.indexOf("const pickShots = async");
assert.ok(a > 0 && b > a, "找得到压图那一段");
const block = src.slice(a, b);

// 桩照 resizeImageFile 真正交回来的东西写：一串 data: URL，边越短、画质越低越小
const build = sizeOf => new Function("resizeImageFile", block + "\nreturn { dataBytes, shrinkUnder, SHOT_FULL, SHOT_THUMB };")(
  async (f, dim, q) => "data:image/jpeg;base64," + "A".repeat(Math.round(sizeOf(f, dim, q) * 4 / 3)));

test("字多的长截图：第一档压不进，往下几档压进了就收", async () => {
  const calls = [];
  const { shrinkUnder, SHOT_THUMB, dataBytes } = build((f, dim, q) => { calls.push(dim); return dim * dim * q * 0.2; });
  const u = await shrinkUnder({}, SHOT_THUMB);
  assert.ok(u, "收下了");
  assert.ok(dataBytes(u) <= SHOT_THUMB.cap);
  assert.ok(calls.length > 1, "第一档没压进，往下走了");
  assert.strictEqual(calls[0], SHOT_THUMB.tiers[0][0]);
});

test("第一档就压进了不再往下压，画质不白丢", async () => {
  const calls = [];
  const { shrinkUnder, SHOT_FULL } = build((f, dim) => { calls.push(dim); return 1000; });
  await shrinkUnder({}, SHOT_FULL);
  assert.deepStrictEqual(calls, [SHOT_FULL.tiers[0][0]]);
});

test("压到最后一档还压不进才不收", async () => {
  const { shrinkUnder, SHOT_FULL } = build(() => 10 * 1024 * 1024);
  assert.strictEqual(await shrinkUnder({}, SHOT_FULL), "");
});

test("一档比一档小：边和画质都只往下走", () => {
  const { SHOT_FULL, SHOT_THUMB } = build(() => 1);
  for (const s of [SHOT_FULL, SHOT_THUMB]) {
    assert.ok(s.tiers.length >= 4);
    for (let i = 1; i < s.tiers.length; i++) {
      assert.ok(s.tiers[i][0] < s.tiers[i - 1][0]);
      assert.ok(s.tiers[i][1] <= s.tiers[i - 1][1]);
    }
  }
});

test("挑图那里两张都走这一处，不再各自写一档", () => {
  const p = src.slice(b, src.indexOf("const pasteKind =", b));
  assert.ok(p.includes("shrinkUnder(f, SHOT_FULL)"));
  assert.ok(p.includes("shrinkUnder(f, SHOT_THUMB)"));
  assert.ok(!/resizeImageFile\(/.test(p));
});

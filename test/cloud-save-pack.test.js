// 存档压缩（她 2026-12-12：云端超 50 MB 存不进去）：超过门槛才压、服务器读的键留明文、拉回来原样解开
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../js/cloud.js"), "utf8");
const a = src.indexOf("const SAVE_PACK_OVER_MB"), b = src.indexOf("window.__savePack");
const block = src.slice(a, src.lastIndexOf("\n", b));
const lib = new Function(block + "\nreturn { packSave, unpackSave, SAVE_PACK_OVER_MB, savePlainKey };")();

test("没超门槛的存档原样不动", async () => {
  const d = { x_characters: "[]", x_stamps: "{}" };
  assert.strictEqual(await lib.packSave(d), d);
  assert.strictEqual(await lib.unpackSave(d), d);
});

test("超了就压，服务器读的键留明文，解回来一字不差", async () => {
  const big = "邮票".repeat(1024 * 1024 * 11);   // 约 66 MB
  const d = { x_characters: '[{"id":"c1"}]', x_chatSettings: "{}", x_memLib: "[]", "x_chat:c1": '[{"role":"user"}]',
    x_stamps: big, "x_gchat:g1": '[{"role":"user"}]' };
  const p = await lib.packSave(d);
  assert.ok(p.__qqz && p.__qqz.b64);
  for (const k of ["x_characters", "x_chatSettings", "x_memLib", "x_chat:c1"]) assert.strictEqual(p[k], d[k]);
  assert.ok(!("x_stamps" in p) && !("x_gchat:g1" in p));
  assert.ok(new Blob([JSON.stringify(p)]).size < 50 * 1048576);
  assert.deepStrictEqual(await lib.unpackSave(p), d);
});

test("整类归零闸量的是压之前那一份", () => {
  assert.match(src, /noteShape\(saveShape\(rawSave\)\)/);
  assert.match(src, /saveShape\(saveData\)[\s\S]{0,300}packSave\(saveData\)/);
  assert.match(src, /data\.data = await unpackSave\(data\.data\)/);
});

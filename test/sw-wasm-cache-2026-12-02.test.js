const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const sw = fs.readFileSync("sw.js", "utf8");
const traveler = fs.readFileSync("apps/fairy-garden/traveler.mjs", "utf8");

// 她 2026-12-02：「每次点开陪伴 app 都要重新下一次小人，很慢很卡」。
// 小人那一身里只有 draco 的解码器不带 ?v=（setDecoderPath 给的是目录），
// 于是它既不是版本化资源、扩展名也不在静态白名单里，188KB 每次真走网络，
// 而所有模型都要等它解码才出得来。
test("离线壳缓存认得 wasm，解码器不再每次重下", () => {
  const stat = sw.match(/function isStaticSameOrigin\(url\) \{[\s\S]*?\n\}/);
  assert.ok(stat, "没找到 isStaticSameOrigin");
  assert.match(stat[0], /wasm/, "静态白名单必须认 .wasm，否则不带 ?v= 的解码器永远走网络");

  const ext = sw.match(/const ASSET_EXT = [^;]+;/);
  assert.ok(ext, "没找到 ASSET_EXT");
  assert.match(ext[0], /wasm/,
    "兜底页自查也要认 .wasm：托管方把漏发的文件当首页发回来时，不认它就会把 HTML 当解码器存住");
});

test("解码器那一路确实不带版本指纹（这条坏了就说明上面那道没用了）", () => {
  assert.match(traveler, /setDecoderPath\(new URL\('\.\/vendor\/draco\/'/,
    "draco 解码器仍按目录加载；哪天改成带 ?v= 的写法，上面那道白名单就不是唯一的闸了");
});

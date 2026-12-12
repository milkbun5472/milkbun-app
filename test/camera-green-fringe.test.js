// 抠图的绿边（她 2026-12-12「这种绿色太多咋办」）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const s = fs.readFileSync(path.join(__dirname, "..", "js/camera.js"), "utf8");
const i = s.indexOf("function cleanGreen("); let d0 = 0, j = s.indexOf("{", i);
for (; j < s.length; j++) { if (s[j] === "{") d0++; else if (s[j] === "}" && --d0 === 0) break; }
const cleanGreen = new Function(s.slice(i, j + 1) + "; return cleanGreen;")();
test("发丝缝里的绿底抠掉，边上偏绿的压回去，里面的绿衣服不动", () => {
  const W = 40, H = 40, d = new Uint8ClampedArray(W * H * 4), gone = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const o = (y * W + x) * 4; d[o + 3] = 255;
    if (x < 5) { d[o] = 0; d[o + 1] = 250; d[o + 2] = 0; gone[y * W + x] = 1; }       // 外面的绿底（第一遍已抠）
    else if (x < 8) { d[o] = 60; d[o + 1] = 140; d[o + 2] = 50; }                         // 带绿的发丝边
    else if (x === 20 && y === 20) { d[o] = 10; d[o + 1] = 240; d[o + 2] = 10; }         // 发丝缝里夹着的一点绿底
    else if (x > 30) { d[o] = 30; d[o + 1] = 120; d[o + 2] = 40; }                        // 离边很远的绿衣服
    else { d[o] = 50; d[o + 1] = 40; d[o + 2] = 30; } }
  cleanGreen(d, W, H, gone, [0, 250, 0]);
  const at = (x, y) => Array.from(d.slice((y * W + x) * 4, (y * W + x) * 4 + 4));
  assert.ok(at(6, 10)[1] <= Math.max(at(6, 10)[0], at(6, 10)[2]), "边上的绿压回去了");
  assert.ok(at(6, 10)[3] < 255, "边上偏绿的变半透明");
  assert.equal(at(20, 20)[3], 0, "缝里的绿底抠掉");
  assert.deepStrictEqual(at(35, 10), [30, 120, 40, 255], "绿衣服不动");
});
test("现生抠图和「去绿边」按钮都走这一份", () => {
  assert.match(s, /cleanGreen\(d, W, H, bg, \[kr, kg, kb\]\)/);
  assert.match(s, /cleanGreen\(d, W, H, gone, \[0, 255, 0\]\)/);
  assert.match(s, /btn\(cutBusy === "regreen" \? "在洗…" : "去绿边"/);
});

// 她 2026-12-29：语音转文字那一块补挂点
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const comp = fs.readFileSync(path.resolve(__dirname, "..", "js/components.js"), "utf8");
const ts = fs.readFileSync(path.resolve(__dirname, "..", "js/theme-studio.js"), "utf8");
test("转文字每块一个挂点、在通用表里，默认样式零权重", () => {
  for (const k of ["voicetext", "voiceline", "voicelabel", "voicesay", "voiceerr"]) {
    assert.ok(comp.includes('"data-wk": "' + k + '"'), k);
    assert.ok(comp.includes(':where([data-wk="' + k + '"])'), k + " 默认样式");
    const i = ts.indexOf("const WK_COMMON"), j = ts.indexOf("const WK_SCOPED");
    assert.ok(ts.slice(i, j).includes('["' + k + '", '), k + " 要在通用表里");
  }
});

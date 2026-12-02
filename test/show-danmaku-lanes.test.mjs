import fs from "fs"; import assert from "assert";
const s = fs.readFileSync(new URL("../js/camera-story.js", import.meta.url), "utf8");
const i = s.indexOf('"data-wk": "showdanmaku"'); const seg = s.slice(i, i + 1500);
assert.match(seg, /\[0, 1, 2\]\.map\(L =>/, "弹幕按三条道整条飘");
assert.equal((seg.match(/animation:/g) || []).length, 1, "一条道只有一个动画，句子之间不会追尾");
console.log("ok show-danmaku-lanes");

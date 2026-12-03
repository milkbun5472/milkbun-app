import fs from "fs"; import assert from "assert";
const s = fs.readFileSync(new URL("../js/camera-story.js", import.meta.url), "utf8");
assert.match(s, /@keyframes showDmFly \{ from \{ left: 100%; \} to \{ left: -110%; \} \}/, "每句走同一段路，不按自身宽度变速");
const i = s.indexOf('"data-wk": "showdanmaku"'); const seg = s.slice(i, i + 2200);
assert.match(seg, /const L = j % 4/, "四条道");
assert.match(seg, /D = \[[^\]]+\]\[L\]/, "时长只跟道走，同道同速，不追尾");
console.log("ok show-danmaku-lanes");

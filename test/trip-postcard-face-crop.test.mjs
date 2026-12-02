import fs from "fs"; import assert from "assert";
const s = fs.readFileSync(new URL("../js/camera-trip.js", import.meta.url), "utf8");
const i = s.indexOf('"data-wk": "tripfront"'); const seg = s.slice(i, i + 1800);
assert.match(seg, /objectPosition: "50% 20%"/, "明信片正面裁图往上靠，别把脸切掉");
console.log("ok trip-postcard-face-crop");

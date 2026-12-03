import fs from "fs"; import assert from "assert";
const s = fs.readFileSync(new URL("../js/camera-trip.js", import.meta.url), "utf8");
assert.match(s, /"data-part": "viewfull"/, "明信片有「看原图」");
assert.match(s, /h\(ImageViewer, \{ items: \[\{ src: url \}\]/, "看原图走公共 ImageViewer");
console.log("ok trip-postcard-viewfull");

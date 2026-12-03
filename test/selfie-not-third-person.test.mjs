import fs from "fs"; import assert from "assert";
const e = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
const cap = e.slice(e.indexOf("function photoCapLine"), e.indexOf("const SCENE_ONLY_WORDS"));
assert.match(cap, /kind 填 self 时，这张是你自己拍的/, "写画面：自拍有一只手拿手机");
const i = e.indexOf("【TA 自己拍自己的一张】画面里只有 TA 一个人，没有别人在替 TA 拍——"), self = e.slice(i, i + 1200);
assert.match(self, /看不见手机也是 TA 自己拍的/, "出图：一臂之内，不画成对面的摄影师构图");
assert.match(e, /开着定时拍的，人退开一点/);
console.log("ok selfie-not-third-person");

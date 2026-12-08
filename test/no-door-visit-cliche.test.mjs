import fs from "fs"; import assert from "assert";
const e = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
const i = e.indexOf("const INTIMATE_CHAT_ANTI_CLICHE"), seg = e.slice(i, e.indexOf("`;", i));
assert.match(seg, /【隔着手机说要上门】/); assert.match(seg, /你此刻真要起身过去吗/);
console.log("ok no-door-visit-cliche");

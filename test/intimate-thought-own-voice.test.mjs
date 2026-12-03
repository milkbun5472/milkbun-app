import fs from "fs"; import assert from "assert";
const e = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8");
const i = e.indexOf("const INTIMATE_CHAT_ANTI_CLICHE"), seg = e.slice(i, e.indexOf("`;", i));
assert.match(seg, /【心声也一样】/); assert.match(seg, /把这句心声放进他平时那几条里，像不像同一个人想的/);
console.log("ok intimate-thought-own-voice");

import fs from "fs"; import assert from "assert";
const c = fs.readFileSync(new URL("../js/components.js", import.meta.url), "utf8");
const i = c.indexOf("function MomentMusic("), seg = c.slice(i, c.indexOf("\n}\n", i));
assert.match(seg, /maxWidth: 240/, "不铺满整行"); assert.match(seg, /width: 26, height: 26/, "封面收小");
assert(!/"w-full flex items-center active:opacity-70 mt-2"/.test(seg));
assert(!/"▶/.test(seg), "不用 ▶ 字符");
console.log("ok moment-music-compact");

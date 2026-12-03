import fs from "fs"; import assert from "assert";
const a = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const i = a.indexOf("const stampWrite = async"), seg = a.slice(i, a.indexOf("const STAMP_FREE_FIT", i));
assert.match(seg, /写好了/, "写完要说一声");
assert.match(seg, /StampsCoreSafe\(\)\.cards/, "成没成以存下来的为准");
console.log("ok stamp-write-done-toast");

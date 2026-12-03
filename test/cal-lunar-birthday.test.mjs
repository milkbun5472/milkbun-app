import fs from "fs"; import assert from "assert";
const s = fs.readFileSync(new URL("../js/components.js", import.meta.url), "utf8");
assert.match(s, /birthdaySolarDate\(bdRaw, a\[0\]\)/, "日历生日要走 birthdaySolarDate，农历才落得上");
console.log("ok cal-lunar-birthday");

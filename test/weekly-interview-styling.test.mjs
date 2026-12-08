import fs from "fs"; import assert from "assert";
const a = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const i = a.indexOf("  const weeklyShoot = async"), seg = a.slice(i, a.indexOf("  const ficImage = async", i));
assert.match(seg, /造型师为这一期专访给他配的一身大片造型/, "专访照穿造型师配的");
assert.match(seg, /_iv \? Object\.assign\(\{\}, st, \{ wearing: "" \}\) : st/, "专访照不套此刻穿着");
assert.match(seg, /closet: _iv \? "" : closetTextFor\(lead\.id\)/, "专访照不从衣柜挑");
console.log("ok weekly-interview-styling");

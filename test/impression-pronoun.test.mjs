import fs from "fs"; import assert from "assert";
const s = fs.readFileSync(new URL("../js/impression.js", import.meta.url), "utf8");
assert.match(s, /characterText\(c, "他自己"\)/, "背面「他自己」跟档案性别");
assert.match(s, /characterText\(c, "发给他看"\)/);
console.log("ok impression-pronoun");

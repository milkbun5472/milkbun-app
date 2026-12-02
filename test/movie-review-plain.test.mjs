import fs from "fs"; import assert from "assert";
const a = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
assert.match(a, /review 是一条长影评（title 标题、text 正文），是一个看完这部片的普通观众/, "长影评照普通观众的口吻写");
console.log("ok movie-review-plain");

import fs from "fs"; import assert from "assert";
const u = fs.readFileSync(new URL("../js/screens-ui.js", import.meta.url), "utf8");
const i = u.indexOf('"data-wk": "fomorebottom"'); assert(i > 0, "楼底下有一颗更多回复");
assert(i > u.indexOf("list.map((cm, i) => floorRow(p, cm, i))"), "在最后一楼后面");
assert.match(u.slice(i, i + 600), /onClick: \(\) => onMoreComments\(p\)/, "跟顶上同一个动作");
console.log("ok forum-more-bottom");

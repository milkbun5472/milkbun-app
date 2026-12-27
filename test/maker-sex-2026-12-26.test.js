// 造物集里别把人写错性别（她 2026-12-26「角色和user性别是不是没写清楚」「User应该默认女」）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), A = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8");
test("好几个人一起写：每个人那份最前面写着性别", () => { const i = A.indexOf("const castSheet = "); assert.match(A.slice(i, i + 4200), /selfLine\(c\)[\s\S]*sexLine \? sexLine/); });
test("你自己：人设没写明就是女生", () => { const i = A.indexOf("const makerWrite = "); assert.match(A.slice(i, i + 5000), /没写明性别就是女生/); });
test("画图那份名单带性别", () => { assert.match(A, /const look = who\.map\(x => "「" \+ x\.name \+ "」" \+ \(window\.CharacterPronoun[\s\S]{0,120}genderNote\(x\)/); });

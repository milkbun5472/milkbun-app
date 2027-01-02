// 留言板 2027-01-02：时间暂停还会主动发消息；线下卡住的照片只能连字一起重来
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
test("钟停着不主动开口（她设的提醒照常）", () => {
  assert.match(R("js/app.js"), /if \(_sg && !_sg\.real && Number\(_sg\.speed\) === 0\) return false;/);
});
test("卡在拍照中超过 6 分钟的照片卡也有只重拍这张", () => {
  assert.match(R("js/components.js"), /onReroll && \(!m\.pending \|\| Date\.now\(\) - \(Number\(m\.pendingSince \|\| m\.ts\) \|\| 0\) > 360000\)\) \? h\("button", \{ "data-wk": "offshotreshoot"/);
});

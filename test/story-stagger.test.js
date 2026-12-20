const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("限时动态掷中先排队，一轮最多一条、两条隔 15 分钟", () => {
  const a = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
  assert.ok(a.includes("const STORY_GAP = 15 * 60000") && a.includes('loadJSON("x_storyQueue", [])') && a.includes('saveJSON("x_storyLastAt", Date.now())'));
  assert.ok(a.includes("if (storyQ.indexOf(c.id) < 0) { storyQ.push(c.id); qDirty = true; }"));
  const seg = a.slice(a.indexOf("一轮最多发一条，任意两条之间隔 15 分钟"), a.indexOf('saveJSON("x_storyQueue"'));
  assert.ok(/storyMake\(c, ""\); saveJSON\("x_storyLastAt", Date\.now\(\)\);\s*break;/.test(seg));
});

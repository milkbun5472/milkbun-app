const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs");
const s = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
const line = s.split("\n").find(l => l.includes("const hairAsk = !cosplay &&"));
const re = new RegExp(line.match(/&& \/(.+)\/\.test\(/)[1].replace(/\\\\n/g, "\\n"));
test("描述里写了要换发型发色才松开头发；光提到头发不算", () => {
  ["把头发染成银白色", "换个发型，剪短发", "发色换成粉色", "扎个高马尾", "半扎发型", "一头粉发", "银白色的头发", "双马尾", "红毛"].forEach(x => assert.ok(re.test(x), x));
  ["风吹起他的长发", "他摸了摸头发", "在海边散步", "头发被风吹乱", "他发现了"].forEach(x => assert.ok(!re.test(x), x));
  assert.ok(/else if \(hairAsk\) parts\.unshift\(/.test(s) && /else if \(hairAsk\) parts\.push\(/.test(s));
});

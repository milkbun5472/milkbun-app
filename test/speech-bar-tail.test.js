const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "js/engine.js"), "utf8");
const grab = n => { const i = src.indexOf("function " + n + "("); if (i < 0) return ""; let d = 0; const j = src.indexOf("{", i); for (let k = j; k < src.length; k++) { if (src[k] === "{") d++; if (src[k] === "}") { d--; if (!d) return src.slice(i, k + 1); } } return ""; };
const f = new Function(["splitBilingual", "splitBilingualRaw", "bracketBilingual", "splitBilingualMany", "sayDropZh", "sayBySentence"].map(grab).join("\n") + "; return sayBySentence;")();
test("引号里「外语 | 中译」：竖线前几句外语就数几句译文不念，剩下的中文照念", () => {
  assert.ok(src.includes("/[|｜│︱┃]/.test(x.inner) ? sayBySentence(x.inner) : sayDropZh(x.inner)"));
  assert.strictEqual(f("you started this right by the stove | 你自己在灶台边先挑起的头，宝宝……锅里的面焖两分钟正好入味。"), "you started this right by the stove 锅里的面焖两分钟正好入味。");
  assert.strictEqual(f("Hello. How are you? | 你好。你好吗？"), "Hello. How are you?");
  assert.strictEqual(f("Sit down. | 坐下。我去拿碗。"), "Sit down. 我去拿碗。");
  assert.strictEqual(f("You okay? | 你还好吗？ I mean it. | 我是认真的。"), "You okay? I mean it.");
});

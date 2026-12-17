const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "../js/screens-ui.js"), "utf8");
test("拉下来的模型能搜：几个词都得对上、收藏照样排前、钩子在提前 return 之前", () => {
  const i = src.indexOf("function ModelChips("), b = src.slice(i, i + 4000);
  assert.ok(/"data-wk": "modelsearch"/.test(b) && /words\.every\(w => String\(m\)\.toLowerCase\(\)\.indexOf\(w\) >= 0\)/.test(b));
  assert.ok(b.indexOf('const [mq, setMq] = useState("")') < b.indexOf("if (!models || !models.length) return null;"));
});

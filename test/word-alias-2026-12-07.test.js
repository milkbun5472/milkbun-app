// 她 2026-12-07 截图：一轮回的是
//   {"messages":["0分？","你这阅卷标准比审计底稿还黑啊",…],"thought":"…","mood":{"label":"好笑"}}
// 六句话、心声、心情全都写对了，只因为装话的那一格不叫 word，整轮被判成「这一轮没回上来」——
// 而那一枪照样计费。这一条守住：word 空着的时候认几个常见别名，认到就搬过去。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");

// 两头都钉代码：函数名和常量名，不钉注释、不钉中文文案
const h0 = app.indexOf("const _hasWord = p =>");
const a0 = app.indexOf("const _alias = [", h0);
const a1 = app.indexOf("if (_alias) { parsed.word = parsed[_alias]; delete parsed[_alias]; }", a0);
assert.ok(h0 > 0 && a0 > h0 && a1 > a0, "抠不出别名那一段");
const hasWordLine = app.slice(h0, app.indexOf("\n", h0));
const aliasBody = app.slice(a0, app.indexOf("\n", a1));
const run = new Function("parsed", hasWordLine + "\nif (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && !_hasWord(parsed)) {\n" + aliasBody + "\n}\nreturn parsed;");

test("换了个名字交话：搬进 word，别的格一个不动（她 2026-12-07）", () => {
  const p = run({ messages: ["0分？", "行，挂科就挂科"], thought: "纯属逗我玩呢", mood: { label: "好笑" } });
  assert.deepEqual(p.word, ["0分？", "行，挂科就挂科"]);
  assert.equal(p.messages, undefined, "别名那一格要搬走，不然协议字段会被当成话发出来");
  assert.equal(p.thought, "纯属逗我玩呢", "模型填对的格不许动");
  assert.deepEqual(p.mood, { label: "好笑" });
});

test("认得出的几个常见别名；一句话的写法也认", () => {
  ["messages", "msgs", "lines", "say", "reply", "words", "dialogue"].forEach(k => {
    const p = run({ [k]: ["一句"] });
    assert.deepEqual(p.word, ["一句"], k + " 没认出来");
  });
  assert.deepEqual(run({ reply: "就一句" }).word, "就一句");
});

test("word 已经有话时一个字都不碰（别名不许盖掉真货）", () => {
  const p = run({ word: ["真的那句"], messages: ["别名里的"] });
  assert.deepEqual(p.word, ["真的那句"]);
  assert.deepEqual(p.messages, ["别名里的"]);
});

test("空的别名不算数，免得把空数组当成「有话」把兜底闸顶掉", () => {
  const p = run({ messages: [], msgs: ["  "], emote: "害羞" });
  assert.equal(p.word, undefined);
});

test("「这一轮有没有话」只写一处：下面从 JSON 外头捞正文那道闸也问它", () => {
  assert.ok(app.indexOf('if (parsed && typeof parsed === "object" && !_hasWord(parsed)) {') > 0,
    "那道闸还在自己抄一份 word 判空");
});

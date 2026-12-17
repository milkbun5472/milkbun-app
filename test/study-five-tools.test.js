// 她 2026-12-17「都做吧」：一起学五样——念闪卡、导入卡组、复习通知、拍题问、点词就查
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const st = fs.readFileSync(path.join(__dirname, "..", "js", "study.js"), "utf8");
const core = fs.readFileSync(path.join(__dirname, "..", "js", "study-core.js"), "utf8");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
const ts = fs.readFileSync(path.join(__dirname, "..", "js", "theme-studio.js"), "utf8");
const fn = (src, name) => { const i = src.indexOf("function " + name + "("); assert.ok(i > 0, name); return src.slice(i, src.indexOf("\n  }\n", i) + 4); };

test("导入卡组：Tab/竖线/斜杠/冒号/逗号都认，空行注释和重复正面丢掉", () => {
  const ctx = { Set, String }; vm.createContext(ctx);
  vm.runInContext(fn(st, "parseDeckText") + "\nthis.p = parseDeckText;", ctx);
  const r = ctx.p("# deck\napple\t苹果\nbanana | 香蕉\ncat / 猫\n犬：狗\nego, 我\n\napple\t重复\n只有一边");
  assert.deepEqual(JSON.parse(JSON.stringify(r)), [{ front: "apple", back: "苹果" }, { front: "banana", back: "香蕉" }, { front: "cat", back: "猫" }, { front: "犬", back: "狗" }, { front: "ego", back: "我" }]);
});

test("拍题问：照片走 imageDataUrls，进错题本是一道没答对的题", () => {
  assert.match(st, /imageDataUrls: \[dataUrl\]/);
  assert.match(fn(st, "bookPhotoQuestion"), /result: "wrong"/);
  assert.match(st, /"data-wk": "studyphotoask"/);
});

test("点词就查：选区一变先记下，查完能收成闪卡", () => {
  assert.match(st, /addEventListener\("selectionchange", onSel\)/);
  assert.match(fn(st, "lookupToCard"), /pointId: "lookup"/);
  assert.match(st, /"data-wk": "studywordlook"/);
});

test("闪卡念：老师有声线用老师的，没有退回设备朗读", () => {
  const f = fn(st, "speakCard");
  assert.match(f, /teacher\.voiceId/); assert.match(f, /SpeechSynthesisUtterance/);
});

test("复习通知：默认关、一天一次、9 点到 22 点、开机挂着", () => {
  const f = fn(core, "studyRemindTick");
  assert.match(f, /loadJSON\("x_studyRemind", false\) !== true/);
  assert.match(f, /x_studyRemindDay/);
  assert.match(f, /Notify\.push/);
  assert.match(app, /window\.StudyCore\.studyRemindTick\(\)/);
});

test("新钩子都登记了", () => {
  ["studyremind", "studyflashspeak", "studyflashimport", "studyimportsheet", "studyphotoask", "studywordlook", "studywordsheet"].forEach(k => assert.ok(ts.includes('["' + k + '"'), k));
});

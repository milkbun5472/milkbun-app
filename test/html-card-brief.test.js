const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const eng = fs.readFileSync(path.join(__dirname, "..", "js/engine.js"), "utf8");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
const amb = fs.readFileSync(path.join(__dirname, "..", "js/ambient-material.js"), "utf8");
function load() {
  const ctx = {}; vm.createContext(ctx);
  const a = eng.indexOf("const HTML_CARD_MIN"), b = eng.indexOf("function htmlCardBriefOf(");
  // htmlCardOf 和它要的那几样
  vm.runInContext(eng.slice(a, eng.indexOf("\n}\n", eng.indexOf("function htmlCardOf(")) + 3), ctx);
  if (eng.indexOf("function htmlCardUnwrap(") > 0) vm.runInContext(eng.slice(eng.indexOf("function htmlCardUnwrap("), eng.indexOf("\n}\n", eng.indexOf("function htmlCardUnwrap(")) + 3), ctx);
  vm.runInContext(eng.slice(b, eng.indexOf("function onlineRerollHint(", b)), ctx);
  return ctx;
}
const H = "<!DOCTYPE html><html><head><title>别生气啦</title></head><body><div>" + "x".repeat(3000) + "</div></body></html>";
test("较早的网页卡收成一句，带标题和字数；最近几轮的留全文；存档对象不被改", () => {
  const c = load();
  const rows = [{ role: "user", content: "哄我" }, { role: "assistant", content: H }];
  for (let k = 0; k < 7; k++) rows.push({ role: "user", content: "嗯" + k }, { role: "assistant", content: "好" });
  const out = c.htmlCardsBrief(rows, 6);
  assert.match(out[1].content, /^〔一张网页卡片《别生气啦》，约 \d+ 字代码/);
  assert.strictEqual(rows[1].content, H, "原来那份不许改");
  const fresh = c.htmlCardsBrief(rows.slice(0, 4), 6);
  assert.strictEqual(fresh[1].content, H, "刚发的那张留全文");
  assert.strictEqual(c.htmlCardsBrief([{ role: "assistant", content: "普通的一句话" }], 0)[0].content, "普通的一句话");
});
test("单聊、群聊、发朋友圈那份素材、recentChat、recentChatText 都接上了", () => {
  assert.ok(app.includes("? htmlCardsBrief(window.ChatLedgerShadow.modelHistory(history), 6)") && app.includes(": htmlCardsBrief(history, 6);"));
  assert.ok(app.includes("const groupContextRows = groupId => htmlCardsBrief("));
  assert.ok(app.includes("htmlCardBriefOf(m.content) || m.content"));
  assert.ok(app.includes("htmlCardBriefOf(online[_i].content)"));
  assert.ok(amb.includes("htmlCardBriefOf(c)"));
});

// 她 2026-12-05：「CSS 聊天美化导入主题那里失败能不能单独加一个报错告诉她们去哪儿导入，
//   每次都在问」。认「这是 CSS 不是美化包」的那道只许有一份（core.js 的 looksLikeCSS），
//   三处导入都要认：导入主题包、导入气泡、导入美化。
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");

const core = R("js/core.js");
const i = core.indexOf("const looksLikeCSS");
assert.ok(i > 0, "core.js 里要有公共的 looksLikeCSS");
const looksLikeCSS = new Function(core.slice(i, core.indexOf("};", i) + 2) + "; return looksLikeCSS;")();

test("一份聊天美化 CSS 认得出来", () => {
  assert.equal(looksLikeCSS('[data-wk="bubble"] { background: #fff; border-radius: 12px; }'), true);
  assert.equal(looksLikeCSS("/* 奶油气泡 */\n.x{color:red}"), true);
  assert.equal(looksLikeCSS("@media (max-width: 420px) { .x { color: red } }"), true);
  assert.equal(looksLikeCSS(":root{--a:1px}"), true);
});

test("美化包（JSON）不许被当成 CSS", () => {
  assert.equal(looksLikeCSS('{"profile":{"globalCSS":".x{color:red}"}}'), false);
  assert.equal(looksLikeCSS('  [{"id":1}]'), false);
  assert.equal(looksLikeCSS(""), false);
  assert.equal(looksLikeCSS(null), false);
});

test("三处导入都问公共那一份，没有第二份手写的认法", () => {
  for (const f of ["js/theme-studio-ui.js", "js/screens-ui.js", "js/components.js"]) {
    assert.match(R(f), /looksLikeCSS\(/, f + " 要问 looksLikeCSS");
  }
  // 原来手写在 components.js 里的那条正则不许再留着当第二份
  assert.equal(/\/\^\[\\\[\{\]\/\.test\(css\) && /.test(R("js/components.js")), false);
});

test("导入主题包认出 CSS 时，告诉她 CSS 的家在哪儿", () => {
  const s = R("js/theme-studio-ui.js");
  const j = s.indexOf("looksLikeCSS(text)");
  assert.ok(j > 0);
  const near = s.slice(j, j + 700);
  assert.match(near, /setSection\("css"\)/, "要把她送到页面 CSS 那一格");
  assert.match(near, /patchDraft\(/, "进草稿、不落盘");
  assert.match(near, /不是美化包/, "报错要说清这不是美化包");
});

test("导入气泡认出 CSS 时也指路，不只说导入失败", () => {
  const s = R("js/screens-ui.js");
  const j = s.indexOf("looksLikeCSS(text)");
  assert.ok(j > 0);
  assert.match(s.slice(j, j + 500), /页面 CSS/, "要指到页面 CSS");
});

test("属性选择器从 [ 起头，不许被当成 JSON 数组", () => {
  assert.equal(looksLikeCSS('[data-wk="chatbubble"][data-me="1"]{background:#ffd}'), true);
});

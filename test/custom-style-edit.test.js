const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const comp = fs.readFileSync(path.join(__dirname, "..", "js/components.js"), "utf8");

// 她 2026-08-22：「我设了文风想修改编辑不了」。
// 自定义文风以前只有「删除此预设」，没有编辑——她那份有四千字，删一次就得整份重贴。

// 她 2026-12-12「这俩是不是一样的，收一下」：线下老的那排文风收进文风台，四个入口（单人/群 × 开局页/设置页）只摆一个「文风」
test("四个入口都只摆一个「文风」，老的那排不再出现", () => {
  assert.equal((comp.match(/h\(OfflineSetupStyleSection, /g) || []).length, 0);
  assert.equal((comp.match(/h\(OfflineCustomStyleSection, /g) || []).length, 0);
  assert.equal((comp.match(/h\(OfflineStylePresetSection, \{ t, presetOn, setPresetOn, presetId, setPresetId, onOpenStyleLab, styleKey, setStyleKey \}\)/g) || []).length, 4);
  assert.equal((comp.match(/const editCustomStyle = /g) || []).length, 1, "编辑只维护公共一份");
});

test("编辑＝把原内容装回输入框，不是新建一条", () => {
  assert.match(comp, /setCName2\(cur\.name \|\| ""\);\n    setCPrompt\(cur\.prompt \|\| ""\);\n    setEditingStyleKey\(key\);/);
  assert.match(comp, /if \(surface === "sheet"\) setStyleSheet\(true\);\n    else setCustOpen\(true\);/, "编辑入口打开对应编辑器");
});

test("保存时按 key 原地覆盖，正在用的那局不用重选", () => {
  assert.match(comp, /const key = editingStyleKey \|\| \("custom_" \+ Date\.now\(\)\);/);
  assert.match(comp, /\? customStyles\.map\(x => x\.key === editingStyleKey \? \{ \.\.\.x, name: nm, prompt: pr \} : x\)/);
  assert.match(comp, /: \[\.\.\.customStyles, \{ key, name: nm, prompt: pr, custom: true \}\]/, "非编辑态仍是新建");
  // 存完要清掉编辑态，否则下一次新建会误覆盖
  assert.match(comp, /setEditingStyleKey\(""\);\n    setCName2\(""\);/);
});

test("编辑态要看得见，并且能取消", () => {
  assert.equal((comp.match(/保存后原地覆盖/g) || []).length, 2);
  assert.match(comp, /正在改「" \+ \(\(customStyles\.find\(x => x\.key === editingStyleKey\) \|\| \{\}\)\.name \|\| ""\) \+ "」/);
  assert.match(comp, /setEditingStyleKey\(""\); setCName2\(""\); setCPrompt\(""\); \}, className: "active:opacity-60"[^}]*\} \}, "取消"\)/);
});

test("删除改成要确认——四千字删错一次就没了", () => {
  assert.equal((comp.match(/requestAppConfirm\("删掉「"[\s\S]{0,100}"内容不会留档。", \(\) => delCustomStyle\(curStyle\.key\), "删除"\)/g) || []).length, 2);
});

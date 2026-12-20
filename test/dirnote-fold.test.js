const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("线下导演便签能收起，收着也照常生效", () => {
  const c = fs.readFileSync(path.join(__dirname, "..", "js/components.js"), "utf8");
  const b = c.slice(c.indexOf("function DirectorNotesPanel("), c.indexOf("function OfflineTastePanel("));
  assert.ok(b.includes('loadJSON("x_dirNotesFold", false)') && b.includes('"data-wk": "dirnotefold"') && b.includes("照常生效"));
  assert.ok(b.indexOf("x_dirNotesFold") < b.indexOf("if (!list.length) return null;"), "hook 在早返回上面");
});

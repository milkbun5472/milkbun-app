const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
test("文件夹里超过九个就翻页：一页九个、横滑、底下小圆点", () => {
  const cp = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
  assert.ok(cp.includes("function FolderPager({ pages, grid })") && cp.includes("PER = 9") && cp.includes('scrollSnapType: "x mandatory"') && cp.includes('"data-wk": "folderdots"'));
  const fo = cp.slice(cp.indexOf("function FolderOverlay("), cp.indexOf("function FolderOverlay(") + 6000);
  assert.ok(fo.includes("if (pages.length === 1) return grid(pages[0]);") && fo.includes("h(FolderPager, { pages, grid })"));
});

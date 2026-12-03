const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const html = fs.readFileSync("index.html", "utf8");
const bump = fs.readFileSync("scripts/bump-version.mjs", "utf8");

// 立因（v47.31）：iOS 把坏掉的 tailwind 永久吃在缓存里，主屏四列网格塌成左侧单列。
//   当时的办法是把它钉进 CORE，每发一版换一次地址，坏缓存下一版自己就掉了。
// 改因（v90.642）：那等于它五个月没改过却每版重下一次 398KB，而它在 <head> 里
//   挡着开屏那一幕——每次更新后第一次打开都要先白屏等它。现在跟别的脚本同一个规矩：
//   指纹只在【这个文件这一版真改过】时才换；坏缓存那一路由 sw.js 的兜底页自查接手。
test("Tailwind 有指纹，而且改了才换", () => {
  assert.match(
    html,
    /<script src="vendor\/tailwind\.js\?v=\d{2,3}\.\d{2,3}"><\/script>/,
    "Tailwind 必须有版本指纹；它缺失时主屏四列网格会塌成左侧单列"
  );
  assert.doesNotMatch(
    bump,
    /const CORE = \[[^\]]*"tailwind"[^\]]*\]/,
    "Tailwind 不许回到 CORE：那会让它每发一版都重下一次，挡着开屏"
  );
  assert.match(
    bump,
    /git ls-files --others --exclude-standard -- js\/ vendor\//,
    "发版脚本必须连 vendor/ 一起扫，tailwind 真改了的那一版才换得掉指纹"
  );
});

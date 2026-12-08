import fs from "fs"; import assert from "assert";
const c = fs.readFileSync(new URL("../js/components.js", import.meta.url), "utf8");
assert.match(c, /const \[momShowN, setMomShowN\] = useState\(30\)/, "朋友圈先画 30 条");
assert.match(c, /\.filter\(\(m, i, arr\) => \{ momTotalRef\.current = arr\.length; return i < momShowN; \}\)/);
assert.match(c, /momTotalRef\.current > momShowN && h\(LoadMoreSentinel/, "滑到底再接");
assert.match(c, /function LoadMoreSentinel\(\{ onMore \}\)/);
console.log("ok moments-paged");

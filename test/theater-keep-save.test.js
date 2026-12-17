const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/theater.js", "utf8");
assert(/saveImgOriginal\(ref, "小剧场-"/.test(s), "存图走公共那一口，苹果能直接存储图像");
assert(/"data-wk": "thrvnsave"/.test(s), "乙游风里能直接存眼前这张");
assert(/view === "create" && draft && draft\.fromCard && !draftBusyNow\(\)\) \{ keepDraftLine\(\)/.test(s), "从卡开的局没开演就退出也留下来");
assert(/const lineFromDraft = \(\) => \{[\s\S]{0,1200}return l;/.test(s));
console.log("ok");

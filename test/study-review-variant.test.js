const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/study.js", "utf8");
assert(/async function reviewVariant\(active, cur, x\)/.test(s) && /answerReviewItem\(active, curId, x, value, sessionTag, variant\)/.test(s));
assert(/vari && vari\.key === x\.key \? vari\.q : null/.test(s), "重做时答的是换过问法的那道");
assert(/"data-wk": "studyreviewvariant"/.test(s));
console.log("ok");

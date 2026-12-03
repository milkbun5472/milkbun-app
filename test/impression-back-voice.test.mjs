import fs from "fs"; import assert from "assert";
const s = fs.readFileSync(new URL("../js/impression-core.js", import.meta.url), "utf8");
assert.match(s, /PERSONA_REGISTER_ANCHOR \+ "\\n\\n" : ""\) \+ \(typeof WHOLE_CARD_RULE/, "月度印象带上语气锚和整张卡");
assert.match(s, /④⑤⑥ 这三格翻到卡片背面，是你【自己开口】对她说的话/);
assert(s.indexOf("④⑤⑥ 这三格") < s.indexOf('"④ moment：'), "放在背面三格前头");
console.log("ok impression-back-voice");

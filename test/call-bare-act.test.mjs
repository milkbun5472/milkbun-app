import fs from "fs"; import assert from "assert";
const a = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const i = a.indexOf("      const splitSayLine = str => {"), j = a.indexOf("\n      };\n", i) + 10;
const split = new Function("stripName", "splitLongBubble", "TTS_MARK_TAG_RE", a.slice(i, j) + "return splitSayLine;")(x => String(x || "").trim(), null, /$^/g);
const r = split("（掌心一路捋至顶端，目光压得极沉）\n指节收拢在前端磨了一圈\n呼吸沉沉地带了声极轻的笑\n催我继续，你自己倒像个置身事外的监工");
assert.deepEqual(r.map(x => x.act ? "A" : "S"), ["A", "A", "A", "S"], JSON.stringify(r));
const k = split("今天下雪了\n快点睡觉\n眼睛别挪开\n呼吸放慢一点");
assert(k.every(x => x.speech), "普通台词不动：" + JSON.stringify(k));
console.log("ok call-bare-act");

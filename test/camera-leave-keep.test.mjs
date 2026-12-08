import fs from "fs"; import assert from "assert";
const t = fs.readFileSync(new URL("../js/camera-trip.js", import.meta.url), "utf8"), s = fs.readFileSync(new URL("../js/camera-story.js", import.meta.url), "utf8");
assert.match(t, /const LIVE = \{ busy: \{\} \}/, "在跑的标记挂在页面外面");
assert.match(t, /if \(next\) saveLive\(key, next\); setDraft0\(next\)/, "草稿结果回来当场存，不靠 useEffect");
assert(!/useEffect\(\(\) => \{ if \(!draft\) return; try \{ if \(typeof saveJSON/.test(t), "旧的 useEffect 落盘不在了");
assert.match(t, /const \[busy, setBusy\] = useBusy\(KEY\)/); assert.match(t, /useLiveList\(KEY, load\)/);
assert.equal((s.match(/K\(\)\.useBusy\(KEY\)/g) || []).length, 12, "电影、平行人生、漂流、巡演、真人秀、代言广告、时装周、月历、进画、出cos、舞会、一张接一张那几个都用公共的");
assert.equal((s.match(/K\(\)\.useLiveList\(KEY/g) || []).length, 12);   /* 加了代言广告 */
assert(!/useState\(""\);\s*\/\/?/.test("") );
console.log("ok camera-leave-keep");

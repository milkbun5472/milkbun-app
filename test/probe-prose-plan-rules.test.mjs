import fs from "fs"; import assert from "assert";
const e = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8"), a = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
assert.match(e, /const PLAN_PLAIN_RULE = `/);
assert.match(e, /probe\.prose && !ctx\.notRoleplay \? "\\n\\n" \+ NARRATIVE_ANTI_CLICHE/, "成段叙事带描写反八股");
assert.match(e, /probe\.plan \? "\\n\\n" \+ PLAN_PLAIN_RULE/, "排的东西带平常话");
assert.match(e, /_voiceLayers \+ _proseLayers/);
for (const lf of ["相机·旅行排行程", "相机·电影剧本", "相机·真人秀策划", "相机·巡演排期", "相机·平行人生"]) assert(a.includes('plan: true, logFrom: "' + lf + '"'), lf);
for (const lf of ["相机·旅行明信片", "相机·巡演一站", "相机·真人秀一期", "相机·漂流相机", "邮票册·写剧情"]) { const j = a.indexOf('logFrom: "' + lf + '"'); assert(a.slice(a.lastIndexOf("runProbe(", j), j).includes("prose: true"), lf); }
console.log("ok probe-prose-plan-rules");

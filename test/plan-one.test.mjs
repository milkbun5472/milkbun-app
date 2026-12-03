import fs from "fs"; import assert from "assert";
const a = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8"), st = fs.readFileSync(new URL("../js/camera-story.js", import.meta.url), "utf8"), tr = fs.readFileSync(new URL("../js/camera-trip.js", import.meta.url), "utf8"), cam = fs.readFileSync(new URL("../js/camera.js", import.meta.url), "utf8");
for (const k of ["movie", "worlds", "tour", "show", "trip"]) assert(new RegExp("\\b" + k + ": \\{ what:").test(a), "PLAN_ONE 有 " + k);
assert.match(a, /onPlanOne: planOne/);
assert.equal((cam.match(/onPlanOne: props\.onPlanOne,/g) || []).length, 5, "五个玩法都递下去");
for (const k of ["movie", "worlds", "tour", "show"]) assert(st.includes('props.onPlanOne("' + k + '"'), k);
assert(tr.includes('props.onPlanOne("trip"'));
console.log("ok plan-one");

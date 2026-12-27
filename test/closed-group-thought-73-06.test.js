// 她 2026-09-22：「没开互通的时候感觉人物表现很刻板印象还很油腻」，
// 又追问「新卡单聊也没聊过天，为啥不刻板？是不是单纯群聊会这样」—— 选了「闭群也写心声」。
//
// 互通群一直要求每人写一句心声：等于逼模型先想清楚【这个人此刻心里真在想什么】再开口。
// 闭群因为状态卡不回流主线，这一栏整个关了 —— 模型就直接从人设标签开口，刻板、油腻都从这儿来。
// 现在闭群也要心声，但【只挂在群里这条气泡上】，往主线状态卡写的那一步照旧只认互通群和配角。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
const bare = s => s.split("\n").filter(l => !/^\s*\/\//.test(l)).join("\n");

// v74.84 起两支共用 _gThoughtIs（心声那句收成 THOUGHT_MEANING），一起切进来看
const hintAt = app.indexOf("const _gThoughtIs = ");
const hint = app.slice(hintAt, app.indexOf("\n      const ", app.indexOf("const thoughtHint = gExtraHint + (gs.memoryInterop ?", hintAt) + 20));
const fieldAt = app.indexOf("const thoughtField = gs.memoryInterop");
const field = app.slice(fieldAt, app.indexOf("\n      const ", fieldAt + 20));

test("闭群也要心声：先想后说", () => {
  assert.ok(hintAt > 0 && hint.length > 200, "抠不出 thoughtHint");
  assert.doesNotMatch(hint, /MOOD_TURN_RULE : "";/, "闭群那一支还是空串");
  // 她 2026-10-24 删了「先想后说」：跟单聊同一份；一个人一轮挂一条，不再一条气泡一句
  assert.doesNotMatch(bare(hint), /先把这一句想清楚/);
  assert.match(hint, /一个人这一轮只挂一条心声/);
  assert.match(hint, /第一人称『我』必须就是该对象 name 指定的成员本人/, "视角那道闸没跟过来");
  assert.match(hint, /心声只留在这个群里，不会带回别处/);
});

test("输出栏：闭群人人可写 thought；mood／wearing 仍只给配角", () => {
  assert.ok(fieldAt > 0, "抠不出 thoughtField");
  // 2026-12-01 心声先写：thought 单独抽成 thoughtFirstField，紧跟 name、开不开互通都给每个人；thoughtField 只剩 mood／wearing 那些
  assert.match(app, /const thoughtFirstField = ",\\"thought\\":\\"（先写这一格[^"]*没说出口的心声/, "闭群的 thought 还写着「只有配角填」");
  assert.ok(!/只有配角/.test(app.slice(app.indexOf("const thoughtFirstField"), app.indexOf("const thoughtField"))));
  const closed = bare(field.slice(field.indexOf("        : \"\"")));
  assert.match(closed, /\\"mood\\":\\"（只有配角填）/, "mood 也放给主角色了 —— 那是往主线状态卡写的");
  assert.match(closed, /\\"wearing\\":\\"（只有配角填）/);
});

test("心声挂在气泡上，但不回流主线", () => {
  assert.match(app, /const gThought = item\.thought && String\(item\.thought\)\.toLowerCase\(\) !== "null"/, "闭群的心声还是不显示");
  assert.doesNotMatch(bare(app), /const gThought = gs\.memoryInterop &&/);
  // 写主线状态卡的那一步：照旧只认互通群和配角
  assert.match(app, /if \(gs\.memoryInterop \|\| _npcSpk\) \{\s*\n\s*const moodLabel/, "闭群开始往主线状态卡里写了");
});

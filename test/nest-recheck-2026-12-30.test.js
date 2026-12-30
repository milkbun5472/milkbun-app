// 复验台（她 2026-12-30：「开一夜，我单独发链接，要求填 qq 号和上传图片，
//   给我一个口子可以下载原图，程序验证再严一点」）
const fs = require("fs"), path = require("path"), assert = require("assert");
const nest = fs.readFileSync(path.join(__dirname, "../js/nest.js"), "utf8");
const ts = fs.readFileSync(path.join(__dirname, "../js/theme-studio.js"), "utf8");

// ① 开一夜：默认 12 小时，能关
assert.ok(/rcOpen\(12\)/.test(nest), "「开一夜」没按 12 小时开");
assert.ok(/rcOpen\(0\)/.test(nest), "关不掉");
assert.ok(/verify\/recheck\/" \+ \(hours \? "open" : "close"\)/.test(nest), "开关没接对接口");

// ② 原图：取回来是 blob，铺满一页看；不走 api()（那是 json 的）
assert.ok(/verify\/recheck\/file\?id=/.test(nest), "没有取原图那一枪");
assert.ok(/await r\.blob\(\)/.test(nest), "原图当 json 读了");
assert.ok(/URL\.createObjectURL/.test(nest) && /URL\.revokeObjectURL/.test(nest), "objectURL 没建或没收");
assert.ok(/"data-wk": "nestrecheckview"/.test(nest), "看原图那一层没有");

// ③ ⚠️判词只给她看：这一页显示 report，那一页只回「收到了」（后端已验，这里守住前端不外泄）
assert.ok(/r\.note/.test(nest), "判词没显示给她");

// ④ 三档判词各有各的颜色，一眼分得开硬的和软的
assert.ok(/VERDICT = \{ hit: \[/.test(nest), "没有三档判词");
assert.ok(/明写着修图软件/.test(nest) && /有可疑的地方/.test(nest) && /没找到痕迹/.test(nest), "三档话没写全");

// ⑤ 说明里得写清楚「为什么不告诉她结果」和「留几天」
assert.ok(/改到过为止/.test(nest), "没写明为什么不回判词");
assert.ok(/天，之后自动删/.test(nest), "没写原图留几天");

// ⑥ 挂点都登记了
for (const k of ["nestrecheck", "nestrecheckon", "nestrecheckurl", "nestrecheckrow", "nestrecheckopen", "nestrecheckdel", "nestrecheckview"])
  assert.ok(new RegExp('\\["' + k + '", "').test(ts), k + " 没进挂点名单");

console.log("nest-recheck-2026-12-30 ok");

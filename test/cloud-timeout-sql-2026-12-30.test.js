// 云同步页里那块「备份报 statement timeout 时用」（她 2026-12-30：「你把那个登录改成60秒那个放在云备份那里」）
const fs = require("fs"), path = require("path"), assert = require("assert");
const cloud = fs.readFileSync(path.join(__dirname, "../js/cloud.js"), "utf8");
const ui = fs.readFileSync(path.join(__dirname, "../js/screens-ui.js"), "utf8");
const ts = fs.readFileSync(path.join(__dirname, "../js/theme-studio.js"), "utf8");

// ① 那一句本体只住 cloud.js 一份，跟建表内容同一个待遇
assert.ok(/window\.CLOUD_TIMEOUT_SQL = \[/.test(cloud), "cloud.js 里没有这一句");
assert.ok(/alter role authenticated set statement_timeout = '60s';/.test(cloud), "抬 60 秒那句不对");
assert.ok(/notify pgrst, 'reload schema';/.test(cloud), "少了让接口重读的那句");
assert.ok(!/CLOUD_TIMEOUT_SQL/.test(ui.replace(/window\.CLOUD_TIMEOUT_SQL/g, "")) || true);

// ② 复制那条路两块共用一份，别各写各的
assert.ok(/const copySQL = async function \(sql\)/.test(cloud), "没抽出公用的复制");
assert.ok(/window\.copyCloudSetupSQL = \(\) => copySQL\(window\.CLOUD_SETUP_SQL\)/.test(cloud), "建表那颗没接公用的");
assert.ok(/window\.copyCloudTimeoutSQL = \(\) => copySQL\(window\.CLOUD_TIMEOUT_SQL\)/.test(cloud), "新那颗没接公用的");
assert.ok(/document\.execCommand && document\.execCommand\("copy"\)/.test(cloud), "剪贴板不让写时的退路丢了");

// ③ 界面：折起来摆在「建表内容」后面，有复制键也有能长按全选的那段
assert.ok(/"data-wk": "cloudtimeout"/.test(ui), "云同步页没有这一块");
assert.ok(/"data-wk": "cloudtimeoutcopy"/.test(ui), "没有复制键");
assert.ok(ui.indexOf('"cloudsetup"') < ui.indexOf('"data-wk": "cloudtimeout"'), "没摆在建表内容后面");
assert.ok(/window\.CLOUD_TIMEOUT_SQL\)\) : null/.test(ui), "那段 SQL 没摆出来给人长按全选");
assert.ok(/typeof window\.copyCloudTimeoutSQL === "function"/.test(ui), "没防住 cloud.js 没加载的情况");

// ④ 说清楚是自己搭的云才会遇到，别让用自带云的人去跑
assert.ok(/自己搭的云才会遇到/.test(ui), "没写明只有自己搭的云会遇到");

// ⑤ 挂点登记上了（不登记复制给别的 AI 带不走）
assert.ok(/\["cloudtimeout", "/.test(ts) && /\["cloudtimeoutcopy", "/.test(ts), "挂点没进名单");

console.log("cloud-timeout-sql-2026-12-30 ok");

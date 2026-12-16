// 小窝「桌面组件」一格（她 2026-12-15）：主屏「自己写」导出的 .html 能传、能摆上桌面，图跟着回去
const fs = require("fs"), path = require("path"), assert = require("assert");
const nest = fs.readFileSync(path.join(__dirname, "../js/nest.js"), "utf8");
const comp = fs.readFileSync(path.join(__dirname, "../js/components.js"), "utf8");
assert.ok(/key: "widget", zh: "桌面组件"/.test(nest), "KINDS 里有桌面组件");
assert.ok(/widget: "\.html,\.htm,\.txt/.test(nest), "能选 .html");
assert.ok(/if \(kind === "widget"\) return widgetInto\(payload\)/.test(nest), "导入走 widgetInto");
assert.ok(/window\.__homePutCodeDecor\("", got\.code, "square", refs\)/.test(nest), "摆上桌面时把图一起交过去");
assert.ok(/await importInto\(d\.kind/.test(nest), "doImport 等得住异步的导入");
assert.ok(/sandbox: "allow-scripts", srcDoc/.test(nest) && !/allow-same-origin/.test(nest.slice(nest.indexOf("function WidgetLive"), nest.indexOf("function WidgetLive") + 1200)), "活预览关在隔离小窗里");
assert.ok(/__homePutCodeDecor = function \(id, code, size, imageRefs\)/.test(comp), "主屏口子收图");
assert.ok(/detail: html, imageRefs:/.test(comp), "新摆的那件带上图");
assert.ok(/const code = typeof splitDecorImport === "function" \? splitDecorImport\(t\)\.code : t;/.test(nest), "传上去前把图拆掉");
assert.ok(/api\("\/admin\/kind", \{ method: "POST", body: \{ item: it\.id, kind: to \} \}\)/.test(nest), "管理员能挪分类");
assert.ok(/admin && !isPost \? \(moveOpen/.test(nest), "挪分类只给管理口令、帖子不挪");
console.log("nest-widget-kind ok");

// 她 2026-12-16「导入桌面组件找不到在哪儿」：小窝里摆的时候主屏没开着，装饰存了却没进哪一页 → 安全网把装饰也补到末页
assert.ok(/REG\[key\]\.kind === "widget" \|\| REG\[key\]\.kind === "decor"\) && hiddenW\.indexOf\(key\) < 0 && !reach\[key\]/.test(comp), "没排进哪一页的装饰补回末页");
console.log("nest-widget-kind orphan ok");

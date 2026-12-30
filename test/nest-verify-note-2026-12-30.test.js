// 门禁那道闸换上复验台那把深尺（她 2026-12-30：「这种严格的哪部分可以安装到原本的门也弄一下」）
const fs = require("fs"), path = require("path"), assert = require("assert");
const nest = fs.readFileSync(path.join(__dirname, "../js/nest.js"), "utf8");
const ts = fs.readFileSync(path.join(__dirname, "../js/theme-studio.js"), "utf8");

// ① 三档各有各的颜色：改过＝红，有可疑＝黄，没痕迹＝不上色
assert.ok(/r\.flag\.indexOf\("改过"\) >= 0 \? \{ color: "#c0392b"/.test(nest), "「改过」没标红");
assert.ok(/r\.flag\.indexOf\("有可疑"\) >= 0 \? \{ color: "#b8860b"/.test(nest), "「有可疑」没标黄");

// ② 逐条判词：默认折着，点那一行摊开
assert.ok(/const \[flagOf, setFlagOf\] = useState\(0\)/.test(nest), "没有折叠的状态");
assert.ok(/"data-wk": "nestverifynote"/.test(nest), "摊开那一块没有");
assert.ok(/flagOf === r\.id \? "　收起" : "　逐条看"/.test(nest), "点开／收起的字没写");
assert.ok(/whiteSpace: "pre-wrap"/.test(nest.slice(nest.indexOf("nestverifynote"))), "逐条判词没按行摆");

// ③ ⚠️注释里必须写明三档各自意味着什么——今天连踩两次「把没证据当证据」
assert.ok(/「有可疑」＝只沾了点痕迹/.test(nest), "没写明「有可疑」不算数");
assert.ok(/「没痕迹」更不等于干净/.test(nest), "没写明「没痕迹」不等于干净");

// ④ 挂点登记
assert.ok(/\["nestverifyflag", "/.test(ts) && /\["nestverifynote", "/.test(ts), "挂点没进名单");

console.log("nest-verify-note-2026-12-30 ok");

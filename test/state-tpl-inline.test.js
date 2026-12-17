const fs = require("fs"), assert = require("assert");
const a = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), c = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
assert(/STATE_TPL_MAX_FIELDS = 30, STATE_TPL_HTML_MAX = 60000, STATE_TPL_VAL_MAX = 4000/.test(c), "栏数 30、每栏 4000");
assert(/_rows\.push\(\{ m, i, part: "card", last: false, card: true \}\)/.test(c), "他这一轮最后一条后面跟一张卡");
assert(/stateInline: activeChar && !\(activeRoomId && activeRoomId !== "main"\) && settingsFor\(activeChar\.id\)\.stateTplInline/.test(a), "只在主聊天、开了才给");
assert(/stateTplInline: !!s\.stateTplInline/.test(a), "保存时存进去");
assert(/if \(s\.tplId\) n\[id\]\[0\]\.tplId = s\.tplId/.test(a), "每轮记下抽到哪张");
console.log("ok");

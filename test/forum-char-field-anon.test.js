// 角色用匿名／小号说话时，模型为了「藏身份」把 char 空着，代码就只能当路人落（群友 2026-12-08：匿名回复语气像角色，查手机却说他没回过）
const fs = require("fs"); const assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert.ok(s.includes("char 只拿来认人、界面上不显示：角色用大号、小号还是匿名说话，char 都写他的本名"));
assert.ok(s.includes("角色填 char——用小号、匿名也照写本名，界面不显示它"));
console.log("ok");

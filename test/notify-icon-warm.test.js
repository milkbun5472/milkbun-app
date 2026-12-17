const fs = require("fs"), assert = require("assert");
const n = fs.readFileSync(__dirname + "/../js/notify.js", "utf8"), a = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
assert(/async function warmIcons\(refs\)/.test(n) && /warmIcons, iconDataUrl/.test(n), "通知头像能先备好");
assert(/if \(out\) _iconCache\.set\(ref, out\)/.test(n), "失败的不进缓存");
assert(/im\.src = url/.test(n), "createImageBitmap 不行退回 img");
assert(/window\.Notify\.warmIcons\(\(characters \|\| \[\]\)\.map\(c => c && c\.avatarImage\)\)/.test(a), "app 开着时备好每个人的头像");
console.log("ok");

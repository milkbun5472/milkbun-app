const fs = require("fs"), assert = require("assert");
const c = fs.readFileSync(__dirname + "/../js/camera.js", "utf8");
assert(/let camGenJob = null;/.test(c));
assert(/useEffect\(\(\) => \{ if \(camGenJob\) watchJob\(camGenJob\); \}, \[\]\);/.test(c), "回来接上");
assert(/if \(genBusy \|\| camGenJob \|\| !props\.onGen\) return;/.test(c), "画着不重复开");
console.log("ok");
assert(/camJobRun\("write"/.test(c) && /camJobRun\("fit"/.test(c) && /camJobRun\("cut"/.test(c), "帮写、配衣服、抠图也挂页外");

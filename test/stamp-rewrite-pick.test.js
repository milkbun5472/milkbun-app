// 重写挑卡：只躲开真在写的；断掉没收的标记、没写出字的都能挑（她 2026-12-09「为啥不给我重写」）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/stamps.js", "utf8");
assert.ok(/const reOk = c => !\(C\(\)\.busyNow \? C\(\)\.busyNow\(c\) : c\.writing\);/.test(s));
const core = require("../js/stamps-core.js");
const C = core.busyNow ? core : (global.window && window.StampsCore) || core;
assert.ok(typeof (C.busyNow || (core.StampsCore || {}).busyNow) === "function" || /meltable, busyNow, meltValue/.test(fs.readFileSync(__dirname + "/../js/stamps-core.js", "utf8")), "busyNow 要露出来");
console.log("ok");

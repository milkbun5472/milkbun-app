// 相机重拍先问哪里不对，公共一处（群友 2026-12-07）；出 cos 造型先写认得出来的标志
const fs = require("fs"), assert = require("assert");
const trip = fs.readFileSync(__dirname + "/../js/camera-trip.js", "utf8"), st = fs.readFileSync(__dirname + "/../js/camera-story.js", "utf8"), app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), studio = fs.readFileSync(__dirname + "/../js/theme-studio.js", "utf8");
assert(/function askFix\(\)/.test(trip) && /kit = \{ (?:biWrap, )?askFix, fixThen,/.test(trip));
assert.strictEqual((st.match(/K\(\)\.fixThen\(/g) || []).length, 11, "每个「重拍这张」都走它");
assert(!/=> reshoot\(/.test(st), "没有绕过去的重拍");
assert(/window\.__camFix/.test(app) && /【这张是重拍，上一张的问题：/.test(app), "castShotBlob 照着改");
assert(/一眼就认得出来的那几样/.test(app));
assert(/\["camfixask", /.test(studio));
console.log("ok camera-reshoot-why");

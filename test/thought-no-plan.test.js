// 心声不给「想做什么」这个落点（她 2026-12-07「等下非得 xxx」）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
const line = (s.match(/const THOUGHT_FIRST = "[^\n]*/) || [""])[0];
assert(line && !/想做什么/.test(line), "THOUGHT_FIRST 不再写「想做什么」");
assert(/在想谁、在意什么；/.test(line));
console.log("ok thought-no-plan");

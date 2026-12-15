const fs = require("fs"), assert = require("assert");
const c = fs.readFileSync(__dirname + "/../js/fanfic-core.js", "utf8"), f = fs.readFileSync(__dirname + "/../js/fanfic.js", "utf8");
assert(/genFicArtBrief\(active, fic, kind, chapIdx, cpText, painters, drawn\)/.test(c) && /这篇已经画过这几幕/.test(c));
assert(/\(f\.art && f\.art\.scenes\) \|\| \[\]\)/.test(f) && (f.match(/return noteScene\(x\)/g) || []).length === 3, "头图、约稿、出本都记");
console.log("ok");

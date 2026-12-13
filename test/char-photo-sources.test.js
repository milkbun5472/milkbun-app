const fs = require("fs"), assert = require("assert");
const ui = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8");
assert(/const srcOf = k => k\.indexOf\("img_camroll_"\) === 0 \? "cam" : k\.indexOf\("img_stamp_"\) === 0 \? "stamp" : "chat"/.test(ui));
assert(/ks\.filter\(k => srcOf\(k\) === "chat"\)/.test(ui), "相机邮票不在这儿删");
const m = ui.match(/  const camHas = [^\n]*\n/)[0];
const camHas = new Function(m + "; return camHas;")();
assert(camHas("img_camroll_abc_g_c1~c2", "c2")); assert(!camHas("img_camroll_abc_g_c1", "c3"));
assert(fs.readFileSync(__dirname + "/../js/theme-studio.js", "utf8").indexOf('["charphotosrc"') >= 0);
console.log("ok");

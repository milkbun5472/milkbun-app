// 群友 2026-12-29：面具绑了，别册和聊天里还显示主面具的名字
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const app = R("js/app.js"), comp = R("js/components.js");
test("别册照执笔那位认的面具叫她", () => {
  const i = app.indexOf('screen === "biece") body = h(window.BieceApp'), b = app.slice(i, app.indexOf("});else if", i + 10));
  assert.ok(!b.includes("userName(profile)"));
  assert.match(b, /userName: userName\(profileFor\(w\.id\) \|\| profile\)/);
});
test("单聊气泡上「我」的名字、动作行里的她照这个人认的面具", () => {
  assert.match(comp, /isU \? \(\(_me && _me\.name\) \|\| \(profile && profile\.name\) \|\| "我"\) : cName/);
  assert.match(comp, /\["她", \(_me && _me\.name\) \|\| \(profile && profile\.name\) \|\| ""\]/);
});

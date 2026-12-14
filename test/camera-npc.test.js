const test = require("node:test"), assert = require("node:assert"), fs = require("fs");
test("相机能选配角（她 2026-11-29）", () => {
  const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8");
  const i = app.indexOf('else if (screen === "camera") body = h(window.CameraApp, {');
  assert.match(app.slice(i, i + 2000), /characters: playChars,/);
  assert.match(app, /const playChars = characters\.filter\(c => c && !c\.isGroup\)\.sort\(\(a, b\) => \(a\.npc \? 1 : 0\) - \(b\.npc \? 1 : 0\)\);/);
  assert.match(app, /const cast = \(ids \|\| \[\]\)\.map\(id => id === "me" \? \{ \.\.\.meSubject\(null, meName, camMe\(\)\), id: "me", name: meName \} : \(characters \|\| \[\]\)\.find/);
});

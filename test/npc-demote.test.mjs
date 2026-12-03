import fs from "fs"; import assert from "assert";
const a = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8"), u = fs.readFileSync(new URL("../js/screens-ui.js", import.meta.url), "utf8"), t = fs.readFileSync(new URL("../js/theme-studio.js", import.meta.url), "utf8");
assert.match(a, /onDemote: editingChar && editingChar\.promotedFrom != null && !editingChar\.npc \?/, "只有转正过来的才有");
assert.match(a, /\{ \.\.\.c, npc: true, ownerId: host\.id \}/, "同一个 id 原地加回配角标记");
assert.match(u, /"data-wk": "castfdemote"/); assert.match(t, /\["castfdemote",/);
console.log("ok npc-demote");

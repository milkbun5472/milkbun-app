import fs from "fs"; import assert from "assert";
const w = fs.readFileSync(new URL("../js/weekly.js", import.meta.url), "utf8");
assert.equal((w.match(/characters: props\.autoCharacters \|\| props\.characters \|\| \[\], groups/g) || []).length, 2, "手动出刊、补刊都只用开着的人");
assert.match(w, /const rest = \(props\.autoCharacters \|\| props\.characters \|\| \[\]\)/, "「本期未采访」不列关掉的人");
assert.match(w, /autoCharacters: props\.autoCharacters, groups/, "刊物页拿得到开着的名单");
console.log("ok weekly-off-not-interviewed");

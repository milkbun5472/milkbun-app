const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("线下我换衣服那句旁白：底下能直接删；删的只是那句，这一场拍照的那身另外记着", () => {
  const a = R("js/app.js"), c = R("js/components.js");
  assert.match(a, /\.\.\.\(char \? \{\} : \{ wear: "me" \}\)/); assert.match(a, /meOutfit: v/); assert.match(a, /if \(sess\.meOutfit\) me\.outfit = sess\.meOutfit;/);
  assert.match(c, /const drop = m\.wear === "me" && editable && onDelete \?/); assert.match(c, /rule\(\)\)\), drop\);/);
});

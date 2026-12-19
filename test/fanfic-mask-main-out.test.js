const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("同人文：主面具不在库里时也算一张，能挑「主面具」", () => {
  const f = rd("js/fanfic.js"), c = rd("js/fanfic-core.js");
  assert.ok(f.includes("const maskCount = allMasks.length + (mainOut ? 1 : 0);"));
  assert.ok(f.includes("(maskCount > 1 && ((chosenCP()") && f.includes('h("option", { value: "_main" }'));
  assert.ok(c.includes('if (maskId === "_main") return profile;'));
});

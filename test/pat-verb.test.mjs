import fs from "fs"; import assert from "assert"; import vm from "vm";
const c = fs.readFileSync(new URL("../js/components.js", import.meta.url), "utf8"), a = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const i = c.indexOf("function patVerbOf"); const ctx = {}; vm.runInNewContext(c.slice(i, c.indexOf("\n", i)) + "\nthis.f = patVerbOf;", ctx);
assert.equal(ctx.f({}), "拍了拍"); assert.equal(ctx.f({ patVerb: "捏了捏" }), "捏了捏"); assert.equal(ctx.f({ myPatVerb: "亲了亲" }, true), "亲了亲");
assert.match(a, /content: "你" \+ patVerbOf\(char\) \+ " " \+ \(char\.remark/); assert.match(a, /_pn \+ " " \+ patVerbOf\(char, true\) \+ "我"/);
assert.match(a, /patVerb: String\(s\.patVerb \|\| ""\)/); assert.match(c, /"data-wk": "patverb"/);
console.log("ok pat-verb");

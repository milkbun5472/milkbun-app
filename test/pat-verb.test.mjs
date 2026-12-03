import fs from "fs"; import assert from "assert"; import vm from "vm";
const c = fs.readFileSync(new URL("../js/components.js", import.meta.url), "utf8"), a = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
const i = c.indexOf("function patVerbOf"); const ctx = {}; vm.runInNewContext(c.slice(i, c.indexOf("\n", i)) + "\nthis.f = patVerbOf;", ctx);
assert.equal(ctx.f({}), "拍了拍"); assert.equal(ctx.f({ patVerb: "捏了捏" }), "捏了捏"); assert.equal(ctx.f({ myPatVerb: "亲了亲" }, true), "亲了亲");
assert.match(a, /content: "你" \+ patVerbOf\(char\) \+ " " \+ \(char\.remark/); assert.match(a, /_pn \+ " " \+ patVerbOf\(char, true\) \+ "我"/);
assert.match(a, /patVerb: String\(s\.patVerb \|\| ""\)/); assert.match(c, /"data-wk": "patverb"/);
console.log("ok pat-verb");
assert.match(a, /return d \? \{ patVerb: T\(d\.verb, 8\), patSig: T\(d\.sig \|\| d\.patSig, 20\), myPatVerb: T\(d\.myVerb, 8\), myPatSig: T\(d\.mySig, 20\) \} : null;/, "让他自己起：一次四格");
assert.match(c, /if \(v\.patVerb\) setPatVerb\(v\.patVerb\); if \(v\.patSig\) setPatSig\(v\.patSig\); if \(v\.myPatVerb\) setMyPatVerb/);

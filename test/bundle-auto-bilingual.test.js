// 直接走 callAI、拿 buildBundle 写角色说的话的地方（她 2026-12-08「TA眼里为啥没翻译」）：
//   callAI 认得出 system 里装着谁的 bundle，开着双语就替它挂「原文 | 中文」那条；已经有【双语】的、noBi 的不重复挂
const assert = require("assert"), fs = require("fs"), path = require("path");
const eng = fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8");
const cut = (a, b) => eng.slice(eng.indexOf(a), eng.indexOf(b, eng.indexOf(a)));
const R = new Function("window", cut("const BUNDLE_CHARS = [];", "function buildBundle(") + "; return { bundleCharRemember, bundleCharsIn };")({});
const c = { id: "c1", name: "甲" }, body = "人设".repeat(150);
R.bundleCharRemember(body, c, {});
assert.deepStrictEqual(R.bundleCharsIn("【任务】……\n" + body + "\n写一句").map(x => x.id), ["c1"], "认得出 system 里装着谁的 bundle");
assert.deepStrictEqual(R.bundleCharsIn("别的东西".repeat(80)), [], "没装就不认");
R.bundleCharRemember("旁白".repeat(150), { id: "c2" }, { notRoleplay: true });
assert.deepStrictEqual(R.bundleCharsIn("旁白".repeat(150)), [], "notRoleplay 的不算");
// callAI 那一头
const head = eng.slice(eng.indexOf("async function callAI("), eng.indexOf("// 调用栈只在进门这一刻是全的"));
assert.ok(/const _biAuto = !\(opts && \(opts\.biFor \|\| opts\.noBi\)\) && typeof system === "string" && !\/【双语】\/\.test\(system\) && typeof bundleCharsIn === "function" \? bundleCharsIn\(system\) : \[\];/.test(head), "callAI 自动认");
assert.ok(/bundleCharRemember\(_out, char, ctx\); return _out;/.test(eng), "buildBundle 记下是谁的");
// 印象那一枪也明着挂
assert.ok(/biFor: char \}\);/.test(fs.readFileSync(path.join(__dirname, "..", "js", "impression-core.js"), "utf8")), "TA眼里写字挂双语");
const imp = fs.readFileSync(path.join(__dirname, "..", "js", "impression.js"), "utf8");
assert.ok(/transShow\(r\[1\]\)/.test(imp) && /transShow\(tag\)/.test(imp), "背面三段、三个词出屏过 transShow");
console.log("ok");

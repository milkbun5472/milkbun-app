import fs from "fs"; import assert from "assert";
const e = fs.readFileSync(new URL("../js/engine.js", import.meta.url), "utf8"), a = fs.readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
assert.match(e, /probe\.loreFromTask && typeof ctx\.loreWith === "function"\) \{ try \{ ctx = \{ \.\.\.ctx, worldbook: ctx\.loreWith\(probe\.instruction\) \}/);
assert(e.indexOf("ctx.loreWith(probe.instruction)") < e.indexOf("const _bundle = buildBundle(ctx);"), "先换世界书再拼 bundle");
const i = a.indexOf("loreWith: text =>"); assert(i > 0);
assert.match(a.slice(i, i + 600), /loreForContext\(/, "读法走公共 loreForContext");
for (const lf of ["相机·旅行明信片", "相机·电影剧本", "相机·真人秀一期", "相机·巡演一站", "相机·漂流相机", "邮票册·写剧情"]) {
  const j = a.indexOf('logFrom: "' + lf + '"'); const st = a.lastIndexOf("runProbe(", j);
  assert(a.slice(st, j).includes("loreFromTask: true"), lf);
}
console.log("ok probe-lore-from-task");

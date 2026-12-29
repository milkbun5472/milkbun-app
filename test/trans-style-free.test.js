// 她 2026-12-29「翻译栏的样式能不能自由点」→ 1：默认样式挪进 :where() 零权重样式表，写 CSS 不用 !important
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const comp = fs.readFileSync(path.resolve(__dirname, "..", "js/components.js"), "utf8");
test("翻译那一块元素上不写样式，默认样子全在 :where 里", () => {
  const c = comp.slice(comp.indexOf("function TransText"), comp.indexOf("function transStyleOnce"));
  const tail = c.slice(c.indexOf('return h("span", { "data-wk": "translation"'));
  assert.ok(!/"data-wk": "translate(body|text|from|button|redo)"[^}]*style:/.test(tail), "又写回了行内样式");
  for (const k of ["translatebutton", "translatebody", "translatefrom", "translatetext", "translateredo"]) assert.ok(comp.includes(':where([data-wk="' + k + '"])'), k);
});

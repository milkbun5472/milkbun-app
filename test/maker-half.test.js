// 写到一半没写成，那半份留着能接（她 2026-12-24「加吧」）
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
const R = f => fs.readFileSync(__dirname + "/../" + f, "utf8");
const page = n => "<!doctype html><html><head><title>记事</title></head><body><script>" + Array.from({ length: n }, (_, i) => "var v" + i + "=" + i + ";").join("") + "</script></body></html>";
function world() {
  const mem = {}, w = { React: { createElement: () => null, useState: () => [], useEffect() {}, useRef: () => ({}) }, loadJSON: (k, d) => k in mem ? JSON.parse(mem[k]) : d, saveJSON: (k, v) => { mem[k] = JSON.stringify(v); return true; }, dropStored: k => { delete mem[k]; }, setTimeout, dispatchEvent() {} };
  w.BackgroundGeneration = { start: (k, o, fn) => fn(() => {}), state: () => ({}) }; w.window = w; w.globalThis = w; w.CustomEvent = function () {}; w.localStorage = { removeItem: k => { delete mem[k]; } }; vm.createContext(w);
  for (const f of ["js/gen-frame.js", "js/phone-custom.js", "js/maker-hands.js", "js/maker-build.js", "js/maker.js", "js/maker-more.js", "js/maker-link.js"]) try { vm.runInContext(R(f), w); } catch (e) {}
  return { w, mem };
}
test("断两次：半份留下；接着写从那儿接、要求一字不变，写完半份收掉", async () => {
  const { w } = world(), full = page(400), ins = []; let n = 0;
  const cutTwice = { onBuild: async (i, on, sofar) => { ins.push(i); n++; on("", full.slice(sofar.length, sofar.length + 1500)); throw new Error("断线"); } };
  await assert.rejects(w.Maker.startBuild(cutTwice, "", "做个记事", ""), /断线/); assert.equal(n, 2);
  assert.equal(w.Maker.halfOf("b:new").text, full.slice(0, 3000)); assert.equal(w.Maker.listAll().length, 0);
  const id = await w.Maker.startBuild({ onBuild: async (i, on, sofar) => { assert.equal(i, ins[0]); assert.equal(sofar.length, 3000); return full.slice(3000); } }, "", "", "", [], true);
  assert.equal(w.Maker.appOf(id).want, "做个记事"); assert.ok(w.Maker.htmlOf(id).includes("v399=399")); assert.equal(w.Maker.halfOf("b:new"), null);
});
test("从头写就扔掉旧半份；代码改过了接不上；写了没几个字的不留；删 app 一起收", async () => {
  const { w, mem } = world(), a = w.Maker.newApp({ name: "x", html: page(3) }), big = "@@原文\nvar v1=1;\n@@改成\n" + "y".repeat(2000);
  const die = t => ({ onBuild: async (i, on) => { on("", t); throw new Error("断线"); } });
  await assert.rejects(w.Maker.startBuild(die("<!doctype html>"), a.id, "改", "")); assert.equal(w.Maker.halfOf("b:" + a.id), null);
  await assert.rejects(w.Maker.startBuild(die(big), a.id, "改", "")); assert.ok(w.Maker.halfOf("b:" + a.id));
  w.Maker.setHtml(a.id, page(9)); await assert.rejects(w.Maker.startBuild(die(big), a.id, "", "", [], true), /接不上/); assert.equal(w.Maker.halfOf("b:" + a.id), null);
  await assert.rejects(w.Maker.startPolish(die(page(400).slice(0, 1500)), a.id, "", [])); assert.ok(w.Maker.halfOf("p:" + a.id));
  w.Maker.delApp(a.id); assert.ok(!Object.keys(mem).some(k => /^x_mkHalf_/.test(k)));
});

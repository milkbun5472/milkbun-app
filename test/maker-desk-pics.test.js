// 工作间里发图（她 2026-12-24「讨论的时候想发新图咋办」）：TA 看得到，动手也带着
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), vm = require("node:vm");
const R = f => fs.readFileSync(__dirname + "/../" + f, "utf8"), U = n => "data:image/png;base64,P" + n;
test("聊：只带TA开口以后新发的；动手：带上次动手以后的；报错修不带", async () => {
  const mem = {}, dead = [], w = { React: { createElement: () => null, useState: () => [], useEffect() {}, useRef: () => ({}) }, loadJSON: (k, d) => k in mem ? JSON.parse(mem[k]) : d, saveJSON: (k, v) => { mem[k] = JSON.stringify(v); return true; }, dropStored: k => { delete mem[k]; }, imageRefToDataUrl: async k => U(k.slice(-1)), idbImgDel: k => { dead.push(k); }, setTimeout, dispatchEvent() {}, localStorage: { removeItem: k => { delete mem[k]; } } };
  w.BackgroundGeneration = { start: (k, o, fn) => fn(() => {}), state: () => ({}) }; w.window = w; w.globalThis = w; w.CustomEvent = function () {}; vm.createContext(w);
  for (const f of ["js/gen-frame.js", "js/phone-custom.js", "js/maker-hands.js", "js/maker-build.js", "js/maker.js", "js/maker-more.js", "js/maker-link.js"]) try { vm.runInContext(R(f), w); } catch (e) {}
  const M = w.Maker, id = M.newDesk("c1"), pic = n => ["qiu-img:mk_img_desk_" + n]; let got;
  M.deskSay(id, [{ role: "user", content: "照这个", pics: pic(1) }, { role: "assistant", content: "好" }, { role: "user", content: "（发了图）", bare: true, pics: pic(2) }]);
  const props = { onDesk: async o => { got = o; return ["嗯"]; } }; await M.startTalk(props, id);
  assert.deepEqual([...got.images], [U(2)]); assert.match(got.rows[0].content, /跟着发了 1 张图/); assert.equal(got.rows[2].content, "（发了图）");
  let sent; const full = "<!doctype html><html><head><title>x</title></head><body><p>1</p></body></html>";
  const app = await M.startBuild({ onBuild: async (i, on, so, images) => { sent = [i, images]; return full; } }, "", M.deskWant(M.deskOf(id), "我", "甲"), id, null);
  assert.deepEqual([...sent[1]], [U(1), U(2)]); assert.match(sent[0], /跟着的 2 张图/);
  await assert.rejects(M.startBuild({ onBuild: async (i, on, so, images) => { sent = [i, images]; return ""; } }, app, "打开时报错", id, [])); assert.equal(sent[1], undefined);
  M.delApp(app); assert.equal(dead.length, 2);
});

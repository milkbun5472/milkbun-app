// 长篇剧情 JSON 坏了一处也读得回来（她 2026-12-23 截图：一万字的 SSR「解析失败」）
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const s = fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8");
const i = s.indexOf("function looseJSONWalk("), W = new Function(s.slice(i, s.indexOf("\n}\n", i) + 3) + "return looseJSONWalk;")();
const beat = (k, w) => ({ who: w || "he", text: "有话，说到“这里”。 | 第" + k + "句" });
const sec = (id, lv, x) => Object.assign({ id, lv, title: "题 | " + id, beats: [beat(1, "narr"), beat(2), { who: "pick", options: [{ text: "甲", beats: [beat(3)] }, { text: "乙", beats: [beat(4)] }] }, beat(5, "me")], choices: [{ text: "走", go: "x" }, { text: "留", go: "y" }], end: false, hidden: false }, x);
const good = () => ({ name: "名", line: "一句", highlight: "画面", gist: "事", allEndsLine: "完", shot: "图", sections: [sec("s1", 1), sec("s2a", 10), sec("s2b", 10), sec("s3", 20), sec("s5", 50, { end: true })] });
const J = JSON.stringify(good());
const ids = v => (v.sections || []).map(x => x.id).join();
test("好的 JSON 读出来一模一样", () => assert.deepEqual(W(J), good()));
test("常见的几种坏法", () => {
  const bad = (a, b, k) => { let p = -1; for (let q = 0; q <= (k || 0); q++) p = J.indexOf(a, p + 1); assert.ok(p > 0, a); return W(J.slice(0, p) + b + J.slice(p + a.length)); };
  const all = "s1,s2a,s2b,s3,s5";
  assert.equal(ids(bad('句"},{"who"', '句",{"who"', 3)), all, "漏 }");
  assert.equal(ids(bad('句"}],"choices"', '句"},"choices"', 1)), all, "漏 ]");
  assert.equal(ids(bad('句"},{"who"', '句"}},{"who"', 3)), all, "多 }");
  assert.equal(ids(bad('},{"id":"s2b"', ',{"id":"s2b"')), all, "节后面漏 }");
  assert.equal(ids(bad('句"},', '句”},', 2)), all, "拿中文引号收尾");
  assert.equal(ids(bad('有话，说到', '他说"好",然后\n', 2)), all, "裸引号裸换行");
  assert.equal(ids(bad('"he","text"', '"he" "text"', 1)), all, "漏逗号");
});
test("写到一半断了：写完的几节留着，没写完的那节不要", () => {
  assert.equal(ids(W(J.slice(0, J.indexOf('"id":"s3"') + 120))), "s1,s2a,s2b");
});
test("随便动一个标点，绝大多数还读得回五节；不会卡死", () => {
  let ok = 0, tot = 0;
  for (let p = 60; p < J.length; p++) {
    if (!/["{}\[\],:]/.test(J[p])) continue;
    tot++; const v = W(J.slice(0, p) + J.slice(p + 1));
    if (v && v.name && Array.isArray(v.sections) && v.sections.filter(x => x.id && Array.isArray(x.beats) && x.beats.length).length >= 4) ok++; else if (process.env.DBG) console.log(p, J.slice(p - 25, p) + '<' + J[p] + '>' + J.slice(p + 1, p + 20));
  }
  console.log("恢复率", ok, tot); assert.ok(ok / tot > 0.93, ok + "/" + tot);
});
test("不是 JSON 就回空；接在付费补打之前", () => {
  assert.equal(W("抱歉，我不能写"), null); assert.equal(W("{}"), null);
  assert.ok(s.indexOf("const lw = looseJSONWalk(raw)") < s.indexOf("【⚠️上一次的输出没能解析】"));
});

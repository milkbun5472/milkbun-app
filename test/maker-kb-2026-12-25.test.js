// 造物集的 app 里打字，键盘不许盖住输入框（她 2026-12-25 截图）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const R = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("小窗点进输入框报一声，外面量键盘压住多少就垫多少；焦点不在小窗里时不动", () => {
  const m = R("js/maker.js"), b = R("js/gen-frame.js");
  assert.match(b, /addEventListener\('focusin',function\(\)\{if\(kbIn\(\)\)send\(\{fn:'__kb'\}\)\}\)/); assert.match(b, /scrollIntoView\(\{block:'nearest'\}\)/);
  assert.match(m, /if \(d\.fn === "__kb"\) \{ kbLater\.current\(\); return; \}/); assert.match(m, /ref: runRef, "data-wk": "makerrun"/);
  const i = m.indexOf("      const put = () => { const el = runRef.current"), src = m.slice(i, m.indexOf("      kbLater.current = ", i));
  const frame = {}, el = { style: { paddingBottom: "" }, getBoundingClientRect: () => ({ bottom: 844 }) }, vv = { height: 484, offsetTop: 0 }, doc = { activeElement: frame };
  const put = new Function("runRef", "ref", "document", "g", "vv", src + "return put;")({ current: el }, { current: frame }, doc, { innerHeight: 844 }, vv);
  put(); assert.equal(el.style.paddingBottom, "360px"); vv.height = 800; put(); assert.equal(el.style.paddingBottom, ""); vv.height = 484; doc.activeElement = {}; put(); assert.equal(el.style.paddingBottom, "");
});
test("自动念（quiet）不顶出「在念」那条，苹果要点一下时照样摆；问「让谁知道」没挑人出来也算答过", () => {
  const h = R("js/maker-hands.js"), m = R("js/maker.js");
  assert.match(h, /bar = v => \{ if \(!quiet\) setSt\(v\); \}/); assert.match(h, /NotAllowedError"\) \{ setSt\(\{ name, s: "tap", go: \(\) => \{ aud = x\.keep = wake\(\)/);
  assert.match(m, /setPick\(null\); patchApp\(app\.id, \{ tell: ids \}\); if \(ids\.length\)/);
});

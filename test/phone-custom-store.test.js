const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const mem = {}; global.loadJSON = (k, fb) => (k in mem ? JSON.parse(mem[k]) : fb); global.saveJSON = (k, v) => { mem[k] = JSON.stringify(v); return true; };
global.window = global; require("../js/gen-frame.js"); require("../js/phone-custom.js");
test("界面和内容分开：初始内容从 appdata 里拆出来", () => {
  const r = PhoneCustom.splitData('<html><body><script>window.render=function(){}</script><script type="application/json" id="appdata">{"a":[1]}</script></body></html>');
  assert.deepStrictEqual(r.data, { a: [1] }); assert.ok(!/appdata/.test(r.html));
});
test("小窗跟模拟器同一份：APP 命名空间，只有 save", () => {
  const b = GenFrame.bridge("APP", ["save"]); assert.ok(b.includes("window.APP={data:null};['save']"));
  assert.ok(/GF\.withBridge\(S\(html\), "APP", \["save"\]\)/.test(rd("js/phone-custom.js")));
  assert.ok(/GF\(\)\.withBridge\(html, "SIM", SIM_ACTS\)/.test(rd("js/sim.js")));
});
test("说明不带内容示范，要求 render(data) 和 appdata", () => {
  const s = PhoneCustom.uiInstruction({ name: "记仇本" }, "甲", "", false);
  assert.ok(/window\.render/.test(s) && /appdata/.test(s) && /APP\.save/.test(s));
});
test("桌面上有商店和自己做的 app，app 那头给了两次调用", () => {
  const ui = rd("js/phone-ui.js"), app = rd("js/app.js"), idx = rd("index.html");
  assert.ok(/customIcons\(\)\.concat\(\[storeIcon\(\), lookIcon\(\), dataIcon\(\)\]\)/.test(ui));
  assert.ok(/window\.PhoneCustomHost = \{/.test(app));
  assert.ok(idx.indexOf("js/gen-frame.js") < idx.indexOf("data-src=\"js/sim.js") && /js\/phone-custom\.js/.test(idx));
});

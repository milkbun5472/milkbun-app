const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
const mem = {}; global.loadJSON = (k, fb) => (k in mem ? JSON.parse(mem[k]) : fb); global.saveJSON = (k, v) => { mem[k] = JSON.stringify(v); return true; };
global.window = global; require("../js/gen-frame.js"); require("../js/phone-custom.js");
test("界面和内容分开：初始内容从 appdata 里拆出来", () => {
  const r = PhoneCustom.splitData('<html><body><script>window.render=function(){}</script><script type="application/json" id="appdata">{"a":[1]}</script></body></html>');
  assert.deepStrictEqual(r.data, { a: [1] }); assert.ok(!/appdata/.test(r.html));
});
test("小窗跟模拟器同一份：APP 命名空间，只有 save 和 forward", () => {
  const b = GenFrame.bridge("APP", ["save"]); assert.ok(b.includes("window.APP={data:null};['save']"));
  assert.ok(/GF\.withBridge\(S\(html\), "APP", \["save", "forward"\]\)/.test(rd("js/phone-custom.js")));
  assert.ok(/GF\(\)\.withBridge\(html, "SIM", SIM_ACTS\)/.test(rd("js/sim.js")));
});
test("说明不带内容示范，要求 render(data) 和 appdata", () => {
  const s = PhoneCustom.uiInstruction({ name: "记仇本" }, "甲", "", false);
  assert.ok(/window\.render/.test(s) && /appdata/.test(s) && /APP\.save/.test(s));
});
test("桌面上有商店和自己做的 app，app 那头给了两次调用", () => {
  const ui = rd("js/phone-ui.js"), app = rd("js/app.js"), idx = rd("index.html");
  assert.ok(/extraKeys = customApps\.map\(x => "c:" \+ x\.id\)\.concat\(PC \? \["__store"\] : \[\], \["__look", "__data"\]\)/.test(ui));
  assert.ok(/window\.PhoneCustomHost = \{/.test(app));
  assert.ok(idx.indexOf("js/gen-frame.js") < idx.indexOf("data-src=\"js/sim.js") && /js\/phone-custom\.js/.test(idx));
});
test("小房间各一套、语言跟手机、全刷带上、整理时能删", () => {
  const ui = rd("js/phone-ui.js"), app = rd("js/app.js");
  assert.ok(/char\.id \+ "@" \+ phoneRoomId/.test(ui) && /PC\.listFor\(pcChar\.id\)/.test(ui));
  assert.ok(/phoneLangBlock\(phoneLangRef\.current\)/.test(app) && /phoneBiLine\(phoneRealChar\(c\)\)/.test(app));
  assert.ok(/window\.PhoneCustom\.listFor\(char\.id\)\.filter\(x => x\.auto !== false\)\) \{/.test(app));
  assert.ok(/requestAppConfirm\("删掉「" \+ x\.name/.test(ui) && /"data-wk": "phonedeskdel"/.test(ui), "整理桌面时角上的叉删");
});
test("「Script error.」不当出错，画出来就收回报错（手机和模拟器都是）", () => {
  const pc = rd("js/phone-custom.js"), sim = rd("js/sim.js");
  assert.ok(/\/\^script error\\\.\?\$\/i\.test\(m\.trim\(\)\)\) return;/.test(pc) && /\/\^script error\\\.\?\$\/i\.test\(m\.trim\(\)\)\) return;/.test(sim));
  assert.ok(/onOk: \(\) => setErr\(""\)/.test(pc));
});
test("图标：线条 svg 拆出来、剥掉脚本和事件；点得动和多层写进说明（跟模拟器共用 uiRules）", () => {
  const r = PhoneCustom.splitIcon('<html><script type="image/svg+xml" id="appicon"><svg viewBox="0 0 24 24" onload="x()"><path d="M1 1h2" onclick="y()"/><a href="javascript:1"><path d="M2 2"/></a></svg></script></html>');
  assert.ok(!/appicon/.test(r.html));
  assert.strictEqual(PhoneCustom.cleanIcon('<svg viewBox="0 0 24 24" onload="x()"><path d="M1 1h2"/></svg>'), '<svg viewBox="0 0 24 24"><path d="M1 1h2"/></svg>');
  assert.strictEqual(r.icon, "", "带 <a> 这类不认的标签就整个不要");
  const ins = PhoneCustom.uiInstruction({ name: "x" }, "甲", "", false);
  assert.ok(/详情页/.test(ins) && /window\.APP\.ui/.test(ins) && /addEventListener/.test(ins) && /appicon/.test(ins));
  assert.ok(/GF\(\)\.uiRules\("SIM"\)/.test(rd("js/sim.js")));
});
test("料跟别的 app 一样：界面那次也带 phoneCtx 全套，内容那次补上身边的人、钱、微信、关系、避重", () => {
  const app = rd("js/app.js"), i = app.indexOf("const pcFacts = "), b = app.slice(i, i + 4000);
  assert.ok(/buildBundle\(phoneCtx\(c\)\)/.test(b) && /content: "交出这一份。"/.test(b));
  for (const re of [/relatedNames\(c\)/, /phoneMoneyNowBlock\("__custom", phoneMoneyFor\(c\)\)/, /phoneWechatDigest\(c\)/, /phoneBondBlock\(c\)/, /phoneOwnOnlyBlock/, /PHONE_WORLD_RULE/]) assert.ok(re.test(b), String(re));
  assert.ok(/phoneRoundDigest\(fresh, "c:" \+ ca\.id\)/.test(app));
});
test("别的 app 刷新也避开自定义 app 写过的；自定义 app 刷自己时不拿自己当避重", () => {
  const app = rd("js/app.js"), pc = rd("js/phone-custom.js");
  assert.ok(/phoneRoundDigest\(\(phones \|\| \{\}\)\[char\.id\] \|\| \{\}, key\)\.concat\(pcDigest\(char\.id\)\)/.test(app));
  assert.ok(/phoneRoundDigest\(fresh, key\)\.concat\(pcDigest\(char\.id\)\)/.test(app));
  assert.ok(/a\.data, false, null, a\.id\)/.test(pc) && /pcDigest\(c\.id, exceptId\)/.test(app));
});
test("写死检查：小窗能量字数；清空内容再画一遍，剩一大半就提示；刷新要求写一份新的", () => {
  assert.ok(GenFrame.bridge("APP", ["save"]).includes("__simProbe"));
  const pc = rd("js/phone-custom.js");
  assert.ok(/const looksBaked = /.test(pc) && /"data-wk": "phonecustombaked"/.test(pc) && /__simProbe: 1, tag: "blank"/.test(pc));
  assert.ok(/一个字都不直接写在 HTML 或脚本里/.test(PhoneCustom.uiInstruction({ name: "x" }, "甲", "", false)));
  const d = PhoneCustom.dataInstruction({ name: "x" }, "甲");
  assert.ok(/写一份新的/.test(d) && !/还成立的照抄沿用/.test(d));
});
test("转给他：小窗多一个 forward，走查手机那条 onPeek；整个 app 也能发", () => {
  const pc = rd("js/phone-custom.js"), ui = rd("js/phone-ui.js");
  assert.ok(/"APP", \["save", "forward"\]/.test(pc) && /APP\.forward/.test(PhoneCustom.uiInstruction({ name: "x" }, "甲", "", false)));
  assert.ok(/"data-wk": "phonecustomfwd"/.test(pc) && /onPeek: onPeek \? p => onPeek\(char, p\) : null/.test(ui));
});
test("说人话：内容那次 voice:true，界面那次站在他本人那儿、带他平时说话的样子", () => {
  const app = rd("js/app.js"), i = app.indexOf("window.PhoneCustomHost = {"), b = app.slice(i, i + 3000);
  assert.ok(/\{ voice: true, tag: "phone", logLabel: "查手机·应用商店·内容"/.test(b));
  assert.ok(/你就是「" \+ \(real\.remark \|\| real\.name\) \+ "」本人/.test(b) && /stampVoice\(real\)/.test(b) && /PERSONA_REGISTER_ANCHOR/.test(b));
});
test("刷新完整页重开：小窗跟着 dataTs 换 key", () => {
  assert.ok(/h\(Frame, \{ key: "f" \+ \(a\.dataTs \|\| 0\)/.test(rd("js/phone-custom.js")));
});

// 她 2026-12-15 截图「有点挤」：按钮挪到名字底下单独一排，放不下折行
{
  const src = require("fs").readFileSync(require("path").join(__dirname, "../js/phone-custom.js"), "utf8");
  require("assert").ok(/"data-wk": "phonestoreacts", className: "flex flex-wrap items-center"/.test(src), "应用商店那一排按钮能折行");
}

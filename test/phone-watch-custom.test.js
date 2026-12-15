const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
global.window = global; require("../js/phone-watch.js");
const WK = global.PhoneWatch, rd = f => fs.readFileSync(path.join(__dirname, "..", f), "utf8");
test("看他玩：自己做的 app 能点开（只看），名字也认得", () => {
  const ins = WK.watchInstruction({ char: { name: "甲" }, apps: ["wechat", "c:abc"], custom: [{ key: "c:abc", name: "记仇本", desc: "记仇", gist: "- 记仇本：他又迟到" }] });
  assert.ok(/〔记仇本 c:abc〕/.test(ins) && /只能看/.test(ins) && /c:abc/.test(ins));
  const got = WK.normalizeActs([{ kind: "open", app: "记仇本" }, { kind: "open", app: "c:abc" }], [{ key: "wechat", zh: "微信" }, { key: "c:abc", zh: "记仇本" }]);
  assert.deepStrictEqual(got.acts.filter(a => a.kind === "open").map(a => a.app), ["c:abc", "c:abc"]);
});
test("播放器：open 到 c: 就开那个自定义 app，回桌面/锁屏/退出时收掉", () => {
  const ui = rd("js/phone-ui.js"), app = rd("js/app.js");
  assert.ok(/a\.kind === "open" && String\(a\.app \|\| ""\)\.indexOf\("c:"\) === 0\) \{ setOpen\(null\); setCustom\(String\(a\.app\)\.slice\(2\)\)/.test(ui));
  assert.ok(/if \(!inner\) \{ setOpen\(null\); setCustom\(null\); \}/.test(ui));
  assert.ok(/has\.concat\(pcList\.map\(x => "c:" \+ x\.id\)\)/.test(app) && /custom: pcList\.map/.test(app));
});

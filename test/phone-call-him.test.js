// 她 2026-12-05：查手机「电话」里号码下面弄一个「打给他」，走单聊那个通话；他知道是打的手机号，但不用每次强调；挂了落进他手机的通话记录
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8"), ui = fs.readFileSync(path.join(__dirname, "..", "js", "phone-ui.js"), "utf8");
test("号码下面有打给他，接到单聊那条通话入口", () => {
  assert.match(ui, /data-wk": "pcallhim"/);
  assert.match(ui, /onCallHim: onCallHim && !drive \?/);
  assert.match(app, /onCallHim: _no\(\(c, m\) => callCharGated\(c, m === "video" \? "video" : "voice", "cell"\)\)/);
  assert.match(app, /startCall\(\[activeChar\], m, null, "me", blockChatKey\(activeChar\.id\), via\)/);
});
test("他知道是手机号；挂了／打不通都记进他手机，刷新留着", () => {
  assert.match(app, /cur\.via === "cell" \? "；她拨的是你的手机号，不是微信电话"/);
  assert.match(app, /if \(cur\.via === "cell" && cur\.participants\[0\]\) phoneCellLog\(/);
  assert.match(app, /if \(via === "cell"\) phoneCellLog\(activeChar\.id, \{ answered: false/);
  assert.match(app, /filter\(x => x && x\._real\)/);
});

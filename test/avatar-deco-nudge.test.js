// 群友 2026-12-20：头像框只有大小，想要上下左右微调
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const c = fs.readFileSync(path.join(__dirname, "..", "js", "components.js"), "utf8");
const i = c.indexOf("const CHAT_LAYOUT_DEFAULT"), body = c.slice(i, c.indexOf("\n}\n", c.indexOf("function chatLayoutCSS(")) + 2);
const css = new Function("const bubbleAlphaCSS = () => ''; const BUBBLE_ALPHA = {};\n" + body + "\nreturn chatLayoutCSS;")();
test("框：frameX/frameY 加到 left/top 上；挂件四个角都换成 left/top，默认位置跟原来一样", () => {
  const a = css({ deco: { ta: { frame: "iv_a", frameSize: 140, frameX: 5, frameY: -3 } } });
  assert.match(a, /left:-15%;top:-23%;width:140%/);
  const b = css({ deco: { ta: { pend: "iv_b", pendSize: 45 } } });
  assert.match(b, /left:67%;top:67%;width:45%/);   // 原来 right:-12% bottom:-12%，宽 45 → left 67
  const c2 = css({ deco: { me: { pend: "iv_b", pendSize: 40, pendPos: "tl", pendX: 4, pendY: 2 } } });
  assert.match(c2, /left:-8%;top:-10%;width:40%/);
  assert.match(c, /"data-wk": "deconudge"/);
});

const fs = require("fs"), assert = require("assert"), vm = require("vm");
const e = fs.readFileSync(__dirname + "/../js/engine.js", "utf8");
const pick = (start, end) => e.slice(e.indexOf(start), e.indexOf(end, e.indexOf(start)));
const code = pick("const IMG_BATCH = 30;", "if (typeof window !== \"undefined\") window.saveImgsBatch");
const sent = []; let reply = { ok: true };
const ctx = { window: { webkit: { messageHandlers: { nativeExport: { postMessage: async m => { sent.push(m); return reply; } } } }, __toast: () => {} },
  navigator: { share: async () => { ctx.shared = true; } }, FileReader: class { readAsDataURL() { this.result = "data:image/png;base64,QUJD"; this.onload(); } },
  _imgBlobOf: async () => ({ size: 3 }), _imgPhotoReady: async b => b, _imgFileOf: b => b, _isAndroid: () => false, saveFile: async () => "download", setTimeout };
vm.runInNewContext(code + ";this.f=saveImgsBatch;", ctx);
(async () => {
  let r = await ctx.f([{ ref: "a", name: "x" }, { ref: "b", name: "y" }]);
  assert.strictEqual(r.via, "native"); assert.strictEqual(r.n, 2); assert.strictEqual(sent[0].op, "saveImage"); assert.strictEqual(sent[0].data, "QUJD"); assert(!ctx.shared, "壳里不弹分享面板");
  reply = { ok: false, error: "unknown_op" }; r = await ctx.f([{ ref: "a", name: "x" }]);
  assert.strictEqual(r.via, "share", "旧壳不认就照旧走分享面板");
  assert(/case "saveImage":/.test(fs.readFileSync(__dirname + "/../tools/ios-shell/LisaPhone/LisaPhone/AppDelegate.swift", "utf8")), "壳里接得住");
  console.log("ok");
})().catch(e => { console.error(e); process.exit(1); });

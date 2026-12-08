// 她 2026-12-05：「公共版和家里壳系统通知能不能显示角色头像」。
//
// 系统通知那一格只认图片地址，而头像在存档里多半是图库门牌（iv_）——
// 门牌在 service worker 和原生壳里都读不到。所以得在页面这头读出来缩成 data: 再递过去。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const R = f => fs.readFileSync(path.resolve(__dirname, "..", f), "utf8");
const notify = R("js/notify.js"), app = R("js/app.js"), swift = R("tools/ios-shell/LisaPhone/LisaPhone/AppDelegate.swift");

// 把 notify.js 里那两个真函数抠出来跑，不照着它重写一遍
function load(stubs) {
  const i = notify.indexOf("const avatarRefOf = charId =>");
  const j = notify.indexOf("// 弹一条通知。onlyWhenHidden", i);
  assert.ok(i > 0 && j > i, "抠不出 iconDataUrl 那一段");
  const src = notify.slice(i, j);
  const f = new Function("window", "document", "createImageBitmap", "_imgBlobOf",
    src + "\n; return { avatarRefOf, iconDataUrl };");
  return f(stubs.window, stubs.document, stubs.createImageBitmap, stubs._imgBlobOf);
}

const fakeDoc = calls => ({
  createElement: () => ({
    width: 0, height: 0,
    getContext: () => ({ drawImage: (...a) => calls.push(a) }),
    toDataURL: (mime, q) => "data:" + mime + ";q=" + q + ";base64,AAA",
  }),
});

test("门牌换成缩好的 data:，取图只走 _imgBlobOf 那一处", async () => {
  const calls = [];
  let asked = null;
  const { iconDataUrl } = load({
    window: {}, document: fakeDoc(calls),
    createImageBitmap: async () => ({ width: 400, height: 600, close() {} }),
    _imgBlobOf: async ref => { asked = ref; return { fake: true }; },
  });
  const out = await iconDataUrl("iv_abc");
  assert.equal(asked, "iv_abc", "没走 _imgBlobOf");
  assert.match(out, /^data:image\/jpeg/, "没缩成 data:");
  // 高的图要从正中间裁个方的：400×600 → 取中间 400，上下各切 100
  assert.deepEqual(calls[0].slice(1), [0, 100, 400, 400, 0, 0, 128, 128]);
});

test("同一张只做一次；取不到图不炸，回空串让它退回默认图标", async () => {
  let n = 0;
  const { iconDataUrl } = load({
    window: {}, document: fakeDoc([]),
    createImageBitmap: async () => ({ width: 128, height: 128, close() {} }),
    _imgBlobOf: async () => { n++; return { fake: true }; },
  });
  await iconDataUrl("iv_x"); await iconDataUrl("iv_x");
  assert.equal(n, 1, "同一张读了两遍");

  const bad = load({
    window: {}, document: fakeDoc([]),
    createImageBitmap: async () => { throw new Error("坏图"); },
    _imgBlobOf: async () => ({ fake: true }),
  });
  assert.equal(await bad.iconDataUrl("iv_y"), "");
  assert.equal(await bad.iconDataUrl(""), "");
});

test("是谁的头像：递了 iconRef 用它，没递就拿 charId 去问 app 那一处", () => {
  assert.match(notify, /icon: opts\.icon \|\| \(await iconDataUrl\(opts\.iconRef \|\| avatarRefOf\(opts\.charId\)\)\) \|\| "icon-192\.png"/);
  const { avatarRefOf } = load({
    window: { __notifAvatarRef: id => (id === "c1" ? "iv_c1" : "") },
    document: fakeDoc([]), createImageBitmap: async () => ({}), _imgBlobOf: async () => null,
  });
  assert.equal(avatarRefOf("c1"), "iv_c1");
  assert.equal(avatarRefOf(""), "");
  // app 还没装好（冷启动）时不许炸
  const cold = load({ window: {}, document: fakeDoc([]), createImageBitmap: async () => ({}), _imgBlobOf: async () => null });
  assert.equal(cold.avatarRefOf("c1"), "");
});

test("认人只有一处：app 挂出 __notifAvatarRef，十几处 push 不各自补一句", () => {
  assert.match(app, /window\.__notifAvatarRef = charId => \{/);
  assert.equal((app.match(/window\.__notifAvatarRef = /g) || []).length, 1);
  // 带 charId 的那十几处一律靠它查，自己不许再写 avatarImage
  assert.equal((app.match(/iconRef: /g) || []).length, 2, "除了单聊和群那两处，别处不该自己递头像");
});

test("单聊递角色、群里递说话那位成员", () => {
  const i = app.indexOf('title: char.name + " 发来消息"');
  assert.ok(i > 0);
  assert.match(app.slice(i, i + 300), /iconRef: char\.avatarImage/);
  const g = app.indexOf("if (window.Notify && window.Notify.groupBubble)");
  assert.ok(g > 0);
  assert.match(app.slice(g, g + 900), /iconRef: chAnonName\(group, groupChatsRef\.current\[groupId\], spk\.id, spk\.name\) === spk\.name \? spk\.avatarImage : ""/,
    "群里挂的不是说话那位的头像，或者树洞里连脸也一起遮了没做到");
});

test("家里壳：data: 落成临时文件再挂成附件，挂不上也要把通知发出去", () => {
  const i = swift.indexOf('if let icon = d["icon"] as? String');
  assert.ok(i > 0, "壳那头没接头像");
  const seg = swift.slice(i, i + 700);
  assert.match(seg, /UNNotificationAttachment\(identifier: "avatar"/);
  assert.match(seg, /c\.attachments = \[att\]/);
  assert.match(seg, /try\? bytes\.write\(to: url\)/, "写文件没兜住，坏图会让整条通知发不出去");
  assert.ok(i < swift.indexOf("center.add(UNNotificationRequest("), "挂晚了，附件没进这条通知");
});

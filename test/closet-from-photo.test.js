// 衣柜传照片认衣服（群友 2026-12-04）：两个衣柜共用一份，只填格子不直接挂
const fs = require("fs"), assert = require("assert");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), ui = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8");
assert(/window\.__closetFromPhoto = async file =>/.test(app));
const i = app.indexOf("window.__closetFromPhoto = async file =>"); const body = app.slice(i, app.indexOf("\n  };\n", i));
assert(/imageDataUrls: \[img\]/.test(body) && /resizeImageFile\(file, 1024/.test(body), "缩一下再交给能读图的线路");
assert(/logLabel: "衣柜·看图认衣服"/.test(body), "调用记录里看得出是干嘛的");
assert(!/onAdd|onClosetHang|saveCloset/.test(body), "只认不挂");
assert(/h\(ClosetPhotoPick, \{ wk: "closetphoto", onGot: r => \{ if \(r\.occasion\) setOcc/.test(ui), "你的衣柜");
assert(/h\(ClosetPhotoPick, \{ wk: "carryclosetphoto", onGot: r => setHang\(/.test(ui), "他的衣柜");
assert(/h\(FilePick, \{ onChange: pick/.test(ui), "用 FilePick（真手指点在 input 上）");
for (const k of ["closetphoto", "carryclosetphoto"]) assert(fs.readFileSync(__dirname + "/../js/theme-studio.js", "utf8").includes('"' + k + '"'), k + " 要登记");
console.log("ok");

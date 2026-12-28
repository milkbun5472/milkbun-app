// 近在指尖转正（她 2026-12-28）：源文件还是 造物集作品/近在指尖.html，改完跑一下这个，写进 js/fingertip-app.js 再发版。
import fs from "node:fs"; import path from "node:path"; import { fileURLToPath } from "node:url";
const R = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
export const wrap = html => "// 这份是照 造物集作品/近在指尖.html 写出来的，别直接改：改那份，再跑 node scripts/build-fingertip.mjs\nwindow.FINGERTIP_HTML = " + JSON.stringify(html).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029") + ";\n";
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { fs.writeFileSync(path.join(R, "js/fingertip-app.js"), wrap(fs.readFileSync(path.join(R, "造物集作品/近在指尖.html"), "utf8"))); console.log("写好了 js/fingertip-app.js"); }

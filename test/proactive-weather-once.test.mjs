// 天气由头一天只给同一个人用一回；主动开场记整轮
import { readFileSync } from "node:fs"; import assert from "node:assert/strict";
const app = readFileSync(new URL("../js/app.js", import.meta.url), "utf8");
assert.match(app, /const wxWhoToday = \(\) =>/);
assert.match(app, /if \(wxWhoToday\(\)\.includes\(c\.id\)\) continue;/);
assert.match(app, /!wxWhoToday\(\)\.includes\(c\.id\) && !laneBusy/);
// 2026-12-14 起两路都经 wxMark 记这一笔（顺带记谁上回发了她这边的天气卡，好轮着来）
assert.equal((app.match(/saveJSON\("x_wxWhoDay"/g) || []).length, 1);
assert.equal((app.match(/wxMark\(c\.id, (true|false)\)/g) || []).length, 2);
assert.match(app, /\(_sa\[a2\.id\] \|\| 0\) - \(_sa\[b2\.id\] \|\| 0\)/, "最久没发过的先来");
assert.match(app, /\.join\(" \/ "\)\.slice\(0, 90\);/);
console.log("proactive weather once ok");

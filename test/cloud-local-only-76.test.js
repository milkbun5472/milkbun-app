const test = require("node:test"); const assert = require("node:assert");
const S = require("fs").readFileSync(__dirname + "/../js/cloud.js", "utf8");
test("撤销历史、联机当庄的对局存档不进云端备份", () => {
  assert.match(S, /const LOCAL_ONLY = \{ x_neteaseCookie: 1, x_assistUndo: 1, x_look_hist: 1, x_netGameHost: 1, x_transCache: 1 \}/);
  assert.match(S, /!LOCAL_ONLY\[k\] && !MAKER_KEY\(k\) && !\(tableMemoryMode\(\) && k === "x_memLib"\)\)\s*\n\s*\.forEach/);
  assert.match(S, /if \(v != null && !LOCAL_ONLY\[k\]/);
});
test("50 MB 只挡她那台 VPS，自己的 Supabase 不挡", () => {
  assert.match(S, /if \(mb > 50 && \/yanqiu-vps\/\.test\(String\(\(client && client\.supabaseUrl\) \|\| VPS_SUPABASE_URL\)\)\) throw/);
});

// 2026-11-29 她苹果壳：开屏→加载中→闪一下回开屏，进不去；每开一次还拿云端那份盖本机一回。
// 病根：v90.389 把 x_characters 等名单键搬进了大仓库（engine.js 的 ROSTER_KEYS），
//       而 cloud.js 的 localMeaningful() 还在 localStorage.getItem("x_characters")——
//       永远拿到 null → 永远判「这台手机没有角色」：autoPush 停摆、autoPull 当成全新设备，
//       pull+apply+reload 死循环。读的那一头必须跟写的那一头同一个仓库。
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs");
const dir = __dirname + "/../js/";
const engine = fs.readFileSync(dir + "engine.js", "utf8");

const ROSTER = /const ROSTER_KEYS = \[([^\]]+)\]/.exec(engine);
assert.ok(ROSTER, "engine.js 里找不到 ROSTER_KEYS");
const KEYS = ROSTER[1].match(/x_\w+/g);

test("名单键确实住在大仓库里", () => {
  assert.ok(KEYS.includes("x_characters"));
  const i = engine.indexOf("const DURABLE_TEXT_KEYS"), j = engine.indexOf("]", i);
  assert.ok(i > 0 && engine.slice(i, j).includes("...ROSTER_KEYS"), "ROSTER_KEYS 没进 DURABLE_TEXT_KEYS");
});

test("全库没有人再拿 localStorage 直接读名单键", () => {
  const bad = [];
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith(".js"))) {
    const src = fs.readFileSync(dir + f, "utf8");
    for (const k of KEYS) {
      // 注释里提一句不算，只认真的取值
      const re = new RegExp('localStorage\\.getItem\\("' + k + '"', "g");
      src.split("\n").forEach((line, n) => {
        if (re.test(line) && !/^\s*(\/\/|\*)/.test(line)) bad.push(f + ":" + (n + 1) + " " + k);
      });
    }
  }
  assert.deepEqual(bad, [], "这几处读的仓库跟写的那头对不上：\n" + bad.join("\n"));
});

test("localMeaningful 走 loadJSON", () => {
  const cloud = fs.readFileSync(dir + "cloud.js", "utf8");
  const i = cloud.indexOf("localMeaningful() {"), j = cloud.indexOf("},", i);
  assert.ok(i > 0 && j > i, "抠不出 localMeaningful");
  assert.match(cloud.slice(i, j), /loadJSON\("x_characters"/);
});

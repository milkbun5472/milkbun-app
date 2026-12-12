// 存长图：擦掉声音标签和停顿记号，带上译文（群里 2026-12-08 截图）
const fs = require("fs"); const assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/chat-longshot.js", "utf8");
const g = { showClean: t => String(t).replace(/<#[\d.]+#>/g, "").replace(/\((chuckle)\)\s*/g, "").trim(), transCacheGet: () => null };
const api = {}; new Function("window", s.replace("})(window)", "})(window)").replace(/\}\)\(typeof window[^\n]*$/, "})(window)"))(Object.assign(g, {}));
const shape = g.ChatLongShot.shape;
const r = shape({ role: "assistant", kind: "voice", content: "(chuckle) しゃあないなぁ。<#0.4#> ほら", zh: "真拿你没办法。<#0.4#> 喏" });
assert.ok(!/<#|chuckle/.test(r.text), r.text);
assert.ok(r.zh && !/<#/.test(r.zh), r.zh);
assert.strictEqual(shape({ role: "user", content: "睡不着" }).zh, "");
console.log("ok");
// 表情存的是 iv_ 引用、内存里没有时去本机图库现取；实在画不出写出关键词（群里 2026-12-08 长图只剩「[表情]」）
assert.ok(s.includes("g.imgVaultFetchBlob(src)"));
assert.strictEqual(shape({ role: "assistant", kind: "emote", url: "iv_x", keyword: "抱抱" }).alt, "[表情] 抱抱");

const assert = require("node:assert/strict"), fs = require("fs");
const eng = fs.readFileSync("js/engine.js", "utf8");
const F = new Function("bracketBilingual", eng.slice(eng.indexOf("function splitBilingual"), eng.indexOf("// 模型把中译另起了一行")) + ";return splitBilingual;")(null);
const r = F("刚在群里跟他们吵得那么起劲，转头私聊就三个词打发我？Lisa你糊弄鬼呢！ | Tu te fous vraiment de moi là… C'est mort, tu dors pas !");
assert.equal(r.text, "Tu te fous vraiment de moi là… C'est mort, tu dors pas !");
assert.match(r.zh, /^刚在群里/);
assert.equal(F("hello world 你好 | bonjour"), null, "字母比汉字多的不当中文，不乱换");
console.log("ok bilingual-reversed-with-name");

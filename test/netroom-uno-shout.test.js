const fs = require("fs"), assert = require("assert");
const c = fs.readFileSync(__dirname + "/../js/netroom-cards.js", "utf8");
assert(/a\.uno = mv\.uno === true;/.test(c), "照这一手带的");
assert(!/a\.uno = st\.players\[i\]\.hand\.length === 2/.test(c), "不再一律当喊过");
assert(/"data-wk": "nrunoshout"/.test(c) && /kind: "play", uid: c\.uid, color, uno \}/.test(c));
assert(/mv\.uno && Math\.random\(\) < Math\.max\(\.08, s0\)/.test(c), "替打的偶尔忘喊");
console.log("ok");

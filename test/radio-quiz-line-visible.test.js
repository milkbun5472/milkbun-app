// 电台出题时上面的台词不被挤没（她 2026-12-07）
const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/radio.js", "utf8");
assert(/flip \? back : h\("div", \{ style: \{ margin: "auto 0", width: "100%" \} \}, face\)/.test(s));
assert(!/justifyContent: flip \? "flex-start" : "center"/.test(s));
assert(/"radioquizwrap", style: \{ flexShrink: 0, padding: "0 30px", maxHeight: "46%", overflowY: "auto" \}/.test(s));
console.log("ok radio-quiz-line-visible");

const fs = require("fs"), assert = require("assert");
const u = fs.readFileSync(__dirname + "/../js/theme-studio-ui.js", "utf8");
assert(/const \[whole, setWhole\] = useState\(true\);/.test(u), "默认整套换");
assert(/W && !has\.wall \? "" : undefined/.test(u) && /W && !has\.bubble \? \{\} : null/.test(u) && /has\.icons \? \{\} : \{ icons: blank\.icons/.test(u));
assert(/"data-wk": "themewhole"/.test(u));
console.log("ok");

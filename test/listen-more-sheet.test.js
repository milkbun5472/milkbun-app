const fs = require("fs"), assert = require("assert");
const s = fs.readFileSync(__dirname + "/../js/screens-ui.js", "utf8");
assert(/const LISTEN_PIN_DEFAULT = \["fav", "lyric", "talk"\]/.test(s), "默认外面只留三个");
assert(/"data-wk": "listenmore"/.test(s) && /"data-wk": "listenmorepin"/.test(s), "「⋯」单子，每项能放外面");
assert(/!pins\.includes\("cover"\) \? null/.test(s) && /pins\.includes\("coverall"\)/.test(s), "封面那俩也能收进去");
assert(/saveJSON\("x_listenPins", n\)/.test(s), "选了记住");
console.log("ok");

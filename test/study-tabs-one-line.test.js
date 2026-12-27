const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs");
const st = fs.readFileSync(__dirname + "/../js/study.js", "utf8");
test("一起学顶上六张标签只占一行，字号跟着那一排的宽缩", () => {
  const i = st.indexOf('"data-wk": "studytab"'), seg = st.slice(i, i + 700);
  assert.match(seg, /flex: "1 1 auto", whiteSpace: "nowrap"/);
  assert.match(seg, /fontSize: "min\(calc\(12\.5px \* var\(--app-fs, 1\)\), 3\.4" \+ STUDY_TAB_UNIT/);
  assert.match(st.slice(i - 900, i), /containerType: "inline-size"/);
});
test("「今天」用主题色本身，不转色相", () => assert.match(st, /const STUDY_MODE_TURN = \{ today: 0, teach: 0,/));

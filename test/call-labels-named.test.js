// 每一次调用在「调用记录」里都要有名字（她 2026-11-21「你自己去查其他没名字的调用」）：
//   没 logFrom/logLabel/tag/use、所在函数也不在 CALL_FN_LABEL、文件也不在 CALL_FILE_LABEL 的，就会显示成「其他·提示词开头几个字」。
//   新加调用：给它起个名（CALL_FN_LABEL 加一行，或调用处带 logFrom）。
const test = require("node:test"); const assert = require("node:assert"); const fs = require("fs"); const path = require("path");
process.chdir(path.join(__dirname, ".."));
test("没有不知道叫什么的调用", () => {
const eng=fs.readFileSync("js/engine.js","utf8");
const MAP=JSON.parse(eng.match(/const CALL_FN_LABEL = Object\.freeze\((\{[^\n]*\})\)/)[1]);
const FMAP=JSON.parse(eng.match(/const CALL_FILE_LABEL = Object\.freeze\((\{[^\n]*\})\)/)[1]);
const SKIP=(eng.match(/const CALL_SKIP_FN = [^\n]*/)||[""])[0];
const res={};
for(const file of fs.readdirSync("js").filter(f=>f.endsWith(".js"))){
 if(FMAP[file.replace(".js","")]) continue;
 const L=fs.readFileSync("js/"+file,"utf8").split("\n");
 L.forEach((ln,i)=>{ if(/^\s*\/\//.test(ln))return; if(!/\b(runProbe|runProbeRetry|callAI)\(/.test(ln)||/function (runProbe|runProbeRetry|callAI)\b/.test(ln))return;
  const win=L.slice(i,i+10).join(" "); if(/logFrom|logLabel|\btag:|\buse:/.test(win))return;
  const re=file==="app.js"?/^  (?:const|let|async function|function) ([\w$]+)/:/^(?:async function|function|const|let) ([\w$]+)/;
  let name="?";for(let j=i;j>=0;j--){const mm=L[j].match(re);if(mm){name=mm[1];break;}}
  if(MAP[name]||SKIP.includes('"'+name+'"'))return;
  (res[file+":"+name]=res[file+":"+name]||[]).push(i+1);});
}
assert.deepStrictEqual(Object.keys(res).map(k => k + " " + res[k].join(",")), [], "这些调用在调用记录里没名字");
});

test("调用处带的英文 tag 都翻得出中文（不然调用记录里只剩「其他」）", () => {
  const eng = fs.readFileSync("js/engine.js", "utf8");
  const TAGS = eng.match(/const CALL_TAG_LABEL = Object\.freeze\(\{([^\n]*)\}\)/)[1];
  const miss = [];
  for (const file of fs.readdirSync("js").filter(f => f.endsWith(".js"))) {
    const L = fs.readFileSync("js/" + file, "utf8").split("\n");
    L.forEach((ln, i) => { if (!/\b(runProbe|runProbeRetry|callAI)\(/.test(ln)) return;
      const win = L.slice(i, i + 4).join(" "), m = win.match(/\btag: *"([A-Za-z][\w-]*)"/);
      if (m && !new RegExp("[\\s{,\"]" + m[1].replace(/-/g, "\\-") + "\"?\\s*:").test(TAGS)) miss.push(file + ":" + (i + 1) + " " + m[1]); });
  }
  assert.deepStrictEqual(miss, []);
});
test("认不出名字时不拿「$r」这种看不懂的函数名充数", () => {
  const eng = fs.readFileSync("js/engine.js", "utf8");
  const fn = new Function(eng.slice(eng.indexOf("const CALL_SKIP_FN"), eng.indexOf("function callerLabelOf")) + "; return callerFnOf;")();
  assert.strictEqual(fn("Error\n    at $r (https://x/js/app.js:1:1)\n    at genThing (https://x/js/app.js:2:2)"), "genThing");
});
// 她 2026-12-01 截图「其他·别再留同一句话，换个说法也算…」：认不出是谁叫的时，起名跳过【】打头的整行和「· 」那几条料
test("兜底起名不从递过去的料里抠", () => {
  const eng = fs.readFileSync("js/engine.js", "utf8");
  assert.match(eng, /filter\(l => !\/\^\\s\*【\/\.test\(l\) && !\/\^\\s\*\[·•\\-\]\\s\/\.test\(l\)\)/);
  assert.match(fs.readFileSync("js/app.js", "utf8"), /logLabel: "情侣空间·悄悄话"/);
});
// 她 2026-12-01「要」：iPhone 上调用栈认不出是谁叫的，所有调用都在调用处自己报名字（logFrom/logLabel/tag/use），
//   不再靠「所在函数在 CALL_FN_LABEL 里」——那张表只在电脑上灵。转手的包装（runProbeRetry）除外：名字跟着叫它的人走
test("每一处调用都在调用处自己报名字", () => {
  const res = [];
  for (const file of fs.readdirSync("js").filter(f => f.endsWith(".js"))) {
    const L = fs.readFileSync("js/" + file, "utf8").split("\n");
    L.forEach((ln, i) => { if (/^\s*\/\//.test(ln)) return; if (!/\b(runProbe|runProbeRetry|callAI)\(/.test(ln) || /function (runProbe|runProbeRetry|callAI)\b/.test(ln)) return;
      // 提示词长、选项写在十几行之后的也算（看到下一处调用为止）
      let j = i + 1; while (j < L.length && j < i + 60 && !/\b(runProbe|runProbeRetry|callAI)\(/.test(L[j])) j++;
      if (/logFrom|logLabel|\btag:|\buse:/.test(L.slice(i, j).join(" "))) return;
      res.push(file + ":" + (i + 1)); });
  }
  assert.deepStrictEqual(res, [], "这几处没自己报名字：选项里加 logFrom: \"功能·哪一步\"");
});

// 每一处调模型的地方都得叫得出名字（她 2026-12-08「你就不能认真扫一遍」）：没写 logLabel/tag、所在函数又不在 CALL_FN_LABEL、文件也不在 CALL_FILE_LABEL 的，记账就只能落「其它」
process.chdir(__dirname + "/..");
const fs=require('fs');const e=fs.readFileSync('js/engine.js','utf8');
const FN=eval('('+e.match(/const CALL_FN_LABEL = Object\.freeze\((\{[^\n]*\})\);/)[1]+')');
const fl=e.match(/const CALL_FILE_LABEL = Object\.freeze\((\{[^\n]*\})\);/);const FILE=fl?eval('('+fl[1]+')'):{};
const out=[];
for(const f of fs.readdirSync('js').filter(x=>x.endsWith('.js'))){
 const s=fs.readFileSync('js/'+f,'utf8'); const base=f.replace('.js','');
 if(FILE[base]) continue;
 const re=/\b(callAI|runProbe|runProbeRetry|callAIJSON|probeOnce)\(/g;let m;
 while((m=re.exec(s))){ const i=m.index; if(/function\s+$/.test(s.slice(i-10,i))) continue;
  // arg text: balance parens
  let d=0,j=i+m[1].length; for(;j<s.length;j++){const c=s[j]; if(c==='(')d++; else if(c===')'){d--; if(!d)break;}}
  const args=s.slice(i,j); if(/logLabel|\btag\s*:|logFrom|\buse\s*:/.test(args)) continue;
  // enclosing named function: scan back for nearest decl
  const before=s.slice(0,i); const decls=[...before.matchAll(/(?:function\s+([\w$]+)\s*\(|(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s*)?(?:function\b|\([^)]*\)\s*=>|[\w$]+\s*=>)|\b([\w$]+)\s*:\s*(?:async\s*)?function\b|(?:^|\n)\s*(?:async\s+)?([\w$]+)\s*\([^)]*\)\s*\{)/g)];
  let name=''; for(let k=decls.length-1;k>=0;k--){const n=decls[k][1]||decls[k][2]||decls[k][3]||decls[k][4]; if(n&&!['if','for','while','switch','catch','return'].includes(n)){name=n;break;}}
  if(FN[name]) continue;
  out.push(f+':'+(before.split('\n').length)+' '+m[1]+' in '+name);
 }}

const bad = out.filter(x => !/^app\.js:\d+ runProbe in shuaCities$/.test(x));   // 那一行是注释里的字，不是调用
require("assert").deepStrictEqual(bad, [], "这几处调模型没名字，加 logLabel 或者把函数名记进 CALL_FN_LABEL：\n" + bad.join("\n"));
console.log("ok");

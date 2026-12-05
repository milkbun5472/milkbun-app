// 按 App 单独指定线路：调用记录上写着「某 App·…」的，一律认得出是哪个 App（她转来群友 2026-12-05：邮票册设了单独 API，写卡还是走主模型——那几枪记的是「邮票册·写剧情」，表里只认「集邮」）
const assert = require("assert");
const fs=require("fs"),src=fs.readFileSync("js/engine.js","utf8");
const a=src.slice(src.indexOf("const APP_ROUTE_APPS"),src.indexOf("function appRouteSwap"));
const APPS=eval("(()=>{"+a.replace("const APP_ROUTE_APPS","var APP_ROUTE_APPS")+";return [APP_ROUTE_APPS,appRouteKeyOf]})()");
const [A,key]=APPS;const miss=[];const labels=new Set();
for(const f of fs.readdirSync("js").filter(f=>f.endsWith(".js"))){const s=fs.readFileSync("js/"+f,"utf8");for(const m of s.matchAll(/(?:logFrom|logLabel): *"([^"]+)"/g))labels.add(m[1]);}
const t=src.match(/const CALL_TAG_LABEL = Object\.freeze\((\{[^\n]*?\})\);/);if(t)for(const v of Object.values(eval("("+t[1]+")")))labels.add(v);
const fl=src.match(/const CALL_FN_LABEL = Object\.freeze\((\{[^\n]*?\})\);/);if(fl)for(const v of Object.values(JSON.parse(fl[1])))labels.add(v);
for(const l of labels){const z=A.find(x=>l.indexOf(x.zh)===0||l.indexOf(x.zh.split(/[、与和／]/)[0])===0);if(z&&!key(l))miss.push(l+" -> "+z.key);}
assert.deepStrictEqual(miss, [], "这些调用认不出是哪个 App，单独指定的线路对它们不生效");
assert.strictEqual(key("邮票册·写剧情"), "stamps");
console.log("ok");

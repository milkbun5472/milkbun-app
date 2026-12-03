const fs=require("fs"),assert=require("assert");
const src=fs.readFileSync(__dirname+"/../js/shua.js","utf8");
const f=new Function(src.slice(src.lastIndexOf("function shuaTagsLeft"))+";return shuaTagsLeft")();
assert.deepStrictEqual(f({caption:"公司什么时候爆炸 #炸了公司 #求退休",tags:["炸了公司","求退休"]}),[]);
assert.deepStrictEqual(f({caption:"hi",tags:["a","#a","b"]}),["a","b"]);
assert(/shuaTagsLeft\(v\)\.map\(x => "#" \+ x\)/.test(src));
console.log("ok");

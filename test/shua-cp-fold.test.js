const fs=require("fs"),assert=require("assert");
const s=fs.readFileSync(__dirname+"/../js/shua.js","utf8");
assert(/const \[cpOpen, setCpOpen\] = useState\(false\)/.test(s));
assert(/togetherIds\.length > 2 && !cpOpen \? togetherIds\.filter\(id => id === cpId/.test(s));
assert(fs.readFileSync(__dirname+"/../js/theme-studio.js","utf8").includes('"shuacpfold"'));
console.log("ok");

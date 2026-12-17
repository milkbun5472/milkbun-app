const fs=require("fs"),assert=require("assert");const e=fs.readFileSync(__dirname+"/../js/engine.js","utf8");assert(/【回复用的语言】回复一律用" \+ _bl/.test(e),"本体模式也带上档案里选的语言");console.log("ok");

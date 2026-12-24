const test=require("node:test"),assert=require("node:assert"),fs=require("fs");
const R=f=>fs.readFileSync(__dirname+"/../js/"+f,"utf8");
const m=R("maker.js"),a=R("app.js"),c=R("components.js"),gf=R("gen-frame.js");
test("app 能留近况、读聊天、排TA来找",()=>{for(const k of["status","chat","ping","unping"]){assert.ok(m.includes("      "+k+": async"),k);assert.ok(gf.includes(k+":function"),k);assert.ok(m.includes("qiu."+k+"("),k);}});
test("近况走世界书同一道门，所有 loreText 都吃得到",()=>{assert.ok(a.includes("const loreLive"));assert.ok(!/loreText\(loreRef\.current/.test(a));});
test("读聊天先问、ping 先问",()=>{assert.ok(/chat: async[\s\S]{0,900}requestAppConfirm/.test(m));assert.ok(/ping: async[\s\S]{0,900}requestAppConfirm/.test(m));});
test("聊天＋面板有造物集，返回回聊天",()=>{assert.ok(c.includes('["maker", "造物集", "maker"]'));assert.ok(a.includes("onOpenMaker:"));assert.ok(a.includes('setScreen(f ? (f[0] === "@" ? f.slice(1) : "thread") : "home")'));});
test("到点让TA发消息、跟邀请卡、卡能打开",()=>{assert.ok(a.includes('remind: { src: "maker"'));assert.ok(a.includes('opts.remind.src === "maker"'));assert.ok(c.includes("makeropen"));assert.ok(a.includes('addEventListener("makeropen"'));});
test("删 app 连排着的一起扔",()=>{assert.ok(/function delApp\(id\) \{[^\n]*dropPings\(id\)/.test(m));});

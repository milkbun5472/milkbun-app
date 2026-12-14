// 中途换线路，后台排着的那几位也要走新的（群友 2026-12-08：七点换成一枝春，七点半的日记还走眠眠）
//   后台一个人一个人排着写，整串用的是开跑那一刻的函数——选路函数要读 ref 里此刻的设置，不读闭包里的旧值
const assert = require("assert"), fs = require("fs"), path = require("path");
const app = fs.readFileSync(path.join(__dirname, "..", "js", "app.js"), "utf8");
assert.ok(/routeLiveRef\.current = \{ apiProfiles, active, offlineActive, chatSettings, groupSettings \};/.test(app), "每次渲染放最新的");
assert.ok(/const apiFor = id => \{ const L = routeLiveRef\.current;/.test(app), "专线→线上读此刻的");
assert.ok(/const offlineApiFor = id => \{ const L = routeLiveRef\.current/.test(app), "专线→线下读此刻的");
assert.ok(/const groupApiFor = gid => \{ const L = routeLiveRef\.current;/.test(app) && /const groupOfflineApiFor = gid => \{ const L = routeLiveRef\.current/.test(app), "群的两条也是");
// 模拟：开跑那一刻拿到的函数，中途换线路后再调用，拿到的是新线路
const L = { current: { apiProfiles: [{ id: "a" }, { id: "b" }], offlineActive: { id: "a" }, chatSettings: {} } };
const pickRouteLive = (id, fb) => (id && L.current.apiProfiles.find(p => p.id === id)) || fb || null;
const OFFLINE_ROUTE_GLOBAL = "__g";
const routeLiveRef = L;
const offlineApiFor = eval("(" + app.match(/const offlineApiFor = (id => \{[^\n]*\});/)[1] + ")");
assert.strictEqual(offlineApiFor("c1").id, "a");
L.current = { ...L.current, offlineActive: { id: "b" } };
assert.strictEqual(offlineApiFor("c1").id, "b", "同一个函数，中途换了线路就走新的");
console.log("ok");

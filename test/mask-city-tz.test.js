// 面具单独设现实里住哪座城、时区（群友 2026-12-04）
const fs = require("fs"), assert = require("assert");
const app = fs.readFileSync(__dirname + "/../js/app.js", "utf8"), eng = fs.readFileSync(__dirname + "/../js/engine.js", "utf8"), comp = fs.readFileSync(__dirname + "/../js/components.js", "utf8");
assert(/city: mCity\.trim\(\)\.slice\(0, 30\), tz: mTz === "" \? "" : mTz/.test(comp), "面具存城市和时区");
assert(/"data-wk": "maskcity"/.test(comp) && /"data-wk": "masktz"/.test(comp));
// 选了架空世界就不看城市
const i = app.indexOf("const maskCityOf = charId =>"); const f = new Function("profileFor", "return " + app.slice(i + "const maskCityOf = ".length, app.indexOf(";\n", i)))((id) => ({ a: { city: "东京" }, b: { city: "东京", geoRealm: "w1" }, c: { city: " ", geoRealm: "real" } })[id]);
assert.equal(f("a"), "东京"); assert.equal(f("b"), "", "架空世界的不报现实城市"); assert.equal(f("c"), "");
assert(/const myRealm = charId => \{ const mc = maskCityOf\(charId\); if \(mc\) \{/.test(app) && /: \{ label: mc \}, maskCity: true \}; \}/.test(app), "「她在哪」唯一出口先看面具城市");
// 时区：开了虚拟钟走钟，没开才按面具时区
const k = eng.indexOf("if (vclockCfg()) timeBlock.push(\"【当前真实时间】\""), j = eng.indexOf("profile.tz !== undefined", k);
assert(k > 0 && j > k && j - k < 600, "时区那条排在虚拟钟之后");
const now = new Date(Date.UTC(2026, 11, 4, 3, 0)); // UTC 03:00 → 东京 12:00
const s = new Date(now.getTime() + 9 * 3600000).toLocaleString("zh-CN", { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
assert.equal(s, "12:00");
// 城市查坐标，天气照这座城（她 2026-12-04「为啥没天气」）
assert(/onBlur: lookCity/.test(comp) && /geoSearch\(q\)\.then/.test(comp), "离开输入框时用公共 geoSearch 查坐标");
assert(/cityGeo: mCity\.trim\(\) && mGeo && mGeo\.q === mCity\.trim\(\) && !mGeo\.none/.test(comp), "查到且对得上城市名才存");
assert(/\{ label: mc, lat: g\.lat, lng: g\.lng \}/.test(app), "myRealm 带上坐标，realGeo／天气就有了");
assert(/const g = \(_mr && _mr\.geo && typeof _mr\.geo\.lat === "number" \? _mr\.geo : null\) \|\| loadJSON\("x_geo"/.test(app), "天气卡也先看面具那座城");
// 群也接上（她 2026-12-04「群也接一下」）：群聊线上、群通话、群线下都照群戴的那张面具
assert.equal((app.match(/herLocalStr\(meOfGroup\((groupId|cur\.groupId)\)/g) || []).length, 4, "群聊线上、群通话两处（各两分支）");
assert(/herTz: maskTzNum\(meOfGroup\(group\.id\)\), herPlace: herPlaceNote\(meOfGroup\(group\.id\)\)/.test(app), "群线下递过去");
assert(/typeof ctx\.herTz === "number" \? new Date\(now\.getTime\(\) \+ ctx\.herTz \* 3600000\)/.test(eng), "群线下按群那张面具的时区报");
const h1 = app.indexOf("const maskTzNum = m =>"); const fns = new Function(app.slice(h1, app.indexOf("\n  const meOfGroup", h1)) + "; return { maskTzNum, herPlaceNote };")();
assert.equal(fns.maskTzNum({ tz: "9" }), 9); assert.equal(fns.maskTzNum({ tz: "" }), null); assert.equal(fns.maskTzNum({}), null);
assert.equal(fns.herPlaceNote({ city: "东京", tz: "9" }), "（她在东京，那边的时间）"); assert.equal(fns.herPlaceNote({ city: "东京", geoRealm: "w1" }), "", "架空世界不报现实城市");
console.log("ok");

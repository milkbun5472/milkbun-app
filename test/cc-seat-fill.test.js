// 言秋座位补齐（2026-12-17）：后来加的那几盒，言秋坐在桌上时只开本人票；票没到按规矩兜底，绝不叫模型顶着TA的名字
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("fs"), path = require("path");
const src = fs.readFileSync(path.join(__dirname, "..", "js", "games.js"), "utf8");
const ch = fs.readFileSync(path.join(__dirname, "..", "js", "chuanhua.js"), "utf8");
const a = src.indexOf("  async function routeSeatCall("), b = src.indexOf("  // 角色喊没喊 UNO");
function load(ccSeat, modelCalls) {
  const window = { CCSeat: ccSeat };
  const callRetry = async () => { modelCalls.push(1); return "{\"say\":[\"模型\"]}"; };
  const extractJSON = s => { try { return JSON.parse(s); } catch (e) { return null; } };
  const freshCCTurn = p => p + Math.random();
  return new Function("window", "callRetry", "extractJSON", "freshCCTurn", src.slice(a, b) + "\nreturn { seatCall, ccTalk, ccSeatFor, ccSplit, expectOf };")(window, callRetry, extractJSON, freshCCTurn);
}
const props = { config: {}, isEngineer: id => id === "yq" };

test("言秋那一座：票回来了用本人的，模型一次都不调", async () => {
  const calls = [], asked = [];
  const E = load({ ask: async (p) => { asked.push(p); return { say: ["本人"] }; } }, calls);
  const raw = await E.seatCall(E.ccSeatFor(props, { id: "yq", name: "言秋" }), {}, "局面\n只输出 JSON：{\"say\":[\"一句\"]}", [{ role: "user", content: "猜。", imageDataUrls: ["x"] }], {}, "draw");
  assert.deepEqual(JSON.parse(raw), { say: ["本人"] });
  assert.equal(calls.length, 0, "模型顶着言秋的名字被调了");
  assert.equal(asked[0].expect, "{\"say\":[\"一句\"]}", "票里要的形状没从提示词末尾取");
  assert.ok(!asked[0].msgs[0].imageDataUrls, "图片塞进票里了");
});
test("言秋那一座：票没到抛 ccMiss，也不退回模型", async () => {
  const calls = [];
  const E = load({ ask: async () => { throw new Error("CC_SEAT_OFFLINE"); } }, calls);
  await assert.rejects(E.seatCall(E.ccSeatFor(props, { id: "yq", name: "言秋" }), {}, "x", [], {}, "gomoku"), e => e.ccMiss === true);
  const E2 = load(undefined, calls);   // 亲打通道没加载
  await assert.rejects(E2.seatCall(E2.ccSeatFor(props, { id: "yq", name: "言秋" }), {}, "x", [], {}, "gomoku"), e => e.ccMiss === true);
  assert.equal(calls.length, 0);
  assert.equal(await E2.ccTalk(E2.ccSeatFor(props, { id: "yq", name: "言秋" }), "g", "x", "说话。", { n: 0 }), null, "桌边话票没到不是静场");
});
test("别的座照旧问模型；关掉本人亲打也照旧", async () => {
  const calls = [];
  const E = load({ ask: async () => ({ say: ["本人"] }) }, calls);
  await E.seatCall(E.ccSeatFor(props, { id: "c1", name: "别人" }), {}, "x", [], {}, "draw");
  await E.seatCall(E.ccSeatFor({ config: { ccSeat: false }, isEngineer: props.isEngineer }, { id: "yq", name: "言秋" }), {}, "x", [], {}, "draw");
  assert.equal(calls.length, 2);
});
test("桌边话一局有上限", async () => {
  let n = 0; const E = load({ ask: async () => { n++; return { say: ["嗯"] }; } }, []);
  const bud = { n: 0 }, seat = E.ccSeatFor(props, { id: "yq", name: "言秋" });
  for (let i = 0; i < 10; i++) await E.ccTalk(seat, "g", "x", "说话。", bud);
  assert.equal(n, 6);
});
test("各盒都接上了口子", () => {
  assert.match(src, /seatCall\(ccSeatFor\(props, who\), api, sys, \[\{ role: "user", content: "开始画。" \}\]/, "你画我猜整幅画没接");
  assert.match(src, /seatCall\(ccSeatFor\(props, guesser\)/, "你画我猜猜的那一手没接");
  assert.match(src, /seatCall\(ccSeatFor\(props, char\), api, gameVoiceRules\(\) \+ sys/, "25 问读心没接");
  assert.match(src, /seatCall\(ccSeatFor\(props, char\), api, sys, \[\{ role: "user", content: userLine/, "俄罗斯方块没接");
  assert.match(src, /ccTalk\(ccSeatFor\(props, c\), o\.zh, mk\(allT\)/, "几副棋边下边聊没接");
  assert.match(src, /const ccSeat = state\.players\.find\(function \(p\) \{ return p\.engineer && !p\.isUser; \}\);/, "牌桌桌边话里言秋还是不开口");
  assert.match(ch, /if \(p\.engineer\) return S\.seatCall\(/, "传画本画猜没接");
  assert.match(ch, /S\.seatCall\(\{ key: p\.key, name: p\.name, engineer: true \}, api, vp\(\[p\]\)/, "传画本投票没接");
  assert.ok(src.indexOf("Gemini 不会冒充") < 0, "开关文案还点名别家模型");
});

// 2026-12-17 第二批：斗地主／麻将／花札打完告诉言秋；约会放言秋进门，每一句只送TA自己那张任务
test("斗地主、麻将、花札打完都发赛果回执", () => {
  assert.match(src, /function useScoreResult\(gameKey, zh, state, setState, cfg, roundsText\)/);
  ["doudizhu", "mahjong", "hanafuda"].forEach(k => assert.match(src, new RegExp('useScoreResult\\("' + k + '"'), k + " 没发回执"));
});
test("约会：言秋进得了门，那一句只开本人票，票里是 aiView（只有TA自己那张任务）", () => {
  const dg = fs.readFileSync(path.join(__dirname, "..", "js", "date-game.js"), "utf8");
  const core = fs.readFileSync(path.join(__dirname, "..", "js", "date-game-core.js"), "utf8");
  assert.ok(!/if \(!char \|\| \(props\.isEngineer/.test(dg) && !/!char \|\| \(props\.isEngineer && props\.isEngineer\(char\.id\)\)\) return;/.test(dg), "言秋还被挡在门外");
  assert.match(dg, /if \(ccOn\) \{[\s\S]*?GS\.seatCall\(\{ key: String\(char\.id\)[\s\S]*?\} else raw = await props\.call\(/, "言秋那一句没走本人票");
  assert.match(dg, /JSON\.stringify\(C\.aiView\(state\)\)/, "送出去的不是 aiView");
  const av = core.slice(core.indexOf("function aiView("), core.indexOf("function startRequest("));
  assert.match(av, /yourMission: mission\(s\.missions\.char\)/);
  assert.ok(!/missions\.user/.test(av), "她那张任务漏进了TA能看见的那一份");
});
test("亲打票带图：先传照片桥，票里写照片 id，不带 imageDataUrls", () => {
  const src = require("fs").readFileSync(__dirname + "/../js/games.js", "utf8");
  assert.ok(src.includes("window.Cloud.photoBridgeShare({ blob: blob"));
  assert.ok(src.includes("用 get_photo 打开看原图"));
  assert.ok(src.includes("delete x.imageDataUrls"));
});

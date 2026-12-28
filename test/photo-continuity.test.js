"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const app = fs.readFileSync(path.join(__dirname, "../js/app.js"), "utf8");

test("角色自拍会作为本人亲历事实回写单聊与群聊历史", () => {
  assert.match(app, /你在这里已经实际发出一张/);
  assert.match(app, /本人必须记得，不能马上重复发/);
  assert.match(app, /m\.kind === "selfie"/);
});

// 她 2026-12-28 选了全部取消：不再隔三轮才能发下一张，冷却恒为 false（接线照旧留着）
test("发图不再隔三轮：冷却恒为 false", () => {
  assert.match(app, /const photoCooldownState =/);
  assert.match(app, /return \{ cooling: false, explicitlyAsked, assistantTurns: turns\.size \};/);
  assert.match(app, /PHOTO_REQUEST_RE\.test/);
  assert.match(app, /if \(photoCooldown\.cooling\) \{ photoKind = null; photoScene = null; \}/);
  assert.match(app, /photoCooldownState\(gchat, spk\.id\)\.cooling/);
  assert.match(app, /const gFaceMembers = gSelfieMembers\.filter\(c => c\.appearance \|\| c\.refPhoto\);/);
});

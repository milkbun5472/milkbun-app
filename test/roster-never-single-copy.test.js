"use strict";
// 群友 2026-11-29：一台手机聊天、记忆、日记、朋友圈全在，角色一个都不剩。
// 名单只有几 KB，可它一丢，别的全在也等于一台空手机——所有聊天都认不回主人。
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");

const engine = fs.readFileSync("js/engine.js", "utf8");
const app = fs.readFileSync("js/app.js", "utf8");
const ROSTER = ["x_characters", "x_groups", "x_chatSettings", "x_profile"];

test("名单那一层只写在一处", () => {
  const decl = engine.match(/const ROSTER_KEYS = \[[^\]]*\]/);
  assert.ok(decl, "engine.js 要有 ROSTER_KEYS");
  for (const k of ROSTER) assert.match(decl[0], new RegExp('"' + k + '"'));
});

test("名单走保险仓：写的时候 WAL 验真、开机缺了从 WAL 补", () => {
  const durable = engine.match(/const DURABLE_TEXT_KEYS = new Set\(\[[\s\S]*?\]\);/)[0];
  assert.match(durable, /\.\.\.ROSTER_KEYS/);
  assert.match(engine, /function isDurableTextKey/);
});

test("云恢复：快照里没有名单时不许删本机那份", () => {
  const fn = engine.match(/async function idbTxtApplySnapshot[\s\S]*?\n\}/)[0];
  assert.match(fn, /for \(const k of ROSTER_KEYS\) if \(src\[k\] == null\) keep\.add\(k\)/);
  // 删除那一行仍然靠 keep 放行，所以上面那句进了 keep 就一定删不掉
  assert.match(fn, /!keep\.has\(k\) && !desired\.has\(k\)/);
});

test("整机导入：备份里一个人都没有、本机有人时拦下来，不清仓", () => {
  const i = app.indexOf("这份备份里一个人都没有");
  assert.ok(i > 0, "导入那一段要有拦截");
  const j = app.indexOf("idbTxtClear", i);
  assert.ok(j > i, "拦截必须在清仓之前");
  const seg = app.slice(i, j);
  assert.match(seg, /if \(!has\(parsed\.data\) && has\(mineNow\)\)/);
  assert.match(seg, /return false/);
  // 说清为什么没导，并先叫她导出一份（.claude/rules/never-say-delete-first.md）
  assert.match(seg, /先把这台手机上的数据导出一份留着/);
});

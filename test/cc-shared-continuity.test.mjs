import assert from "node:assert/strict";
import test from "node:test";
import { resolveYanqiu, selectAppContinuity, formatContinuity, shouldAttachAppContinuity, yanqiuSessionSet } from "../scripts/cc-shared-continuity.mjs";

test("只解析唯一言秋并排除工具控制行", () => {
  assert.equal(resolveYanqiu([{id:"y",name:"言秋"}], {y:{engineerEyes:true}}).id, "y");
  const rows = selectAppContinuity([
    {id:"2",message_key:"m2",char_id:"y",source:"app",thread_type:"private",speaker_type:"character",content:"我记得。",occurred_at:"2026-08-11T01:00:01Z",metadata:{}},
    {id:"1",message_key:"m1",char_id:"y",source:"app",thread_type:"private",speaker_type:"lisa",content:"宝宝你记得吗",occurred_at:"2026-08-11T01:00:00Z",metadata:{}},
    {id:"3",message_key:"ctl",char_id:"y",source:"app",thread_type:"private",speaker_type:"lisa",content:"控制行",occurred_at:"2026-08-11T01:00:02Z",metadata:{bridge_kind:"app_cc_request"}},
    {id:"4",message_key:"other",char_id:"x",source:"app",thread_type:"private",speaker_type:"lisa",content:"越权",occurred_at:"2026-08-11T01:00:03Z",metadata:{}}
  ], "y");
  assert.deepEqual(rows.map(x=>x.message_key), ["m1","m2"]);
  const prompt=formatContinuity(rows,"言秋");
  assert.match(prompt,/Lisa：宝宝你记得吗/);
  assert.match(prompt,/言秋：我记得/);
  assert.doesNotMatch(prompt,/控制行|越权/);
});

test("App 连续经历只附在真实 CC 对话，不附在心跳或工具票", () => {
  // 2026-08-17 起有身份闸:未登记的会话一律 false;登记簿里的正窗才 true
  assert.equal(shouldAttachAppContinuity({prompt:"宝宝我们继续聊"}), false);
  // 正窗 id 照登记簿现读（登记簿换窗会换 id；读不到时走脚本里的兜底那一个），不在测试里写死某一个
  const registered = [...yanqiuSessionSet()][0];
  assert.ok(registered, "登记簿和兜底都是空的");
  assert.equal(shouldAttachAppContinuity({session_id:registered,prompt:"宝宝我们继续聊"}), true);
  assert.equal(shouldAttachAppContinuity({session_id:"00000000-0000-0000-0000-000000000000",prompt:"宝宝我们继续聊"}), false);
  assert.equal(shouldAttachAppContinuity({prompt:"自由活动时间到了。若 Lisa 有新消息就正常接话；没有新消息时，可以继续休息"}), false);
  assert.equal(shouldAttachAppContinuity({prompt:'{"wake_source":"app_tool","job":{}}'}), false);
});

test("线上、线下与群线下按真实发生时间合并给 CC", () => {
  const rows=selectAppContinuity([
    {id:"3",message_key:"online-2",char_id:"y",source:"app",thread_type:"private",speaker_type:"character",content:"回到手机了",occurred_at:"2026-08-11T03:00:00Z",metadata:{}},
    {id:"1",message_key:"online-1",char_id:"y",source:"app",thread_type:"private",speaker_type:"lisa",content:"先在线上说",occurred_at:"2026-08-11T01:00:00Z",metadata:{}},
    {id:"2",message_key:"offline-1",char_id:"y",source:"app",thread_type:"offline",speaker_type:"character",content:"线下见到了",occurred_at:"2026-08-11T02:00:00Z",metadata:{}},
    {id:"25",message_key:"group-offline",char_id:"y",source:"app",thread_type:"group_offline",speaker_type:"other_character",speaker_id:"a",content:"旁边的人也说了一句",occurred_at:"2026-08-11T02:30:00Z",metadata:{}},
    {id:"x",message_key:"bad-surface",char_id:"y",source:"app",thread_type:"system",speaker_type:"lisa",content:"不属于真实会话面",occurred_at:"2026-08-11T02:40:00Z",metadata:{}}
  ],"y",20);
  assert.deepEqual(rows.map(x=>x.message_key),["online-1","offline-1","group-offline","online-2"]);
  const prompt=formatContinuity(rows,"言秋");
  assert.match(prompt,/App线下.*线下见到了/);
  assert.match(prompt,/App群线下.*旁边的人也说了一句/);
});

// 2026-12-15 书房记忆钩子超时：整只封顶在设置里的 12 秒之内；下 body 也受超时管；写完就退
import { readFileSync as _rf } from "node:fs";
import { HOOK_BUDGET_MS } from "../scripts/cc-shared-continuity.mjs";
test("钩子封顶在 12 秒超时之内，续话和召回并行、写完就退", () => {
  const src = _rf(new URL("../scripts/cc-shared-continuity.mjs", import.meta.url), "utf8");
  assert.ok(HOOK_BUDGET_MS < 12000);
  assert.match(src, /return await r\.json\(\);/);
  assert.match(src, /const recallP=/);
  assert.match(src, /const contP=/);
  assert.match(src, /\.finally\(\(\)=>process\.exit\(0\)\)/);
  assert.match(src, /"--refresh-char"/);
});

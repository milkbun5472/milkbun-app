const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const app = fs.readFileSync('js/app.js', 'utf8');
const components = fs.readFileSync('js/components.js', 'utf8');
const Rooms = require('../js/chat-rooms');
function fixture(reply) {
  const key = Rooms.chatKey('c1', 'r1');
  const room = Rooms.normalize({id:'r1', ...Rooms.PRESETS.isolated}, 'c1');
  const timers = [], lanes = [], systems = [], saved = {};
  const chatsRef = {current:{c1:[{role:'user',content:'主房私事'}], [key]:[{role:'user',content:'侧房诉说'}]}};
  let blocks = {c1:{iBlocked:true}};
  const box = {window:{ChatRooms:{...Rooms, get:()=>room}, Axes:require('../js/axes.js')}, activeRoomId:'r1', active:{},
    characters:[{id:'c1', name:'虚构甲'}], profile:{name:'测试用户'}, blocksRef:{current:blocks}, chatsRef,
    setBlocks:fn=>{blocks=fn(blocks)}, saveJSON:(k,v)=>{saved[k]=v},
    pChat:(k,fn)=>{chatsRef.current[k]=fn(chatsRef.current[k]||[])},
    toast:()=>{}, laneBusy:()=>false, startLane:k=>lanes.push(k), endLane:k=>lanes.push(k),
    apiFor:()=>({}), ctxFor:()=>({char:{id:'c1',name:'虚构甲'},recentChat:'主房私事',mem:'主房记忆'}),
    roomTimeAwareFor:()=>false, contextAllowsMessage:()=>true, isOocMsg:m=>m.kind==='ooc'||String(m.turnId||'').startsWith('ooc_'), roomStatesRef:{current:{}}, loreForContext:()=>'', directives:{},
    buildBundle:ctx=>JSON.stringify(ctx), extractJSON:JSON.parse, onlineRerollHint:()=>'', applySchedChange:()=>{},
    // ⚠️v74.642 拉黑那一枪多用了两样，deps 漏一个就是 ReferenceError，
    //   而它被 blockedReaction 自己的 try/catch 吞掉——表现成「什么都没写进去」，
    //   红得像隔离坏了，其实是桩没跟上（施工规则/stub-from-the-writer 的同一族）。
    ONLINE_CHAT_RULE_V2:'【线上即时通讯】（测试桩）',
    // v74.676 起拉黑拼的是公共件 onlineRegisterLayer()（engine.js），不再手抄三条；
    //   少了它 blockedReaction 第一行就 ReferenceError，又会被它自己的 try/catch 吞成「什么都没写」。
    REGISTER_FOLLOWS_SCENE:'（测试桩·语域）', PERSONA_REGISTER_ANCHOR:'（测试桩·声纹锚）',
    onlineRegisterLayer:()=>'【线上即时通讯】（测试桩）',
    // v90.982 起拉黑那几句走 charLinesToMsgs → charBiLines（旁路双语），要读这个人的聊天设置；blkName 认群名要 groups
    settingsFor:()=>({}), groups:[],
    Axes:require('../js/axes.js'),
    callAI:async (api,sys)=>{systems.push(sys);return JSON.stringify(reply)},
    setTimeout:fn=>timers.push(fn), Date};
  vm.createContext(box);
  const start=app.indexOf('  const setBlockFor =');
  const end=app.indexOf('  const clearChat =',start);
  vm.runInContext(app.slice(start,end)+'\nthis.ops={toggleBlock,blockedReaction,respondUnblockFromChar,sendMyUnblockReq};',box);
  return {box,key,timers,lanes,systems,saved,ops:box.ops,flush:async()=>{while(timers.length) await timers.shift()()}};
}
test('侧房拉黑、申请及延迟消息在切房后仍只写原房间', async()=>{
  const f=fixture({mode:'appeal',say:['侧房反应'],reason:'侧房原因'});
  f.ops.toggleBlock('c1',f.key);
  assert.equal(f.saved.x_blocks[f.key].iBlocked,true);
  await f.ops.blockedReaction('c1',f.key);
  f.box.activeRoomId='main';
  await f.flush();
  assert.equal(f.box.chatsRef.current.c1.length,1);
  const rows=f.box.chatsRef.current[f.key];
  const card=rows.find(m=>m.kind==='unblock_req');
  assert.equal(card.reason,'侧房原因');
  f.ops.respondUnblockFromChar('c1',card.cid,true,f.key);
  await f.flush();
  assert.equal(f.saved.x_blocks.c1.iBlocked,true);
  // v68.68：解除不再整条删掉（删了就没人知道被拉黑过，TA会「失忆」）——
  // 留一张墓碑。隔离照旧：旗子必须落干净，主房那条一个字没动。
  assert.equal(!!f.saved.x_blocks[f.key].iBlocked,false);
  assert.equal(!!f.saved.x_blocks[f.key].theyBlocked,false);
  assert.ok(f.saved.x_blocks[f.key].endedTs>0);
  assert.equal(f.box.chatsRef.current.c1.length,1);
  assert.ok(f.lanes.every(k=>k==='c:'+f.key));
  assert.match(f.systems[0],/侧房诉说/);
  assert.doesNotMatch(f.systems[0],/主房私事|主房记忆/);
});
test('用户解除申请的处理结果和回复不改主房状态或消息',async()=>{
  const f=fixture({accept:true,say:['侧房回应']});
  await f.ops.sendMyUnblockReq('c1','侧房申请',f.key);
  await f.flush();
  const card=f.box.chatsRef.current[f.key].find(m=>m.kind==='unblock_req');
  assert.equal(card.status,'accepted');
  assert.equal(card.plea,'侧房申请');
  assert.equal(f.box.chatsRef.current.c1.length,1);
  assert.equal(f.saved.x_blocks.c1.iBlocked,true);
});
test('主房默认键兼容旧存档，UI各入口传房间键并复用40px头像',async()=>{
  const f=fixture({mode:'appeal',reason:'主房原因'});
  await f.ops.blockedReaction('c1'); await f.flush();
  assert.ok(f.box.chatsRef.current.c1.some(m=>m.kind==='unblock_req'));
  assert.equal(f.box.chatsRef.current[f.key].length,1);
  for(const name of ['blockedReaction','sendMyUnblockReq','respondUnblockFromChar','toggleBlock']) {
    assert.ok(app.split('\n').some(line=>line.includes(name+'(activeChar.id')&&line.includes('blockChatKey(activeChar.id)')));
  }
  const row=components.slice(components.indexOf('    if (m.kind === "unblock_req")'),components.indexOf('    if (m.kind === "recalled")'));
  assert.match(row,/items-start gap-2/);
  assert.match(row,/charAvEl\(\)/);   // 40px 那颗走公共的 charAvEl / meAvEl（2026-10-27）
  assert.match(row,/meAvEl\(\)/);
  const card=components.slice(components.indexOf('function UnblockReqCard('),components.indexOf('// 聊天 +面板的图标'));
  assert.match(card,/maxWidth: "100%"/);
});
test('拉黑期间的三种反应都写普通角色气泡，仅申请本身保留卡片',async()=>{
  for (const mode of ['mutter','angry','appeal']) {
    const f=fixture({mode,say:['第一句','第二句'],reason:'申请理由'});
    await f.ops.blockedReaction('c1',f.key);
    f.box.activeRoomId='main';
    await f.flush();
    const speech=f.box.chatsRef.current[f.key].filter(m=>['第一句','第二句'].includes(m.content));
    assert.equal(speech.length,2);
    for (const m of speech) {
      assert.equal(m.role,'assistant'); assert.equal(m.kind,undefined); assert.equal(m.read,false);
    }
    assert.equal(f.box.chatsRef.current[f.key].filter(m=>m.kind==='unblock_req').length,mode==='appeal'?1:0);
    assert.equal(f.box.chatsRef.current.c1.length,1);
  }
});
test('接受和拒绝解除申请的说话都走普通气泡，决定仍留在申请卡上',async()=>{
  for (const accept of [true,false]) {
    const f=fixture({accept,say:['角色回应']});
    await f.ops.sendMyUnblockReq('c1','申请',f.key);
    f.box.activeRoomId='main'; await f.flush();
    const rows=f.box.chatsRef.current[f.key];
    assert.equal(rows.find(m=>m.kind==='unblock_req').status,accept?'accepted':'declined');
    const speech=rows.find(m=>m.content==='角色回应');
    assert.equal(speech.role,'assistant'); assert.equal(speech.kind,undefined); assert.equal(speech.read,false);
    assert.equal(f.box.chatsRef.current.c1.length,1);
  }
});

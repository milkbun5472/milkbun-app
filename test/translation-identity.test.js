const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const src=fs.readFileSync('js/components.js','utf8');
const start=src.indexOf('recent.map((m, i) => {');
const render=src.slice(start,src.indexOf('\n  }),',start)+5);
const h=(tag,props,...children)=>({tag,props,children});
// callShow：components.js 里剥语气标记的那一支（v75.981），这儿原样返回就行
// callPress / callPressEnd：v76.457 长按一句出菜单，跟这条测的 key 无关，桩成空的
const rows=new Function('h','TransText','F_BODY','list',`const callShow=x=>String(x||''),recent=list,people=[],isGroup=false,primary=null,onPhoto=false,autoZh=false,litText={},tp={play:null},callBubble=()=>({background:'#abc',color:'#222'}),callPress=()=>{},callPressEnd=()=>{};return ${render};`);
test('通话窗口16→17→40条：同一条key稳定，新消息不继承旧位置',()=>{
 // 消息形状钉在真实通话写入方；无需假造不存在的消息id。
 const app=fs.readFileSync('js/app.js','utf8');
 assert.match(app,/msgs: \[\.\.\.c.msgs, \{ ts: Date.now\(\), turnId: callTurnId, \.\.\.line \}\]/);
 const list=Array.from({length:40},(_,i)=>({role:i%2?'user':'char',content:'message '+i,ts:i,turnId:'session:'+Math.floor(i/2)}));
 const a=rows(h,()=>{},'sans',list.slice(0,16));
 const b=rows(h,()=>{},'sans',list.slice(0,17));
 assert.match(src,/const recent = list;/);
 assert.equal(a[1].props.key,b[1].props.key);
 assert.ok(!a.some(x=>x.props.key===b[16].props.key));
 assert.deepEqual(rows(h,()=>{},'sans',list).map(x=>x.props.key),Array.from({length:40},(_,i)=>i));
 assert.match(render,/tp.toggle\(messageKey,/);
});
test('公共翻译的状态实例跟原文、说话方、自带译文绑定，主题不重置',()=>{
 const body=src.slice(src.indexOf('function TransText('),src.indexOf('function TransTextState('));
 const fn=new Function('h','TransTextState','useOnlineTranslationAuto',body+';return TransText;')(h,()=>{},()=>[false]);
 const props={text:'Hello',isU:false,zhReady:'你好',ink:'#222'};
 const key=p=>fn(p).props.key;
 assert.equal(key(props),key({...props,ink:'#fff'}));
 for(const delta of [{text:'Bye'},{isU:true}])assert.notEqual(key(props),key({...props,...delta}));
 // 2026-12-01：译文写回消息后 zhReady 会变，不再跟着重挂（重挂会把刚点开的译文收起）；接新译文交给 TransTextState 里那个 effect
 assert.equal(key(props),key({...props,zhReady:'您好'}));
 assert.match(src,/useEffect\(\(\) => \{ if \(zhReady\) \{[^\n]*setZh\(z\)/);
});

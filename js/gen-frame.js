// ============================================================
// 生成界面的小窗（公共的一份）：模型写的整页 HTML 放进隔离的 iframe 跑。
//   模拟器、查手机的自定义 app 都走这一份（施工规则/one-public-mechanism.md）——
//   黑屏、无限 render、键盘一弹就重画、安全区这些坑修在这儿，两边一起好。
//   页面里只认 window.<ns>.data 和 window.render(data)；动作名单由调用方给。
// ============================================================
(function (g) {
  const TPL = "<script>(function(){var P=function(t,a){parent.postMessage({__sim:1,type:t,args:a||[]},'*')};var ok=false;var CSS=document.createElement('style');CSS.textContent='html,body{max-width:100%!important;overflow-x:hidden!important}*,*::before,*::after{box-sizing:border-box}img,svg,canvas,video{max-width:100%}';(document.head||document.documentElement).appendChild(CSS);var fixWide=function(){try{var vw=document.documentElement.clientWidth;if(document.documentElement.scrollWidth<=vw+2&&document.body.scrollWidth<=vw+2)return;var all=document.body.getElementsByTagName('*');for(var i=0;i<all.length;i++){var e=all[i];var r=e.getBoundingClientRect();if(r.right<=vw+2&&r.width<=vw+2)continue;var p=e.parentElement,inRow=false;while(p&&p!==document.body){var o=getComputedStyle(p).overflowX;if(o==='auto'||o==='scroll'){inRow=true;break}p=p.parentElement}if(inRow)continue;e.style.maxWidth='100%';e.style.minWidth='0';if(r.width>vw+2){e.style.width='auto'}e.style.overflowWrap='anywhere'}}catch(x){}};var fixTall=function(){try{var vh=window.innerHeight;var all=document.body.getElementsByTagName('*');for(var i=0;i<all.length;i++){var e=all[i];var cs=getComputedStyle(e);if(cs.webkitLineClamp&&cs.webkitLineClamp!=='none'){e.style.webkitLineClamp='unset';if(cs.display==='-webkit-box')e.style.display='block';e.style.overflow='visible'}if(e.scrollHeight<=e.clientHeight+2)continue;var oy=cs.overflowY;if(oy!=='hidden'&&oy!=='clip'&&!(oy==='auto'&&e.style.overflowX==='auto'))continue;if(e.getBoundingClientRect().height>vh*0.85)continue;e.style.height='auto';e.style.maxHeight='none';if(oy==='hidden'||oy==='clip')e.style.overflowY='visible'}}catch(x){}};var fixRows=function(){try{var all=document.body.getElementsByTagName('*');for(var i=0;i<all.length;i++){var e=all[i];if(e.children.length<2||e.scrollWidth<=e.clientWidth+4)continue;var cs=getComputedStyle(e);if(cs.overflowX==='auto'||cs.overflowX==='scroll')continue;if(cs.display.indexOf('flex')<0&&cs.display.indexOf('grid')<0&&cs.whiteSpace!=='nowrap')continue;e.style.overflowX='auto';e.style.webkitOverflowScrolling='touch';e.style.maxWidth='100%'}}catch(x){}};"
    + "window.__NS__={data:null};__ACTS__.forEach(function(k){window.__NS__[k]=function(){P('act',[k].concat([].slice.call(arguments)))}});"
    + "window.addEventListener('error',function(e){P('error',[String(e.message||e)])});window.addEventListener('unhandledrejection',function(e){P('error',[String(e.reason&&e.reason.message||e.reason||'')])});"
    + "var typing=function(){var a=document.activeElement;return !!a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'||a.isContentEditable)};var held=null;window.addEventListener('resize',function(e){if(typing())e.stopImmediatePropagation()},true);document.addEventListener('focusout',function(){setTimeout(function(){if(held&&!typing()){var d=held;held=null;draw(d)}},0)});var fixT=0,later=function(){clearTimeout(fixT);fixT=setTimeout(function(){try{fixWide();fixRows();fixTall()}catch(x){}},60)};var guard=function(){var f=window.render;if(f.__sim)return;var depth=0,again=null;var w=function(){if(depth>0){again=arguments;return}depth++;var r,n=0;try{r=f.apply(this,arguments);var top=arguments;while(again&&n<3){var a=again[0]!=null?again:top;again=null;n++;r=f.apply(this,a)}}finally{again=null;depth--}later();return r};w.__sim=1;window.render=w};var urls=[],old=[];var pics=function(o){if(o instanceof Blob){var u=URL.createObjectURL(o);urls.push(u);return u}if(Array.isArray(o))return o.map(pics);if(o&&typeof o==='object'){var r={};for(var k in o)r[k]=pics(o[k]);return r}return o};window.addEventListener('message',function(e){var d=e.data;if(!d||!d.__simData)return;old=old.concat(urls);urls=[];d={__simData:1,data:pics(d.data)};window.__NS__.data=d.data;if(typing()){held=d;return}draw(d)});var draw=function(d){try{if(typeof window.render!=='function')throw new Error('没有 render(data)');if(!window.__NS__.ui||typeof window.__NS__.ui!=='object')window.__NS__.ui={};guard();window.render(d.data);try{var bc=getComputedStyle(document.body).backgroundColor,hc=getComputedStyle(document.documentElement).backgroundColor,ok2=function(c){return c&&c!=='transparent'&&c!=='rgba(0, 0, 0, 0)'};P('bg',[ok2(bc)?bc:ok2(hc)?hc:''])}catch(x){}setTimeout(function(){var o=old;old=[];o.forEach(function(u){try{URL.revokeObjectURL(u)}catch(x){}})},3000);if(!ok){ok=true;P('rendered')}}catch(x){P('error',[String(x&&x.message||x)])}};"
    + "window.addEventListener('message',function(e){var d=e.data;if(!d||!d.__simProbe)return;try{if(typeof window.render!=='function')throw 0;window.render(d.data);var n=(document.body.innerText||'').replace(/\\s+/g,'').length;P('probe',[n,d.tag||''])}catch(x){P('probe',[-1,d.tag||''])}});P('ready')})();<\/script>";
  const bridge = (ns, acts) => TPL.split("__NS__").join(ns || "SIM").replace("__ACTS__", JSON.stringify(acts || []).replace(/"/g, "'"));
  function pickHtml(raw) {
    let t = String(raw || "");
    const fence = t.match(/```(?:html)?\s*([\s\S]*?)```/i); if (fence && /<html|<body|<div/i.test(fence[1])) t = fence[1];
    const a = t.search(/<!doctype html|<html/i); if (a > 0) t = t.slice(a);
    const b = t.toLowerCase().lastIndexOf("</html>"); if (b > 0) t = t.slice(0, b + 7);
    return /<(html|body|div)/i.test(t) ? t : "";
  }
  function withBridge(html, ns, acts) {
    const B = bridge(ns, acts);
    return /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, m => m + B) : B + html;
  }
  // 小窗里读不到手机的安全区（env() 在里面是 0）：照外面量出来的像素，把页面里写的 env(safe-area-inset-*) 换成实数再放进去。
  //   整页还是铺满全屏，只是它让开状态栏的那段边距真的有了（她 2026-12-13：先挪小窗让开，页面就不是全屏了）
  function safeInsets() {
    try { const d = document.createElement("div"); d.style.cssText = "position:fixed;visibility:hidden;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)"; document.body.appendChild(d); const cs = getComputedStyle(d), o = { top: cs.paddingTop, right: cs.paddingRight, bottom: cs.paddingBottom, left: cs.paddingLeft }; d.remove(); return o; } catch (e) { return { top: "0px", right: "0px", bottom: "0px", left: "0px" }; }
  }
  function withSafe(html) { const o = safeInsets(); return String(html).replace(/env\(\s*safe-area-inset-(top|right|bottom|left)\s*(?:,[^)]*)?\)/g, (m, k) => o[k] || "0px"); }
  // 量一量（她 2026-12-15「有些界面的文字还是写死的，刷新还是保留原来的」）：小窗收到 {__simProbe, data, tag} 就照这份画一遍，
  //   回 probe:[看得见的字数, tag]。调用方拿「字全清空」和「原样」各画一遍比一比，就知道有多少字写死在界面里
  // 写给模型的「界面自己的状态 / 写法」：模拟器和查手机的自定义 app 共用这一份（她 2026-12-15「为啥在里面点不动」——
  //   原来只有模拟器那边写了，自定义 app 的界面把进度记在局部变量里、或者 onclick 字符串调不到函数，点了就没反应）
  const uiRules = ns => { const n = ns || "SIM";
    return ("【界面自己的状态】看到第几句、开着哪个面板、选中了哪个人这类只属于界面的状态，全部存在 window.SIM.ui 这个对象里：脚本一开头写 window.SIM.ui = window.SIM.ui || { 每一项的初始值 }（嵌套的对象、列表也在这里给好初始值，用的时候不会读到 undefined），之后它一直在、不会被清空，render(data) 每次都从 SIM.ui 读回来接着画；不要在 render 里把它们重置成初始值，也不要用 render 里的局部变量记——每次数据一变 render 就会重新跑一遍，记在局部变量里的进度会回到开头。点「下一句」这类按钮时，在按钮的点击处理里改 SIM.ui 里的进度，再调 render(SIM.data) 重画；render 自己里面不要再调 render。\n" + "【写法】所有文字用 textContent 或自己转义后再放进页面，别直接拼 innerHTML 里的数据。脚本只写原生 JS，不要模块、不要框架。整页控制在三万五千字符以内。\n").split("window.SIM").join("window." + n).split("SIM.ui").join(n + ".ui").split("SIM.data").join(n + ".data")
      + "【点了要有反应】按钮、标签、卡片的点击在 render 画完以后用 addEventListener 绑上（或者在最外层用一个监听按 data- 属性分发），不要写成 onclick=\"某函数()\" 这种字符串：小窗里那样常常找不到函数，点了没反应。\n"; };
  // ── 造物集的小窗（她 2026-12-24）：别人写的 app 也在这里跑，比上面那种多两样——断网、能一问一答 ──
  //   断网＝CSP default-src 'none'：取不到、也发不出去。单一层小窗挡不住它把自己整页跳去别处（跳转的地址里就能夹带字），
  //   所以套两层：外面那层是我们自己的空壳，它的 frame-src 'none' 管着里面那层跳不出去；里面才是那个 app。
  //   里面的页面只有 window.qiu 这一组能力，每一样都是「问一声、等秋秋机答」（js/maker.js 那头接）。
  const APP_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:; frame-src 'none'; form-action 'none'; base-uri 'none'";
  const CSP_TAG = "<meta http-equiv=\"Content-Security-Policy\" content=\"" + APP_CSP + "\">";
  const jsLit = v => JSON.stringify(v == null ? null : v).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  function qiuBoot(depth, init) {
    return "<script>(function(I){"
      + "['RTCPeerConnection','webkitRTCPeerConnection','RTCDataChannel'].forEach(function(k){try{Object.defineProperty(window,k,{value:undefined,writable:false,configurable:false})}catch(e){}});"
      + "var H=" + (depth === 2 ? "window.parent.parent" : "window.parent") + ",n=0,W={},send=function(m){m.__qiu=1;H.postMessage(m,'*')};"
      + "var call=function(fn,args,onText){return new Promise(function(ok,no){var id=++n;W[id]={ok:ok,no:no,t:typeof onText==='function'?onText:null};try{send({id:id,fn:fn,args:JSON.parse(JSON.stringify(args||[]))})}catch(e){delete W[id];no(e)}})};"
      + "window.addEventListener('message',function(e){if(e.source!==H)return;var d=e.data||{};var w=W[d.id];if(!d.__qiuR||!w)return;if(d.part!=null){if(w.t)try{w.t(d.part)}catch(x){setTimeout(function(){throw x})}return}delete W[d.id];if(d.ok)w.ok(d.value);else{var er=new Error(d.err||'没成');er.qiu=true;w.no(er)}});"
      + "var cb=function(o){return o&&typeof o==='object'?o.onText:null};"
      + "window.qiu={theme:I.theme,write:function(o){if(typeof o==='string')o={ask:o};return call('write',[o],cb(o))},say:function(o){return call('say',[o])},draw:function(o){return call('draw',[typeof o==='string'?{ask:o}:o])},lore:function(o){return call('lore',[o||{}])},send:function(o){return call('send',[typeof o==='string'?{text:o}:o])},remember:function(o){return call('remember',[typeof o==='string'?{text:o}:o])},photo:function(o){return call('photo',[o||{}])},remind:function(o){return call('remind',[typeof o==='string'?{title:o}:o])},event:function(o){return call('event',[typeof o==='string'?{title:o}:o])},speak:function(o){return call('speak',[o||{}])},hush:function(){return call('hush')},life:function(o){return call('life',[Array.isArray(o)||typeof o==='string'?{what:o}:o||{}])},widget:function(o){return call('widget',[typeof o==='string'?{html:o}:o])},float:function(o){return call('float',[o||{}])},floats:function(){return call('floats')},floatChat:function(o){return call('floatChat',[o||{}])},pokes:function(){return call('pokes')},pick:function(o){return call('pick',[o||{}])},cast:function(){return call('cast')},me:function(){return call('me')},"
      + "save:function(k,v){return call('save',[k,v])},load:function(k,d){return call('load',[k]).then(function(v){return v==null?(d===undefined?null:d):v})},remove:function(k){return call('remove',[k])},keys:function(){return call('keys')},"
      + "wait:function(k,f){return call('wait',[k],f)},toast:function(s){return call('toast',[String(s)])},saveImage:function(u,n){return call('saveImage',[String(u||''),String(n||'')])},weather:function(o){return call('weather',[typeof o==='string'?{city:o}:(o||{})])},where:function(o){return call('where',[typeof o==='string'?{city:o}:(o||{})])},map:function(o){return call('map',[o||{}])},songs:function(){return call('songs')},file:function(o){return call('file',[o||{}])},bond:function(w){return call('bond',[w])},status:function(t){return call('status',[String(t==null?'':t)])},chat:function(o){return call('chat',[o||{}])},ping:function(o){return call('ping',[o||{}])},unping:function(i){return call('unping',[i||''])},log:function(s){return call('log',[String(s||'')])},share:function(o){return call('share',[o])},hear:function(o){return call('hear',[o||{}])},hand:function(o){return call('hand',[o])},given:function(){return call('given')},daily:function(o){return call('daily',[o||null])},closet:function(w){return call('closet',[w])},schedule:function(w){return call('schedule',[w])},emotes:function(o){return call('emotes',[o||{}])},post:function(o){return call('post',[typeof o==='string'?{text:o}:(o||{})])},record:function(o){return call('record',[o||{}])},saveFile:function(o){return call('saveFile',[o||{}])},play:function(id){return call('play',[String(id||'')])},lists:function(){return call('lists')},playList:function(o){return call('playList',[o])},pause:function(){return call('pause')},copy:function(s){return call('copy',[String(s)])},now:function(){var d=new Date(Date.now()+(+I.off||0));d.then=function(r,j){return Promise.resolve(new Date(d.getTime())).then(r,j)};return d},close:function(){return call('close')}};"
      // 小窗里碰 localStorage 会直接报错；照着用惯的写法写出来的 app 也要能跑、关了再开东西还在，所以垫一份，存进这个 app 自己那一格
      + "var L=I.ls||{},tm=0,put=function(){clearTimeout(tm);tm=setTimeout(function(){call('save',['__ls',L]).catch(function(){})},150)};var ls={getItem:function(k){k=String(k);return Object.prototype.hasOwnProperty.call(L,k)?L[k]:null},setItem:function(k,v){L[String(k)]=String(v);put()},removeItem:function(k){delete L[String(k)];put()},clear:function(){L={};put()},key:function(i){return Object.keys(L)[i]||null}};Object.defineProperty(ls,'length',{get:function(){return Object.keys(L).length}});"
      + "try{Object.defineProperty(window,'localStorage',{value:ls,configurable:true})}catch(e){}"
      + "window.alert=function(s){window.qiu.toast(s)};"
      // 没有网，点外链只会把它自己变成一张空页；页内的 # 链接在小窗里也会被当成跳走，改成滚过去
      + "document.addEventListener('click',function(e){var a=e.target&&e.target.closest&&e.target.closest('a[href]');if(!a||e.defaultPrevented)return;var u=a.getAttribute('href');if(a.hasAttribute('download')||/^(blob|data|javascript):/i.test(u))return;e.preventDefault();if(u.charAt(0)==='#'){var t=u.length>1?document.getElementById(u.slice(1)):document.body;if(t)t.scrollIntoView()}else window.qiu.toast('这个 app 里打不开外面的网页')});"
      + "var bad=function(m){m=String(m||'');if(!m||/^script error\\.?$/i.test(m)||/ResizeObserver loop/.test(m))return;send({fn:'__error',args:[m]})};"
      + "window.addEventListener('error',function(e){if(e.message)bad(e.message+(e.lineno?'（第 '+e.lineno+' 行）':''))});window.addEventListener('unhandledrejection',function(e){var r=e.reason;if(r&&r.qiu){e.preventDefault();window.qiu.toast(r.message);return}bad(r&&r.message||r)});"
      // 顶栏跟着 app 自己的颜色（她 2026-12-24「顶栏一定是蓝色吗不能跟app其他颜色一样吗」）：
      //   写了 theme-color 用它，没写就看页面左上角铺的是什么色；换了颜色（换皮、换人）会再报一次
      + "var barWas='',barT=0,solid=function(v){try{var k=document.createElement('canvas');k.width=k.height=1;var x=k.getContext('2d',{willReadFrequently:true});x.fillStyle=v;x.fillRect(0,0,1,1);var p=x.getImageData(0,0,1,1).data;return p[3]>230?[p[0],p[1],p[2]]:null}catch(e){return null}};"
      + "var bar=function(){var m=document.querySelector('meta[name=\"theme-color\"]'),c=m&&m.content?solid(m.content):null,el=c?null:document.elementFromPoint(4,1)||document.body;for(;el&&!c;el=el.parentElement){var s=getComputedStyle(el);c=solid(s.backgroundColor);if(!c){var l=s.backgroundImage.match(/(?:rgba?|hsla?|color|oklch|oklab|lab|lch)\\([^()]*\\)/g)||[];for(var i=0;i<l.length&&!c;i++)c=solid(l[i])}}var k=c?c.join():'';if(k!==barWas){barWas=k;send({fn:'__bar',args:c||[]})}};"
      + "var barLater=function(){clearTimeout(barT);barT=setTimeout(bar,120)};window.addEventListener('DOMContentLoaded',function(){bar();setTimeout(bar,700);try{var o=new MutationObserver(barLater);o.observe(document.documentElement,{attributes:true});o.observe(document.body,{attributes:true});o.observe(document.head,{attributes:true,subtree:true,childList:true})}catch(e){}});"
      // 格子被一行长字撑出屏幕（她 2026-12-24「界面爆了」）：两列的格子里有一格写了不折行，整排就被顶宽。只碰真撑爆了的那几排：
      //   先让格子缩得回来，字还装不下就让它折行；本来就横着滑的、写了省略号的、自己藏起来的都不动
      + "var fitT=0,wide=function(e){return e.scrollWidth>e.clientWidth+1},fit=function(){var l=document.body?document.body.querySelectorAll('*'):[];if(!l.length||l.length>5000)return;"
      + "[].forEach.call(l,function(e){if(!e.clientWidth||!wide(e))return;var s=getComputedStyle(e);if(!/grid/.test(s.display)||/auto|scroll/.test(s.overflowX)||/column/.test(s.gridAutoFlow))return;[].forEach.call(e.children,function(k){k.style.minWidth='0'})});"
      + "[].forEach.call(l,function(e){if(!e.clientWidth||!wide(e)||!e.textContent.trim())return;var s=getComputedStyle(e);if(s.whiteSpace!=='nowrap'||s.overflowX!=='visible')return;for(var p=e.parentElement;p;p=p.parentElement)if(p!==document.body&&p!==document.documentElement&&/auto|scroll/.test(getComputedStyle(p).overflowX)&&wide(p))return;e.style.whiteSpace='normal';e.style.overflowWrap='anywhere'})};"
      + "var fitLater=function(){clearTimeout(fitT);fitT=setTimeout(fit,60)};window.addEventListener('DOMContentLoaded',function(){fit();try{new MutationObserver(fitLater).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','hidden','open']})}catch(e){}});window.addEventListener('resize',fitLater);document.addEventListener('click',fitLater);"
      // 打字时外面会把小窗缩到键盘上面：点进输入框报一声，缩完把正在打的那一格滚到看得见
      + "var kbIn=function(){var a=document.activeElement;return a&&(/^(TEXTAREA|SELECT)$/.test(a.tagName)||a.isContentEditable||(a.tagName==='INPUT'&&!/^(range|checkbox|radio|button|submit|color|file)$/.test(a.type)))?a:null};document.addEventListener('focusin',function(){if(kbIn())send({fn:'__kb'})});document.addEventListener('focusout',function(){send({fn:'__kb'})});window.addEventListener('resize',function(){setTimeout(function(){var a=kbIn();if(a)a.scrollIntoView({block:'nearest'})},40)});"
      // 外语字后面挂「译」（她 2026-12-24）：哪段该挂、译文是什么都由 js/maker-zh.js 说了算，这里只管找字和摆上去
      + "var zK={},zT=0,zB=0,zM=typeof WeakMap==='function'?new WeakMap():null,zR=/[A-Za-z\\u00c0-\\u024f\\u0400-\\u04ff\\u3040-\\u30ff\\uac00-\\ud7af]{2}|[嘅咗唔啲喺冇嚟咁嘢瞓]/;"
      + "var zEl=function(t,s){var e=document.createElement('span');e.setAttribute('data-qiu-zh',t);e.style.cssText=s;return e};"
      + "var zPut=function(n,k,o,auto){var p=n.parentNode;if(!p)return;var big=k.length>40||k.indexOf('\\n')>=0,open=false,w=zEl('1','font-style:normal;letter-spacing:0;text-indent:0'),b=zEl('b','display:inline-block;margin-left:6px;padding:0 5px;border:1px solid currentColor;border-radius:5px;font:9.500px/1.600 system-ui;opacity:.5;cursor:pointer;vertical-align:middle;white-space:nowrap'),z=zEl('t',big?'display:block;margin-top:8px;padding-top:7px;border-top:1px solid rgba(128,128,128,.3);font-size:.9em;opacity:.8;white-space:pre-wrap':'font-size:.9em;opacity:.75;margin-left:4px');"
      + "var show=function(s){z.textContent=big?s:'（'+s+'）'},flip=function(v){open=v;b.textContent=v?'收起':'译';z.style.display=v?(big?'block':''):'none';if(v&&!o.zh&&!o.on){o.on=1;show('翻译中…');call('__tr',[k]).then(function(r){o.zh=r;o.on=0;show(r)},function(x){o.on=0;show('没翻出来：'+(x&&x.message||''))})}else if(o.zh)show(o.zh)};"
      + "['pointerdown','mousedown','touchstart'].forEach(function(t){b.addEventListener(t,function(e){e.stopPropagation()},{passive:true})});b.addEventListener('click',function(e){e.stopPropagation();e.preventDefault();flip(!open)});w.appendChild(b);w.appendChild(z);p.insertBefore(w,n.nextSibling);if(zM)zM.set(n,[k,w]);flip(!!auto)};"
      + "var zScan=function(){if(!document.body||!zM||zB)return;var tw=document.createTreeWalker(document.body,4,null),n,L=[],ask=[];while((n=tw.nextNode())&&L.length<300){var k=n.nodeValue.trim(),p=n.parentElement,had=zM.get(n);if(had&&(had[0]!==k||had[1].previousSibling!==n)){had[1].remove();zM.delete(n);had=null}"
      + "if(had||k.length<2||!p||!zR.test(k)||zK[k]===0||p.namespaceURI!=='http://www.w3.org/1999/xhtml'||p.closest('[data-qiu-zh],script,style,textarea,input,select,option,noscript,[contenteditable],[data-no-zh]')||!p.getClientRects().length)continue;L.push([n,k]);if(ask.indexOf(k)<0)ask.push(k)}"
      + "if(!ask.length)return;zB=1;call('__zh',[ask]).then(function(r){zB=0;ask.forEach(function(k,i){zK[k]=r.list[i]||0});L.forEach(function(x){if(zK[x[1]]&&x[0].isConnected&&x[0].nodeValue.trim()===x[1]&&!zM.get(x[0]))zPut(x[0],x[1],zK[x[1]],r.auto)});setTimeout(function(){zK={}},4000)},function(){zB=0})};"
      + "var zLater=function(){clearTimeout(zT);zT=setTimeout(zScan,220)};window.addEventListener('DOMContentLoaded',function(){try{new MutationObserver(function(l){for(var i=0;i<l.length;i++){var t=l[i].target;t=t.nodeType===1?t:t.parentElement;if(t&&!t.closest('[data-qiu-zh]')){zLater();return}}}).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['class','hidden','open']})}catch(e){}zLater()});"
      + "window.addEventListener('DOMContentLoaded',function(){setTimeout(function(){send({fn:'__ready',args:[(document.body.innerText||'').trim().length,document.body.children.length]})},60)});"
      // 打开好几秒了还什么都看不见（在等的东西一直没回来）：报一声，外面摆一行「重新打开」；后来画出来了再撤
      + "var seenOn=0,seen=function(){if(!document.body)return false;if((document.body.innerText||'').trim())return true;return [].some.call(document.body.querySelectorAll('canvas,img,svg,video,input,button'),function(e){var r=e.getBoundingClientRect();return r.width>8&&r.height>8&&getComputedStyle(e).visibility!=='hidden'})},look=function(n){setTimeout(function(){var ok=seen();if(!ok&&!seenOn){seenOn=1;send({fn:'__blank',args:[1]})}else if(ok&&seenOn){seenOn=0;send({fn:'__blank',args:[0]})}if(!ok&&n<30)look(n+1)},n?1500:5000)};window.addEventListener('DOMContentLoaded',function(){look(0)});"
      + "send({fn:'__hello'})"
      + "})(" + jsLit(init || {}) + ");<\/script>";
  }
  const APP_SANDBOX = "allow-scripts allow-forms";
  // depth 2＝两层（平时）；1＝只有一层（万一哪个浏览器连里面那层也不让开，退回这个，照样断网）
  // 手机开了「减弱动态效果」：app 里常把动画时长一律压成 0.01 秒，一直循环的灯、雪就成了狂闪（2026-12-24 群友的圣诞树）；这儿统一只放一遍
  // 秋秋机自带的字体（她 2026-12-26「小窝不收字体咋办」）：app 里写一句 <meta name="qiu-font" content="kuaile">，打开时这边替它装上，
  //   字体不用塞进 app 自己那份代码——一份中文字体近百万字，小窝不收、改起来也贵。以后加别的字，往这张表里添一行就行
  const FONTS = { kuaile: { family: "qiu-kuaile", files: [["vendor/fonts/zcool-kuaile.woff2?v=1", ""], ["vendor/fonts/zcool-kuaile-latin.woff2?v=1", "unicode-range:U+20-7E;"]] } }, fontMem = {};
  const fontWant = html => { const m = /<meta[^>]+name=["']?qiu-font["']?[^>]*content=["']?([a-z]+)/i.exec(String(html || "").slice(0, 6000)); return m && Object.prototype.hasOwnProperty.call(FONTS, m[1].toLowerCase()) ? m[1].toLowerCase() : ""; };
  const b64 = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1] || ""); r.onerror = () => no(r.error); r.readAsDataURL(blob); });
  // 小窗里没有网，字体得在外面取好、写成 data: 一起递进去；取一次就记着，没取到下次再试
  function fontCss(k) {
    if (!FONTS[k]) return Promise.resolve("");
    if (!fontMem[k]) { fontMem[k] = Promise.all(FONTS[k].files.map(async ([src, range]) => { const r = await fetch(src); if (!r.ok || /text\/html/i.test(r.headers.get("content-type") || "")) throw new Error("字体没取到"); return "@font-face{font-family:\"" + FONTS[k].family + "\";font-display:swap;" + range + "src:url(data:font/woff2;base64," + await b64(await r.blob()) + ") format(\"woff2\")}"; })).then(l => l.join(""));
      fontMem[k].catch(() => { delete fontMem[k]; }); }
    return fontMem[k];
  }
  function appDoc(html, init, depth) {
    const t = (init && init.theme) || {}, d = depth === 1 ? 1 : 2;
    const ins = safeInsets(), bottom = ins.bottom || "0px";
    // 铺满整屏的 app（写了 <meta name="qiu-full">）：顶上浮着的两颗钮占到哪儿，用 --qiu-top 告诉它；别的 app 这个数是 0
    const topPx = init && init.full ? "calc(" + (ins.top || "0px") + " + 50px)" : "0px";
    const head = "<meta charset=\"utf-8\">" + CSP_TAG + "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">"
      + "<style>:root{--qiu-top:" + topPx + ";" + Object.keys(t).filter(k => /^[a-z]+$/.test(k) && typeof t[k] === "string" && !/[;{}<]/.test(t[k])).map(k => "--qiu-" + k + ":" + t[k]).join(";") + "}*,*::before,*::after{box-sizing:border-box}html,body{margin:0;max-width:100%;overflow-x:hidden;-webkit-text-size-adjust:100%}img,svg,canvas,video{max-width:100%}button,input,textarea,select{font:inherit}@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation-iteration-count:1!important}}" + String((init && init.fontCss) || "") + "</style>" + qiuBoot(d, Object.assign({}, init, { fontCss: undefined }));
    // 上面有秋秋机的顶栏，刘海那一段不用它让；底下照实数让
    let body = String(html || "").replace(/<meta[^>]+http-equiv=["']?(content-security-policy|refresh)[^>]*>/gi, "")
      .replace(/env\(\s*safe-area-inset-(top|right|bottom|left)\s*(?:,[^)]*)?\)/g, (m, k) => k === "bottom" ? bottom : "0px");
    // 我们那段一律排在它的任何一行前面：不去它里面找 <head>（写在注释里的 <head> 会把这段骗进注释里）
    body = "<!doctype html>" + head + body.replace(/^\s*<!doctype[^>]*>/i, "");
    if (d === 1) return body;
    return "<!doctype html><meta charset=\"utf-8\">" + CSP_TAG + "<style>html,body{margin:0;height:100%;overflow:hidden}iframe{display:block;width:100%;height:100%;border:0}</style><iframe sandbox=\"" + APP_SANDBOX + "\" srcdoc=\""
      + body.replace(/&/g, "&amp;").replace(/"/g, "&quot;") + "\"></iframe>";
  }
  // 好看、动起来、窄屏排版、写法：写给模型「做一页好看能用的网页」的几段，造物集和年末的信里那个小东西共用（她 2026-12-26「不像我们模拟器和造物集可以做出更厉害的东西」）
  const design = {
    "好看": "\n【好看】先想清楚它在现实里是一样什么东西，整个页面就长成那样东西：底、材质、形状、按钮、字的摆法都从它身上来，用户一打开就认得出。不做成白底上摞圆角卡片、一排药丸按钮、紫蓝渐变那种到处都一样的页面。一屏里有一个主角，它最大、最显眼，别的让着它；字号拉开至少三档，正文 14px 以上；颜色定一个主调、一个跳出来的强调色，不用一堆颜色。深浅、阴影、纹理用 CSS 渐变和 SVG 画出来。中文字体可以用系统自带的：\"Songti SC\" 宋体、\"Kaiti SC\" 楷体、\"PingFang SC\" 黑体，数字可以用等宽体。",
    "动起来": "\n【动起来】做了一件事，东西要有相应的动作：放下、翻开、滑出来、盖上去，用 CSS 动画，半秒上下；等模型写的时候画面里有东西在动，让人知道它在干活，不是只把按钮变灰。空着的时候也好看，不留一大片白。",
    "窄屏排版": "\n【窄屏排版】先按 360px 宽排一遍。标题自己占一行；标签、价钱、状态、时间放到标题下面一行，不跟标题挤在同一行。标签、价钱、按钮上的字不折行（white-space: nowrap），名字、介绍、用户填的和模型写的字长短说不准，一律让它能折行；一行放不下就把字写短，或者让整个标签换到下一行（flex-wrap: wrap）；并排的按钮放不下就上下排。分列的格子写 minmax(0, 1fr)，不写光秃秃的 1fr；横排里会变长的那一块写 min-width: 0。不把字缩到 12px 以下来硬塞。底下固定的栏给内容留出它的高度，不盖住最后一行。",
    "写法": "\n【写法】点击用 addEventListener 绑，不写 onclick=\"\"；用户写的、模型写的字放进页面用 textContent，不拼进 innerHTML；按钮高度不小于 44px，输入框字号不小于 16px；没有内容时说一句能做什么；不用 alert、confirm、prompt；最外层的变量不叫 top、location、window、document，浏览器占着。"
  };
  g.GenFrame = { fontWant, fontCss, bridge, pickHtml, withBridge, safeInsets, withSafe, uiRules, appDoc, APP_CSP, APP_SANDBOX, design };
})(typeof window !== "undefined" ? window : globalThis);

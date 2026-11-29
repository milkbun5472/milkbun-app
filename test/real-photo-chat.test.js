const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.join(__dirname, "..");
const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
const components = fs.readFileSync(path.join(root, "js/components.js"), "utf8");
const engine = fs.readFileSync(path.join(root, "js/engine.js"), "utf8");
const screens = (fs.readFileSync(path.join(root, "js/screens.js"), "utf8") + "\n" + fs.readFileSync(path.join(root, "js/screens-ui.js"), "utf8"));
const cloud = fs.readFileSync(path.join(root, "js/cloud.js"), "utf8");

test("本机照片库有独立索引且不删除聊天像素", () => {
  assert.match(engine, /idbKeep\("x_imgvault", 2, idbVaultUp\)/);   // 打开走 idbKeep（保活重试那一层），库名和版本不变
  assert.match(engine, /createObjectStore\("album"\)/);
  assert.match(engine, /async function idbAlbumEntries/);
  assert.match(engine, /删除目录项不删像素/);
  assert.match(screens, /function LocalPhotoLibrary/);
  // 2026-11-02 起删一处处处没：照片库里删掉，聊天里那条也删；她发的真照片（iv_）像素照留，别处（壁纸、头像）还可能用着
  assert.match(screens, /"data-wk": "localphotodrop", onClick: \(\) => dropMany\(\[preview\.imageRef\]\)/);
  assert.match(screens, /if \(window\.__purgeImages\) await window\.__purgeImages\(ks\);/);
  assert.match(components, /rememberRealPhoto\(imageRef, cap, "private-chat"\)/);
  assert.match(components, /rememberRealPhoto\(imageRef, cap, "group-chat"\)/);
});

test("照片桥必须显式写说明，私有上传失败会回滚，且支持撤回", () => {
  assert.match(screens, /📮 给言秋看/);
  assert.match(screens, /shareCaption\.trim\(\)/);
  assert.match(cloud, /async photoBridgeShare/);
  assert.match(cloud, /client\.storage\.from\("photo_bridge"\)/);
  assert.match(cloud, /if \(error\) \{ try \{ await bucket\.remove\(\[storagePath\]\)/);
  assert.match(cloud, /async photoBridgeRetract/);
  assert.match(screens, /90 天后自动到期/);
});

test("真照片只把 iv_ 引用写进聊天，像素住 IndexedDB", () => {
  assert.match(components, /resizeImageFile\(f, 1600, 0\.86\)/);
  assert.match(components, /imageRef = await imgToVault\(src\)/);
  assert.match(components, /kind: "photo", imageRef/);
  // 照片卡改走 ChfImg（img_ 读本机图库，iv_ 仍走 resolveImg 从 IndexedDB 取像素）
  assert.match(components, /h\(ChfImg, \{ k: m\.imageRef/);
  assert.match(components, /const u = isIdb \? u0 : \(typeof resolveImg === "function" \? resolveImg\(k\) : k\);/);
  assert.doesNotMatch(components, /saveJSON\([^\n]*specialImg/);
});

test("模型调用只临时展开这一批新发的真照片（封顶 FRESH_IMG_CAP），没新发就带最近两张旧的", () => {
  // v73.322 这一段收成了 engine.js 的公共 expandMessageImages（一起学发图也走它）
  const i = engine.indexOf("async function expandMessageImages("), j = engine.indexOf("\n}\n", i);
  assert.ok(i > 0 && j > i, "公共那一份不见了");
  const ex = engine.slice(i, j);
  assert.match(ex, /const pick = freshImageRefs\(list,/);
  assert.match(ex, /await imageRefToDataUrl\(ref\)/);   // 取图收进公共那一处（2026-11-29）
  assert.match(engine, /let blob = await imgVaultFetchBlob\(r\);/);
  assert.match(engine, /if \(blob\) return await blobToDataUrl\(blob\);/);
  assert.match(ex, /\{ imageDataUrls \}/);
  assert.match(app, /const aiMessages = await expandMessageImages\(g\.map\(m => \(\{ role: m\.role, content: m\.content, _imageRefs: m\._imageRefs \}\)\), FRESH_IMG_CAP, _imgMeta\);/);
  assert.match(app, /真实照片已作为视觉输入附在本条消息上/);
});

test("Anthropic、Gemini、OpenAI 三种视觉协议都有明确翻译", () => {
  assert.match(engine, /type: "image", source: \{ type: "base64", media_type:/);
  assert.match(engine, /inline_data: \{ mime_type:/);
  assert.match(engine, /type: "image_url", image_url:/);
  assert.match(engine, /const wireMessages = \(messages \|\| \[\]\)\.map/);
});

test("线上群聊也发送真图，并让本轮所有成员看到同一份视觉输入", () => {
  assert.match(components, /const \[groupPhotoImgs, setGroupPhotoImgs\]/);
  assert.match(components, /imageRef = await imgToVault\(_gAll\[k\]\)/);
  // 照片卡改走 ChfImg（img_ 读本机图库，iv_ 仍走 resolveImg 从 IndexedDB 取像素）
  assert.match(components, /h\(ChfImg, \{ k: m\.imageRef/);
  assert.match(components, /const u = isIdb \? u0 : \(typeof resolveImg === "function" \? resolveImg\(k\) : k\);/);
  assert.match(app, /const groupImageDataUrls = await freshImageDataUrls\(tail,/);
  assert.match(app, /groupImageDataUrls\.length \? \{ imageDataUrls: groupImageDataUrls \}/);
  assert.match(app, /请所有在场成员直接看图后自然回应/);
});

test("单人和群线下都能展示真图，临时附这一批新发的给模型", () => {
  assert.match(components, /onSendPhoto\(\{ kind: "photo", imageRef/);
  // v57.79 起这个抽屉不只「给 Ta 看一张」，还能【当场拍一张】，所以标题改成了「照片」。
  // 别再冻标题那几个字——要守的是【两处线下都有这么一个能选图、能发出去的抽屉】。
  assert.equal((components.match(/photoOpen && sheet\("照片",/g) || []).length, 2, "单人线下和群线下各要有一个照片抽屉");
  assert.equal((components.match(/h\(OfflinePhotoPicker, /g) || []).length, 2, "两处都接公共照片表单");
  assert.equal((components.match(/onClick: sendPhoto, disabled: !photoImg \|\| sending/g) || []).length, 1, "发送按钮实现只保留一份");
  assert.match(app, /const offImageDataUrls = \[\]/);
  assert.match(app, /const gOffImageDataUrls = \[\]/);
  assert.equal((app.match(/await freshImageDataUrls\((_windowMsgs|_gWindow),/g) || []).length, 2, "两处线下都走公共的 freshImageDataUrls");
  assert.match(engine, /用户刚展示了真实照片/);
  assert.match(engine, /用户刚给在场所有人展示了真实照片/);
});

// 小剧场出图必须走 buildPhotoPrompt，否则角色的 photoStyle（写实/二次元/跟随参考图）
// 与身份锁、解剖锁全部丢失（Lisa 2026-08-18：银龙设了写实却一直出二次元厚涂）
test("小剧场剧照复用角色画风与身份锁", () => {
  const theater = fs.readFileSync(path.join(__dirname, "..", "js", "theater.js"), "utf8");
  assert.match(theater, /buildPhotoPrompt\(styledChar, sceneDesc, null, \{ kind: duo \? "duo" : "other"/);
  // v53.42 起改为「这条线自己的一套行头并锁死」：清空会让服装每张随机（袍子变女仆装），
  // 照抄主线又会让角色穿着现代便装进 if 线。
  assert.match(theater, /photoOutfit: String\(line\.charOutfit \|\| ""\)\.trim\(\)/, "if 线用自己的行头锁");
  assert.match(theater, /outfit: String\(line\.userOutfit \|\| ""\)\.trim\(\)/, "用户侧行头同样要锁");
  assert.doesNotMatch(theater, /第三人称旁观视角的电影感画面\(绝不是自拍/, "旧的自拼 prompt 必须已经移除");
});

// 合照锁脸(2026-08-18):多图 edits 失败时曾直接退回无参考照的 generations，
// 于是合照必出两个陌生人，而且外面看起来像成功出图。降级必须逐级、且可见。
test("多图参考失败要逐级降级并标记，不许无声丢脸", () => {
  const eng = fs.readFileSync(path.join(root, "js/engine.js"), "utf8");
  assert.match(eng, /refMode === "first"/, "要有只锁一张脸的中间级");
  assert.match(eng, /refMode === "repeat"/, "要试重复 image 字段名");
  // v53.46 起降级按【参考图集合】分级：先丢连贯图，再丢用户的脸，最后才无参考照；
  // 每一级内部再试 image[] / 重复 image 两种字段名。
  assert.match(eng, /sets\.push\(\{ n: 1, how: "duo-single-ref" \}\)/, "要保留只锁一张脸这一级");
  assert.match(eng, /how: opts && opts\.contRef \? "no-continuity" : null/, "连贯图必须最先被丢");
  assert.match(eng, /use\.length > 1 \? \["bracket", "repeat"\] : \["first"\]/, "多图仍要试两种字段名");
  assert.match(eng, /mark\(await attempt\(false\), "no-ref"\)/, "彻底无参考照要打标记");
  const th = fs.readFileSync(path.join(root, "js/theater.js"), "utf8");
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  assert.match(th, /degraded === "duo-single-ref"/, "小剧场要把降级说出来");
  assert.match(app, /degraded === "duo-single-ref"/, "主聊天也要把降级说出来");
});

// 合照锁脸的位置很关键(2026-08-18):sceneDesc 会被塞到 prompt 末尾并冠以「场景/正在做什么」，
// 身份指令挂在那里压不住前面一大段设定，必须前置；engine 侧另有参考图对应关系兜底。
test("合照必须说明哪张参考图是谁，且锁脸前置", () => {
  const eng = fs.readFileSync(path.join(root, "js/engine.js"), "utf8");
  assert.match(eng, /第一张参考图是「" \+ cName \+ "」本人，第二张参考图是「" \+ uName \+ "」本人/);
  assert.match(eng, /两张脸绝不许互换、混合或平均化/);
  const th = fs.readFileSync(path.join(root, "js/theater.js"), "utf8");
  assert.match(th, /buildPhotoPrompt\(b\.styledChar, sceneDesc, null, \{ kind: b\.duo \? "duo" : "other", me: b\.me, cinematic: true \}\)/, "封面要走共用锁脸管线");
  assert.match(th, /buildPhotoPrompt\(styledChar, sceneDesc, null, \{ kind: duo \? "duo" : "other"/, "剧照要走共用锁脸管线");
  const start = eng.indexOf("function buildPhotoPrompt(char, sceneDesc, st, opts) {");
  const end = eng.indexOf("function buildScenePrompt(", start);
  assert.ok(start >= 0 && end > start);
  const build = new Function('const freshPhotoWearing=()=>"";const freshLiveStateValue=()=>"";const charAge=()=>25;\n'
    // 稀有长相那一段（RARE_LOOK_RE + rareLookLine）照 engine.js 原文抠进来
    + eng.slice(eng.indexOf("const RARE_LOOK_RE ="), start) + eng.slice(start, end) + '\nreturn buildPhotoPrompt;')();
  const prompt = build({ name: "角色甲", refPhoto: "iv_actor" }, "庭院合照", null,
    { kind: "duo", cinematic: true, me: { name: "用户乙", refPhoto: "iv_user" } });
  assert.ok(prompt.startsWith("【首要任务：人物身份】"), "真正送出的提示词必须身份前置");
  assert.match(prompt, /第一张参考图是「角色甲」本人，第二张参考图是「用户乙」本人/);
  assert.match(prompt, /两张脸绝不许互换、混合或平均化/);
  assert.doesNotMatch(th, /sceneDesc = faceLock/, "锁脸不能再埋回 sceneDesc 里");
});

// 图像接口的内容审核(2026-08-18):把当轮正文原样喂给出图接口，亲密戏会被判违规，
// 且两张真人参考照 + 亲密文本审得更严 —— 单张能过、合照过不了就是这么来的。
test("剧照 prompt 要过滤明确内容并声明画面尺度", () => {
  const th = fs.readFileSync(path.join(root, "js/theater.js"), "utf8");
  assert.match(th, /rows\.filter\(m => !explicit\(m\.content\)\)/, "明确内容不能进图像 prompt");
  assert.match(th, /offlineRegisterExplicitText/, "复用线下那套明确内容判定，别另造一套");
  assert.match(th, /【画面尺度】/, "要显式声明画面必须可公开展示");
  assert.match(th, /两人此刻正对着彼此/, "全被过滤掉时要有兜底描述，不能给空场景");
  assert.match(th, /内容政策\|content policy/, "审核类失败要能被识别并给出可操作提示");
});

// 同一场戏里衣服不许变（2026-08-18 Lisa：袍子突然变女仆装）。
// 合照分支原本明写「每张可以不一样」，那是为日常自拍写的，一场戏里是灾难。
test("给了行头就锁死，没给才每张随机", () => {
  const eng = fs.readFileSync(path.join(root, "js/engine.js"), "utf8");
  // v69.01：判断提到 duo 分支外面收成 meOutfit（多人合影里的「我」也要用同一份），行为没变
  assert.match(eng, /const meOutfit = String\(\(me && me\.outfit\) \|\| ""\)\.trim\(\);/, "用户侧要支持固定服装锁");
  assert.match(eng, /parts\.push\(meOutfit\n/);
  assert.match(eng, /同一场戏里这身衣服始终不变/);
  assert.match(eng, /每张可以不一样/, "没给行头时仍保留日常合照的随机搭配");
});

// 上游审核(2026-08-18 第二例):报错明说 prompt 太长或措辞敏感。
// 主线人设对 if 线既冗余又污染(整条线就是在替换他的身份)，
// 且过滤只挡情色不挡刀/血,场景一带凶器就整单被拒。
test("剧照 prompt 要控长、滤敏感，并有审核被拒后的简版兜底", () => {
  const th = fs.readFileSync(path.join(root, "js/theater.js"), "utf8");
  assert.match(th, /const ifVisualPersona = \[l\.world \|\| l\.setting, l\.charRole\]/, "剧照只继承脸，视觉身份应来自 IF 世界与角色");
  assert.match(th, /const ifVisualPersona = \[line\.world \|\| line\.setting, line\.charRole\]/, "单张剧照也应使用 IF 视觉身份");
  assert.doesNotMatch(th, /persona: String\(char\.persona \|\| ""\)\.slice\(0, 400\)/, "主线身份不能污染 IF 线");
  assert.match(th, /const VIOLENT_RE = /, "过滤要覆盖暴力血腥，不只情色");
  assert.match(th, /slice\(-240\)/, "剧情摘要要控在短量级");
  assert.match(th, /generateSelfieImage\(minimalPrompt, refList\.slice\(0, duo \? 2 : 1\)\)/, "简版重试要连连贯图一起去掉");
  assert.match(th, /safety\|policy\|内容政策\|too long\|sensitive\|reject/, "只对审核类错误重试，别把真故障也重试一遍");
  assert.doesNotMatch(th, /minimalPrompt = [\s\S]{0,400}recent/, "简版 prompt 不许再带剧情文本");
});

// 视觉连贯层(2026-08-18，采纳 GPT 架构建议里真正缺的两条):
// ① 上一张生成图作为额外参考，治「十分钟前灰卫衣、现在黑衬衫」;
// ② 随身不摘的配饰单列一条，与换不换衣服无关；地点进实时状态并带时效。
test("连贯参考图与配饰锁", () => {
  const eng = fs.readFileSync(path.join(root, "js/engine.js"), "utf8");
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  const th = fs.readFileSync(path.join(root, "js/theater.js"), "utf8");
  assert.match(eng, /【随身不摘的东西·每张都要有】/, "配饰要独立于服装锁");
  assert.match(eng, /opts\.contRefIndex/, "要告诉模型第几张是连贯参考图");
  assert.match(eng, /构图、姿势、机位、表情必须换新的/, "连贯图不能被复制成同一张");
  assert.match(eng, /以人物参考图为准/, "连贯图与身份冲突时身份优先");
  assert.match(eng, /rp\.indexOf\("img_"\) === 0/, "聊天自拍库的键也要能当参考图");
  assert.match(app, /kind === "selfie" && m\.imgKey && [^;]*?\(Date\.now\(\) - \(Number\(m\.ts\) \|\| 0\)\) < 6 \* 3600000/, "只取近期的自拍当锚");
  assert.match(app, /place: 3 \* 3600000/, "地点要有自己的时效");
  assert.match(app, /refs\.length === 0 && prevShot/, "有原始人物照时，线上不得让上一张错脸污染重 roll");
  assert.match(th, /prevPhoto && refList\.length === 0/, "有原始人物照时，小剧场也不得让上一张错脸污染下一拍");
});

// 提示不许乱扣帽子(2026-08-18 Lisa:「这都能算亲密戏吗」)——
// 过滤器抓到的是刻刀和喘息，属于暴力惊悚，却被一律说成「本拍是亲密戏」。
test("审核提示要分清情色与暴力，别乱扣帽子", () => {
  const th = fs.readFileSync(path.join(root, "js/theater.js"), "utf8");
  assert.match(th, /const isSex = /, "情色判定要独立");
  assert.match(th, /const isViolent = /, "暴力判定要独立");
  assert.match(th, /本拍有刀具或惊悚描写/, "命中暴力时要如实描述");
  assert.doesNotMatch(th, /spicy \? "\(本拍是亲密戏/, "旧的一律扣亲密戏必须已移除");
});

// TDZ 守卫(2026-08-18):连贯参考图接线时把 prevPhoto 写在了 prompt 之后，
// node --check 查不出来，线上直接「Cannot access 'prevPhoto' before initialization」。
// 声明顺序是运行期语义，这里用静态位置把它钉住。
test("连贯参考图必须在 prompt 组装之前声明", () => {
  const th = fs.readFileSync(path.join(root, "js/theater.js"), "utf8");
  // 必须在 genPhoto 的函数体内比：封面(genCover)里也有一句 buildPhotoPrompt，
  // 拿全文 indexOf 会比到它头上，变成假报警（v53.88 踩到）。
  const genPhotoBody = th.slice(th.indexOf("const genPhoto = async"), th.indexOf("// 存进手机系统相册"));
  assert.ok(genPhotoBody.indexOf("const prevPhoto") > -1, "genPhoto 里得有 prevPhoto");
  assert.ok(genPhotoBody.indexOf("const prevPhoto") < genPhotoBody.indexOf("const prompt = typeof buildPhotoPrompt"),
    "theater: prevPhoto 要先于 prompt 声明");
  const app = fs.readFileSync(path.join(root, "js/app.js"), "utf8");
  const onlinePhotoBody = app.slice(app.indexOf("const prevShot"), app.indexOf("const out = await generateSelfieImage", app.indexOf("const prevShot")));
  assert.ok(onlinePhotoBody.indexOf("const prevShot") < onlinePhotoBody.search(/const prompt = buildPhotoPrompt\((?:char|sub),/),
    "app: prevShot 要先于 prompt 声明");
});

// 刀具不该只是「删掉了事」(2026-08-18 Lisa:不能像亲密戏一样画前一拍或后一拍吗)。
// 敏感原文仍不能进 prompt——上游审核读的就是原文——但删完必须给替代方案，
// 否则这一拍被掏空，画不出任何属于它的东西。
test("敏感内容删掉后要改画相邻的一瞬，而不是留白", () => {
  const th = fs.readFileSync(path.join(root, "js/theater.js"), "utf8");
  assert.match(th, /【这一拍要改画相邻的一瞬】/, "两类敏感内容都要给出替代拍法");
  assert.match(th, /hitSex \|\| hitViolent/, "刀具与亲密走同一条替代路径");
  assert.match(th, /不出现凶器、伤口、血迹与尸体/, "画面尺度要显式覆盖暴力，不只情色");
  assert.match(th, /const fallbackCue = /, "全被过滤时要有真正的场景兜底");
});

// 她 2026-10-11：群友连发好几张，TA 只看到最后一张——连发的那一批要全给
test("freshImageRefs：上次开口之后的那一批全给，封顶；没新图就带最近两张", () => {
  const i = engine.indexOf("const FRESH_IMG_CAP"), j = engine.indexOf("async function expandMessageImages(");
  const f = new Function(engine.slice(i, j) + "\nreturn freshImageRefs;")();
  const refs = m => m.r || [], reply = m => m.role === "assistant";
  const batch = [{ role: "user", r: ["a"] }, { role: "assistant" }, { role: "user", r: ["b"] }, { role: "user", r: ["c", "d"] }, { role: "user", r: ["e"] }];
  assert.deepEqual(f(batch, refs, reply), { refs: ["b", "c", "d", "e"], dropped: 0 });
  const many = [{ role: "assistant" }].concat("12345678".split("").map(x => ({ role: "user", r: [x] })));
  assert.deepEqual(f(many, refs, reply), { refs: ["3", "4", "5", "6", "7", "8"], dropped: 2 });
  const none = [{ role: "user", r: ["x"] }, { role: "user", r: ["y", "z"] }, { role: "assistant" }, { role: "user" }];
  assert.deepEqual(f(none, refs, reply), { refs: ["y", "z"], dropped: 0 });
});

// 移出那颗挪到图片正下方，底下留空——浏览器自己的看图工具条会盖住屏幕最底下（她 2026-11-01 群友截图）
{
  const assert = require("node:assert/strict");
  const scr = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "screens-ui.js"), "utf8");
  const seg = scr.slice(scr.indexOf("function LocalPhotoLibrary("), scr.indexOf("function HomeLayoutProbe("));
  const img = seg.indexOf('alt: preview.caption || "照片"'), drop = seg.indexOf('"data-wk": "localphotodrop"'), area = seg.indexOf('"data-wk": "textarea", value: shareCaption');
  assert.ok(img > 0 && drop > img && drop < area, "移出就在图片下面，排在照片桥那块前面");
  assert.match(seg, /padding: "20px 20px 120px", overflowY: "auto"/);
  assert.doesNotMatch(seg, /"仅移出本机照片库"/);
}

// 移出过的，「找回以前聊天里的照片」不再收回来（她 2026-11-01 群友：「移除照片之后，然后再刷新就还能移回来」）
{
  const assert = require("node:assert/strict");
  const engine = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "engine.js"), "utf8");
  const app = require("fs").readFileSync(require("path").join(__dirname, "..", "js", "app.js"), "utf8");
  assert.match(engine, /st\.delete\(k\); if \(String\(k\)\.indexOf\("gone:"\) !== 0\) st\.put\(\{ imageRef: "gone:" \+ k, gone: true/);
  assert.match(engine, /\.filter\(r => r && !r\.gone\)\.sort\(/, "条子不进列表");
  assert.match(engine, /async function idbAlbumGoneSet\(\)/);
  const col = app.slice(app.indexOf("window.__collectMyOldPhotos = async"), app.indexOf("window.__openFromNotif"));
  assert.match(col, /gone = await idbAlbumGoneSet\(\)/);
  assert.match(col, /!have\.has\(m\.imageRef\) && !gone\.has\(m\.imageRef\)/);
}

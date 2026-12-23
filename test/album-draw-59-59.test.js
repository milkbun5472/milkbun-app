const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const ph = (fs.readFileSync(path.join(root, "js", "phone.js"), "utf8") + "\n" + fs.readFileSync(path.join(root, "js", "phone-ui.js"), "utf8"));
const ap = fs.readFileSync(path.join(root, "js", "app.js"), "utf8");
const view = ph.slice(ph.indexOf("function AlbumView("), ph.indexOf("function ReadingView("));
const { phonePhotoSig } = require(path.join(root, "js", "phone.js"));

// 她 2026-09-01：「查手机相册放进我的收藏后可以给他一个按钮生成真图吧宝宝，
// 就按图上的 prompt 生成」。
test("画图按钮只长在【我收着的】那几张上", () => {
  const i = view.indexOf("onDrawPhoto ? h(\"button\"");
  assert.ok(i > 0, "详情页没有画图按钮");
  // 前面必须先问一句「这张收着了吗」
  assert.match(view.slice(Math.max(0, i - 60), i), /isSaved\(photo\) &&/,
    "没收着的照片也给了按钮——二十五张各画一次等于劝人烧额度");
});

test("按钮说清楚这一下要花一次画图", () => {
  assert.match(view, /正在画…（这一步会调一次画图）/, "转圈时没说这一步在调模型");
  assert.match(view, /"把这张画出来"/, "没有第一次画的说法");
  assert.match(view, /"再画一张"/, "画过之后按钮没换说法");
});

// 详情页和缩略图翻的都是本轮 items（每次刷新整份重生成），画好的图挂在
// x_phoneKeep 那条记录上——两边都得看一眼，否则画完当场还是程序化缩略图。
test("真图两处都认：本轮这一张身上没有，就去收藏那条记录上找", () => {
  assert.match(view, /const keptOf = p => saved\.find\(s => sig\(s\) === sig\(p\)\) \|\| null;/,
    "没有按指纹找收藏里那条记录的路");
  assert.match(view, /const drawnRef = p => \{ const k = keptOf\(p\); return p\.imageRef \|\| \(k && k\.imageRef\) \|\| ""; \};/,
    "imageRef 只看了本轮这一张");
  assert.match(view, /const drawnUrl = p => \{ const k = keptOf\(p\); return p\.imageUrl \|\| p\.imgUrl \|\| \(k && k\.imageUrl\) \|\| ""; \};/,
    "imageUrl 只看了本轮这一张");
  const art = view.slice(view.indexOf("const art = (it, radius, bare)"), view.indexOf("const tile = "));
  assert.match(art, /drawnUrl\(it\)/, "缩略图不认收藏里那张真图");
  assert.match(art, /drawnRef\(it\)/, "缩略图不认收藏里那个 imageRef");
});

test("画完当场就能看见：keep 是自己的 state，写完得再读一遍", () => {
  assert.match(view, /Promise\.resolve\(onDrawPhoto\(p, sig\(p\), override\)\)\.then\(\(\) => \{[\s\S]{0,200}setKeep\(k\);/,
    "画完没有重读 x_phoneKeep，按钮和图都不会变");
  // ⚠️她 2026-09-10：「他说画好了但是图不会动，要我重开 app 进一次才会替换」。
  //   正看着的这一张是 photo 那份快照，drawnRef 先看 p.imageRef——把新 ref 盖回快照。
  assert.match(view, /setPhoto\(cur => \(cur && sig\(cur\) === sig\(p\)\)/,
    "画完没把新 ref 盖回手上这份快照，得重开 app 才换图");
  // 图库的键要当场解得出来：缓存里没有＝这一屏拿到空串
  assert.match(draw, /!resolveImg\(ref\) && typeof _imgCache === "function"/);
  assert.match(draw, /_imgCache\(\)\.set\(ref, URL\.createObjectURL\(out\.blob\)\)/);
});

test("送去画之前先让文字模型把这句中文读懂", () => {
  // 她 2026-09-10：「不要那么多禁令，还是说我们让他生图之前先思考这个的语义？」
  // 图像模型不读语义，会读中文的是文字模型——多花一次很便宜的文字调用换一句英文描述。
  const eng = fs.readFileSync("js/engine.js", "utf8");
  assert.ok(eng.indexOf("async function scenePhotoBrief(") > 0, "没有那一步「先想清楚这张是什么」");
  assert.match(eng, /【这张照片是什么样的·以这一句为准】/);
  assert.ok(eng.indexOf("【这张照片是什么样的") < eng.indexOf('(body ? "【画的就是这个】"'),
    "英文描述排在中文描述后面，就不是主指令了");
  assert.match(draw, /await scenePhotoBrief\(bgActiveRef\.current, \{ scene, me: char\.remark \|\| char\.name, other: userName\(profile\) \}\)/);
  assert.match(draw, /buildScenePrompt\(char, scene, \{\s*\n\s*brief,/);
  // 要不到就照旧走中文那条路，不许挡着她画图
  assert.match(eng, /catch \(e\) \{ return ""; \}/);
});

test("描述点名哪个部位，就把英文构图指令顶到最前面", () => {
  // 她 2026-09-10 第四次拍图：写「搭在深灰色 T 恤胸口位置」，画出来手搭在被子上、框的是腿。
  const eng = fs.readFileSync("js/engine.js", "utf8");
  assert.match(eng, /【框哪一块】/);
  assert.match(eng, /framing: close on the upper chest and collarbone/);
  // ⚠️她 2026-09-10：「不要那么多禁令」——构图只说拍什么，不列一串 NOT
  assert.ok((eng.match(/NOT the/g) || []).length === 0, "又堆回一串禁令了");
  assert.ok(eng.indexOf("const PART_HINTS = [") > 0, "没有部位→英文构图的对照表");
  // 这一段必须在【画的就是这个】之前立住构图
  assert.ok(eng.indexOf("【框哪一块") < eng.indexOf('(body ? "【画的就是这个】"'),
    "构图指令排在描述后面，等于先让模型自由发挥再补一句");
});

// 指纹必须是模块级的一份：App 那边要按同一个指纹把图挂回那条记录上。
test("照片指纹一处算，两处用", () => {
  assert.ok(ph.indexOf("function phonePhotoSig(") > 0, "指纹没有提成模块级函数");
  assert.match(view, /const sig = phonePhotoSig;/, "AlbumView 又自己写了一份指纹");
  assert.match(ph, /photoSig: phonePhotoSig/, "PhoneKit 没把指纹发出去，App 那边只能再抄一份");
  // 2026-11-04 起有 id 也连同内容一起算：模型会给一整页写同一个 id，只认 id 画一张就盖掉所有
  assert.notEqual(phonePhotoSig({ id: "p1", caption: "雨" }), phonePhotoSig({ id: "p1", caption: "雪" }));
  assert.equal(phonePhotoSig({ caption: "窗外那场雨", date: "2026-08-30", desc: "没关的窗" }),
    "窗外那场雨|2026-08-30|没关的窗");
  // 排序变了不该被当成另一张
  assert.equal(phonePhotoSig({ caption: "a", date: "d", desc: "x" }), phonePhotoSig({ caption: "a", time: "d", desc: "x" }));
});

const draw = ap.slice(ap.indexOf("const drawKeptPhoto = async"), ap.indexOf("const askCharAboutItem ="));
test("走 buildScenePrompt 那条路，不走【画一个人】那份说明书", () => {
  assert.ok(draw.length > 200, "app.js 里没有 drawKeptPhoto");
  // ⚠️空景／局部两档【同一份说明书】，只换那道铁律（body 开关）——
  //   相册里那些「一只手搭在胸口」的照片走空景会跟 no hands 铁律正面打架。
  assert.match(draw, /buildScenePrompt\(char, scene, \{/,
    "没走 buildScenePrompt——buildPhotoPrompt 是画人的说明书，外挂一句「不要有人」压不住它");
  assert.match(draw, /forText: false, body: whoK === "part" \|\| \(whoK !== "none" && bodyish\),/);
  // 2026-10-31：TA自己露脸、有参考照的那种才走画人那份（锁脸）；空景／局部照旧
  assert.ok(draw.indexOf("buildPhotoPrompt") < 0 || /faceShot \? buildPhotoPrompt\(/.test(draw), "又拿画人那份说明书去画景了");
  assert.match(draw, /\[photo\.caption, photo\.desc\]/, "没按这张照片自己写的东西画");
  assert.ok(draw.indexOf("photo.thought") < 0, "把他对这张照片的想法也塞进画图指令了");
});

test("画好的图挂回收藏，不写进 phones", () => {
  assert.ok(draw.indexOf("savePhoneApp") < 0 && draw.indexOf("setPhones") < 0,
    "写进了 phones——查手机每次刷新整份重生成，下一次刷新连图带记录一起没了");
  assert.match(draw, /saveJSON\("x_phoneKeep"/, "没写回 x_phoneKeep");
  assert.match(draw, /window\.PhoneKit && window\.PhoneKit\.photoSig/, "app 这边又自己算了一套指纹");
  // 找不到那条记录时要补进去，否则图存了却没人指向它
  assert.match(draw, /prev\s*\?[\s\S]*?:\s*\[\{ \.\.\.photo, imageRef: ref, imageUrl: url, _at: Date\.now\(\) \}, \.\.\.list\]/,
    "收藏里找不到这张时没有兜底，图会白画一次");
});

test("画好的图要存进【图库】，不是聊天自拍那个仓", () => {
  // ⚠️她 2026-09-10 拍图给我看：toast 说「画好了」，位置上是一个碎图标。
  //   病根是两个仓：图存进了聊天自拍仓（img_pk_ 键），可相册渲染走 resolveImg——
  //   **它只认图库的 iv_ 键**，img_pk_ 原样返回，于是 <img src="img_pk_…"> 画不出来。
  assert.match(draw, /const du = await blobToDataUrl\(out\.blob\);/);
  assert.match(draw, /ref = await imgToVault\(du\);/, "没走图库那条路");
  assert.doesNotMatch(draw, /idbImgPut\(ref, out\.blob\)/, "又存回聊天自拍那个仓了");
  // 图库写不进去就退回内联，别把一个画不出来的键存下来
  assert.match(draw, /if \(String\(ref\)\.indexOf\("iv_"\) !== 0\) \{ url = du; ref = ""; \}/);
  // v66.61 之前存下的那些 img_ 键：读的时候异步捞一把，不用她再花一枪重画
  const ph2 = (fs.readFileSync("js/phone.js", "utf8") + "\n" + fs.readFileSync("js/phone-ui.js", "utf8"));
  assert.match(ph2, /const legacy = String\(ref \|\| ""\)\.indexOf\("img_"\) === 0;/);
  assert.match(ph2, /idbImgGet\(k\)\.then\(b => \{/);
});

test("正画着的那一张才转圈，同屏别的按钮不跟着转", () => {
  assert.match(ph, /drawing === sig\(photo\)/, "drawing 被当成 true\/false 用了");
  assert.match(ph, /onDrawPhoto: \(photo, key, override\) => onDrawPhoto && onDrawPhoto\(char, photo, key, override\)/,
    "liveCtx 没把 onDrawPhoto 接下去");
  assert.match(ph, /drawing: drawingPhoto \|\| ""/, "liveCtx 没把正在画的那张接下去");
  assert.match(ph, /onDrawPhoto: ctx\.onDrawPhoto, drawing: ctx\.drawing/, "album 那一行没往下发");
  // ⚠️中间后来插进了 onPhotoEdit（回收站进出，她 2026-09-10），两条各自钉住就行
  assert.match(ap, /onDrawPhoto: _v\(drawKeptPhoto\),/, "PhoneCarry 没拿到 onDrawPhoto");
  assert.match(ap, /drawingPhoto: gen\.phoneShot \|\| "",/, "PhoneCarry 没拿到 drawingPhoto");
});

test("没配图像 API 时先说一声，不白转一圈", () => {
  assert.match(draw, /if \(!\(typeof imgApiReady === "function" && imgApiReady\(\)\)\) \{/,
    "没配图像 API 就直接去调了");
  // ⚠️她 2026-09-10：「收藏的生图生不出来」——最常见的其实是【配好了没启用】
  //   （v65.16 之后保存不再等于设为主用）。一句「去配一下」等于什么都没说。
  assert.match(draw, /图像 API 配好了但没启用/);
  assert.match(draw, /少了 key/);
  assert.match(draw, /String\(\(e && e\.message\) \|\| e \|\| "重试"\)\.slice\(0, 120\)/, "报错要带着那句原话");
  assert.match(draw, /if \(gen\.phoneShot\) return false;/, "同时能点起两张，第二张会把第一张的 busy 覆盖掉");
});

test("相册这张是【他自己拍的】：谁的手、谁的胸口，不能弄混", () => {
  // 她 2026-09-10 拍图指出来的：「生成出来的确实符合下面小字说的，但是语义不对，
  // 应该是别人（我）的手搭上去而不是他自己的」。
  // ⚠️两处一起错：① 走的是【空景】那一档（带着 no hands / no body parts 的铁律），
  //   跟「一只手搭在胸口」正面打架；② 谁是「我」、谁是「她」压根没说。
  const eng = fs.readFileSync("js/engine.js", "utf8");
  assert.match(eng, /【谁拍的·画面里谁是谁·镜头在哪儿】/);
  assert.match(eng, /another person's hand resting on the subject's own chest/);
  assert.match(eng, /描述里点名哪一处，画面主体就是那一处；姿势也照描述来/);
  // 有身体部位的走【不露脸的局部照】那一档，同一份说明书只换那道铁律
  assert.match(draw, /const bodyish = \/手\|指\|腕/);
  assert.match(draw, /&& bodyish\),/);
  assert.match(draw, /pov: \{ me: char\.remark \|\| char\.name, other: userName\(profile\) \}/);
});

test("「再画一张」得真是另一张；给回同一张就说出来", () => {
  // 她 2026-09-10：「显示画好了但是 override 不了现在这张」。
  // ⚠️不是存坏了：同一段提示词喂回去，很多站子会稳定吐回同一张图——
  //   存进图库按内容取哈希，于是键一样、objectURL 一样，屏幕当然一动不动。
  assert.match(draw, /const again = !!\(prevKept && \(prevKept\.imageRef \|\| prevKept\.imageUrl\)\);/);
  assert.match(draw, /【这是重画的一张】同一件事，换个拍法/);
  // 真的一样就别说「画好了」——她盯着一张没变的图只会以为是这儿坏了
  assert.match(draw, /toast\(same \? "模型又给了同一张，再点一次试试" : "画好了"\)/);
});

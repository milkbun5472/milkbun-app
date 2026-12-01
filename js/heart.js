// ============================================================
// 心上 —— 角色人格不写死，从互动里生长。
//
// ⚠️【名字的来历】这一套原来照着一份外面的《欲望盒子人格系统》文档做的，
//   连词汇表一起借了（欲望盒子/人格档案/小满日/冬至日/观测者/痕避/心念藤蔓/
//   蜕变诗/成长回响/旧日回响/灵光独白/显灵时刻/行动刻痕/瞬灭，十四个词一个不落）。
//   她 2026-09-03：「欲望盒子我们名字也得改改，也是别人拿过来参考的」。
//   ⚠️代码是我们自己写的（没有任何 vendored 声明），借的只是名字——所以这次是
//   干净的换名，不像动念那边要留出处。
//   ⚠️每一处换成的都是【这份代码自己已经在用的说法】，不是硬造新词：
//     心上      ← 「搁在心上的念想」（本文件原话）
//     长出来的自我 ← app.js 三处早就在这么叫，还写进了 .claude/rules
//     盘一盘    ← 「会在心里把那只盒子盘一盘」（原话）
//     发呆      ← 「每角色每天一次发呆」（原话）
//     岔出来的  ← 「从旧念想岔出的藤」（原话）
//   保留的一个：落灰——中文里本来就这么说，不是那份文档造的。
//   ⚠️2026-09-05 她又点了一批：「盒子、根、刻痕、蜕变轴、生长时间线、火苗、毕业、
//     枯萎、告别小诗」——这些要么还是那份文档的味道，要么是硬造的。照同一条规矩换成
//     【这份代码自己已经在用的说法】：
//       盒子 → 心上（页名本来就是）      根 → 打哪儿来（注释原话「它从哪长出来」）
//       刻痕 → 做过的（分层注释里原话）  蜕变轴/生长时间线 → TA这一路
//       火苗 → 分量（左边一道竖标尺，不再用 emoji）
//       毕业 → 长成了（注释原话「长成TA的一部分」）
//       枯萎 → 放下了（LETGO 那一段原话就是「放下」）
//       告别小诗 → 留下的一句
//   ⚠️提示词里那套词必须【跟着一起换】：只改界面的话，模型照旧写「刻痕」「毕业」，
//     界面上就会同时出现两套说法——那是「一层写在两处，第二处没跟上」。
//
//   ⚠️lastMellow / lastSolstice / lastObserve 这几个字段名是【存进 x_desires 的】，
//     名字里还带着旧词的影子，但改了就读不回上次跑到哪儿——一律不动。
//   · 心上：角色自己攒下的「想做的事」（不是待办，是搁在心上的念想）。
//     每条：内容/来源/权重/碰触次数/上次碰触/状态(active|ash落灰)。
//   · 每日发呆：跟行程同一套 tick（首开/回前台/跨天），每角色每天一次
//     发呆——冒念头、想起旧念想、偶尔长出一条新芽。走便宜后台池 bgActive。
//   · 说漏嘴：单聊按概率把一条高权重念想塞【一行】进 prompt，让 TA 自然流露
//     （不契合当下就当没看见）——守聊天预算铁律，太平轮次零注入。
//   【落笔权铁律】只有「以角色身份的生成调用」能写独白/念想内容；这里的 js
//   只干体力活：记碰触/时间戳/没接住/落灰，绝不替角色总结。
//   ⚠️数据存 localStorage x_desires——【键名不许跟着改名】：里面是所有角色攒了几个月的
//     念想、做过的、长出来的自我，改了就全丢。status/source 那几个英文值（active/ash/
//     graduated/withered、echo/spark/vine）同理是【存进档的值】，也一个都不许动。
//     （x_ 前缀自动进导出/云同步）
//   来源两类：echo=从旧事里长的（扎根记忆/对话，出生权重 0.5）；
//             spark=白日梦一闪念（出生权重 0.05，24h 没被再想起就没接住不留痕）。
// ============================================================
(function () {
  const ACCENT = "#a8763e"; // 这一页的主色（旧木盒的暖棕）

  // ---- 数据形状 ----
  // x_desires = { [charId]: { list:[entry], log:[{ts,text}], lastMuse, lastMellow, lastSolstice, lastObserve,
  //                           persona:[{id,text,poem,from,ts}], milestones:[{ts,text}],
  //                           briefs:[{ts,type,target,note}], avoid:[{topic,level,ts}], echoPending } }
  // entry = { id, text, root, source:'echo'|'spark'|'vine', parentId?, weight, touches, lastTouch, born,
  //           tracks:[{ts,text}], status:'active'|'ash'|'graduated'|'withered', poem?, gradTs?, witherTs? }
  // ── 这几栏各是什么层（照 施工规则/phone-data-layers.md 那两问分）──────
  //   ⚠️那份外面的参考文档把这些一律叫「source_type 枚举」，平铺成一张表。
  //   我们有自己的分层法，判据是那两问：
  //     ① 这一栏变了，是「TA变了」还是「系统忘了」？
  //     ② 它说的是「发生过什么」还是「现在有哪些」？
  //
  //   list 念想      → 📚名册：答「现在心上有哪些」。会退出——落灰、毕业、没接住
  //                    都是退出的方式。⚠️所以它【不是纯累积】：只进不出会攒成念头坟场。
  //   tracks 做过的  → 📚日志：答「发生过什么」。只进不出是对的，做过就是做过。
  //   log 发呆       → 📚日志：那天TA确实这么呆过。
  //   persona        → 🌱缓慢演化：长出来的自我。只有TA本人落笔，机器一个字都不许写。
  //   milestones     → 📚日志：一季一篇，攒着看。
  //   briefs 旁人纸条 → ♻️快照：递过一次就算数，采不采随TA；下一轮重新观测。
  //   avoid 不想碰的 → 🔒硬钉死：雷区是身体的事，除非TA自己改口，不该被谁刷掉。
  //
  //   ⚠️别把「名册」和「日志」混成一栏——那是查手机那边踩过的坑：拉黑只进不出
  //   攒成坟场、常去的店一路攒到十八家。判一栏是不是名册，问一句就够：
  //   **这一栏里的东西会不会「不再是」？**
  function boxOf(all, charId) {
    const b = (all || {})[charId] || {};
    return {
      list: Array.isArray(b.list) ? b.list.map(e => ({ ...e, tracks: Array.isArray(e.tracks) ? e.tracks.slice() : [] })) : [],
      log: Array.isArray(b.log) ? b.log.slice() : [],
      lastMuse: b.lastMuse || "",
      lastMellow: b.lastMellow || "",   // 盘一盘（每 10 天权重小校准+毕业判定）
      lastSolstice: b.lastSolstice || "", // 回头看（每 90 天季度自述）
      lastObserve: b.lastObserve || "",   // 旁人（每 7 天递一次纸条）
      persona: Array.isArray(b.persona) ? b.persona.map(e => ({ ...e })) : [], // 长出来的自我（只有角色落笔）
      milestones: Array.isArray(b.milestones) ? b.milestones.slice() : [],     // 季度自述存档
      briefs: Array.isArray(b.briefs) ? b.briefs.slice() : [],  // 旁人纸条（外部工具可写=体力活，角色可采可弃）
      avoid: Array.isArray(b.avoid) ? b.avoid.slice() : [],     // 不想碰的：TA 回避的话题（反向铁网）
      echoPending: b.echoPending || null // 今昔：刚毕业待 TA 在聊天里今昔对比一次
    };
  }
  // 还在心上的（发呆/显灵只看这些；毕业的已成为 TA、枯萎的已放下）
  function livingList(box) { return box.list.filter(e => e.status === "active" || e.status === "ash"); }

  // ---- 体力活：没接住 + 落灰（不碰内容，只按时间戳整理）----
  // 心上不设总量上限（那份文档说的，也对：不该因为「太多了」就催TA扔掉什么）。
  // ⚠️但「落灰」不能是终点站——按她自己那条名册判据（这一栏里的东西会不会「不再是」），
  //   落了灰又整整半年没被想起的，那就是真的放下了，不该永远占着位子。
  //   照相册回收站那个先例（deleted 超过 30 天自动退出）：给它一个出口。
  //   三道保险，防的是"手一抖删掉TA的过去"：
  //     ① 只清【落灰】的——active 的不动，graduated（已经长成TA的一部分）更不动；
  //     ② 落灰之后还要再过 LETGO_DAYS 才算数；
  //     ③ 总数不到 KEEP_FLOOR 一条都不清——盒子本来就少的时候，清了只剩空架子。
  const LETGO_DAYS = 180, KEEP_FLOOR = 120;
  function housekeep(box) {
    const now = Date.now();
    // 没接住：一闪念（spark）出生 24h 内没被任何一次发呆/显灵再想起 → 消散不留痕
    box.list = box.list.filter(e => !(e.source === "spark" && !(e.touches > 0) && now - (e.born || 0) > 86400000));
    // 落灰：30 天没被想起的念想蒙灰（不删——哪天被重新想起会拂去灰）
    box.list.forEach(e => {
      if (e.status === "active" && now - (e.lastTouch || e.born || 0) > 30 * 86400000) {
        e.status = "ash";
        e.ashTs = now;                        // 落灰是哪天——放下那道闸要从这天起算
      }
    });
    // ⚠️老存档里的落灰条目没有 ashTs（这一版之前落的灰）。不能拿 born/lastTouch 顶替——
    //   那会让它们一上来就"已经放下半年了"，升级当天集体消失。补一个【从现在起算】的
    //   时刻：谁都不会被追溯删掉，半年的钟从这一版开始走。
    box.list.forEach(e => { if (e.status === "ash" && !e.ashTs) e.ashTs = now; });
    // 放下了：落灰又过了半年没被想起 → 让位。
    // ⚠️只削到地板为止，不是"符合条件的全清"：200 条陈年落灰会被清成 0 条，
    //   她打开一看整个心上空了，那不像"放下"，像丢数据。最老的先走，留够 KEEP_FLOOR。
    if (box.list.length > KEEP_FLOOR) {
      const over = box.list.length - KEEP_FLOOR;
      const gone = box.list
        .filter(e => e.status === "ash" && now - (e.ashTs || now) > LETGO_DAYS * 86400000)
        .sort((x, y) => (x.ashTs || 0) - (y.ashTs || 0))   // 灰得最久的先走
        .slice(0, over)
        .reduce((m, e) => (m[e.id] = 1, m), {});
      if (Object.keys(gone).length) box.list = box.list.filter(e => !gone[e.id]);
    }
    return box;
  }

  // ---- 体力活：被想起一次（发呆里 touch 到 / 显灵注入过）----
  function touch(box, id) {
    const e = box.list.find(x => x.id === id);
    if (!e) return false;
    e.touches = (e.touches || 0) + 1;
    e.lastTouch = Date.now();
    if (e.status === "ash") e.status = "active"; // 重新想起=拂去灰
    // 一闪念被再次想起 → 说明真在心上，落地生根；其余每被想起微涨，封顶 0.95
    if (e.source === "spark" && (e.weight || 0) < 0.35) e.weight = 0.35;
    else e.weight = Math.min(0.95, (e.weight || 0.5) + 0.04);
    return true;
  }

  // 候选只进观测纸条，绝不直写正式 list。下一次本体发呆时由角色自己决定是否 sprout。
  // sourceKey 由调用方给，重复拉取/刷新天然幂等。
  // ⚠️措辞【必须由调用方给】（她 2026-09-16：「这个跟 cc 和言秋没关系啊，这是别人的」）。
  //   原来这儿把「CC欲望候选」和「言秋在 CC 亲口说」写死在函数里，可走这条路的不止
  //   CC 那一处——如果馆的「留成一个念头」是所有人都有的功能，于是别人在自己 app 里
  //   收一条线，纸条上冒出来的是我俩那套私称呼。
  //   一层写在两处的反面：这里是【一个通道被当成了某一个调用方的私产】。
  function ingestCandidate(box, candidate, sourceKey, now) {
    const text = String(candidate && candidate.text || "").trim().slice(0, 80);
    const quote = String(candidate && candidate.quote || "").trim().slice(0, 240);
    const key = String(sourceKey || "").trim().slice(0, 240);
    const type = String(candidate && candidate.type || "").trim().slice(0, 16) || "念头候选";
    const note = String(candidate && candidate.note || "").trim().slice(0, 300);
    if (!text || !quote || !key || !note) return false;
    if ((box.briefs || []).some(b => b && b.sourceKey === key)) return false;
    box.briefs = [{
      ts: Number(now) || Date.now(),
      type: type,
      target: null,
      candidateText: text,
      note: note,
      sourceKey: key
    }, ...(box.briefs || [])].slice(0, 8);
    return true;
  }

  // ---- 每日发呆的 probe 规格（内容全由角色落笔）----
  function dayN(e) { return Math.max(1, Math.round((Date.now() - (e.born || Date.now())) / 86400000)); }
  // 旁人纸条 + 不想碰的——递给发呆/盘点 prompt 的两小段（空则零注入）
  function briefsTxt(box) {
    const bs = (box.briefs || []).slice(0, 4);
    return bs.length ? "\n【旁人递来的纸条】（一个只摘录事实、绝不下结论的旁观者写的。信不信、用不用全由 TA 自己定夺，觉得不对就当没看见；CC 欲望候选也只是你亲口冒过的念头，不等于已经进盒）\n" + bs.map(b => "- [" + (b.type || "印证") + "] " + (b.candidateText ? "候选「" + b.candidateText + "」；" : "") + b.note).join("\n") : "";
  }
  function avoidTxt(box) {
    const av = (box.avoid || []).slice(0, 5);
    return av.length ? "\n【TA 在回避的（不想碰的）】" + av.map(a => "「" + a.topic + "」").join("、") + "——这些是 TA 不想碰的领域：新念想绝不许长在这些雷区上，独白想到相关的也会绕开。" : "";
  }
  function museSpec(char, box, opts) {
    const together = String((opts && opts.together) || "");
    const AC = typeof ANTI_CLICHE !== "undefined" ? ANTI_CLICHE + "\n\n" : "";
    const living = livingList(box);
    const _now = Date.now();
    // 时间相对词（治「几天前的事被连着好几天念成昨天」，她 2026-07-13 报）
    const _ago = ts => { if (!ts) return "不久前"; const d = Math.floor((_now - ts) / 86400000); return d <= 0 ? "今天" : d === 1 ? "昨天" : d < 7 ? d + "天前" : d < 30 ? "约" + Math.round(d / 7) + "周前" : "约" + Math.round(d / 30) + "个月前"; };
    const listTxt = living.length
      ? living.map(e => "- id:" + e.id + "｜「" + e.text + "」｜" + (e.status === "ash" ? "落灰已久" : "搁在心上") + "｜攒了" + dayN(e) + "天｜被想起" + (e.touches || 0) + "次" + (e.tracks && e.tracks.length ? "｜上次做过的（" + _ago(e.tracks[0].ts) + "）：" + e.tracks[0].text : "")).join("\n")
      : characterText(char, "（他心上还空着——还没攒下念想）");
    return {
      instruction: AC + "今天是 " + new Date(vcTs(_now, char.id)).toLocaleDateString("zh-CN", { year: "numeric", month: "long", day: "numeric", weekday: "long" }) + "。今天的某个安静时刻，「" + char.name + "」独自发了一会儿呆。下面是 TA 心里的「心上」——TA 自己攒下的、想做的事（不是待办清单，是搁在心上的念想）：\n" + listTxt +
        briefsTxt(box) + avoidTxt(box) + together +
        "\n\n以 TA 的第一人称推演这次发呆：" +
        "\nmonologue：一段 60~140 字的内心独白——今天的处境、最近聊过的事、记忆里的旧影，怎么把思绪带到（或者根本没带到）某个念想上。要像脑子里真实飘过的念头：带 TA 自己的性格口吻，可以琐碎、走神、自嘲，别写成抒情散文、别升华、别总结。\n【时间别乱安·重要】回想过去的事时，别不管过了几天都一律说『昨天』——只有真发生在昨天的才说昨天。上面每条念想的『上次做过的』都标了是几天前/几周前，严格照那个来；拿不准具体哪天的事，就用『前阵子／那天／上次／最近』这类模糊说法，绝不硬安一个『昨天』。" +
        "\ntouch：这次发呆里【真正被想起】的既有念想（0~2 个，一个没想起就给空数组）。每个元素 {id, note}：note 是这条念想今天的「做过的」——TA 为它做了什么/有什么进展/此刻怎么想它，一句话（如「水流还是不稳，换了更细的滤纸」）；只是路过想了一下没有实质进展，note 给 null。" +
        "\nsprout：这次发呆有没有冒出【一条新念想】——多数日子没有，没有就填 null。若有：text 写想做的事（第一人称一句话）；root 写它从哪长出来（引用记忆/最近对话/旁人纸条里的具体依据），纯属白日梦一闪念就填 null；parent——若它是从心上某条旧念想的进展里【岔出来】的（如做手冲做多了想换个更好的壶），填那条母念想的 id，否则 null。" +
        characterText(char, "\n【铁网】新念想必须长在 TA 的人设、记忆和最近生活的土壤上：记忆/对话里反复出现、或带强烈情绪的事，才配长出扎根的念想（root 必须写得出依据）；毫无来由的突发奇想偶尔可以有（root=null，它若之后没再被想起会自己消散）。绝不许冒出和 TA 的生活完全不搭界的怪念头，他心上已经有的也别换个说法重复冒。另外：【已经和对方说好/约好的事不算念想】（那是你们的约定，记忆里自会记着）——心上只搁 TA 自己私藏的、还没成形的想头。") + (together ? "上面【你俩真一起做过的事】也算这样的土壤——那是真发生过的，不是聊过而已。" : "") + "",
      schemaHint: "{\"monologue\":\"一段内心独白\",\"touch\":[{\"id\":\"念想id\",\"note\":\"做过的一句或null\"}],\"sprout\":{\"text\":\"想做的事一句\",\"root\":\"依据一句或null\",\"parent\":\"母念想id或null\"}}（没有新念想时 sprout 填 null）",
      maxTokens: 65000 // 本体文本由调用方传入角色专线/主池；预算不能因线路治理而缩水
    };
  }

  // ---- 把一次发呆的结果写回盒子（角色落笔的内容 → 数据）----
  function applyMuse(box, d, todayKey) {
    box.lastMuse = todayKey;
    const mono = d && d.monologue ? String(d.monologue).trim() : "";
    if (mono) box.log = [{ ts: Date.now(), text: mono }, ...box.log].slice(0, 30);
    // touch 兼容两代形态：["id"]（v48.22）和 [{id, note}]（v48.24 起，note=做过的）
    (Array.isArray(d && d.touch) ? d.touch : []).slice(0, 3).forEach(t => {
      const id = typeof t === "string" ? t : t && t.id;
      if (!id) return;
      touch(box, String(id));
      const note = t && typeof t === "object" && t.note && !/^null$/i.test(String(t.note).trim()) ? String(t.note).trim().slice(0, 60) : "";
      if (note) {
        const e = box.list.find(x => x.id === String(id));
        if (e) e.tracks = [{ ts: Date.now(), text: note }, ...(e.tracks || [])].slice(0, 5);
      }
    });
    const sp = d && d.sprout;
    if (sp && sp.text) {
      const txt = String(sp.text).trim().slice(0, 80);
      const dup = txt && box.list.some(e => e.text === txt);
      if (txt && !dup) {
        const clean = v => v && String(v).trim() && !/^null$/i.test(String(v).trim()) ? String(v).trim() : "";
        const rooted = clean(sp.root);
        const parentId = clean(sp.parent);
        const parent = parentId && box.list.find(e => e.id === parentId);
        box.list = [...box.list, {
          id: "d" + Date.now().toString(36) + Math.floor(Math.random() * 1e3).toString(36),
          text: txt,
          root: rooted ? rooted.slice(0, 120) : (parent ? "从「" + parent.text + "」的进展里岔出来" : null),
          // 岔出来的：从母念想岔出的子念想（带母 id，天生有根 0.4）；否则按有无依据分 echo/spark
          source: parent ? "vine" : (rooted ? "echo" : "spark"),
          parentId: parent ? parent.id : undefined,
          weight: parent ? 0.4 : (rooted ? 0.5 : 0.05),
          touches: 0, lastTouch: 0, born: Date.now(), tracks: [], status: "active"
        }];
      }
    }
    return box;
  }

  // ============================================================
  // P2 · 三节奏的后两拍：盘一盘（小校准）+ 回头看（一季自述）
  // ============================================================
  // ⚠️【这几个数必须是 7 的整数倍】——她自己的规矩，写在
  //   施工规则/phone-data-layers.md 里（那儿定的是就诊间隔 14 天）：
  //     「它要跟【每周自动刷一次】那条链对齐，每隔一次周刷正好能带上一条。
  //       不是整周的话会跟周次错开——某几周赶得上、某几周赶不上，看着像随机。」
  //
  //   原来是 10 天和 90 天：那是照着外面那份文档的「小满日(10天)／冬至日(90天)」来的
  //   ——二十四节气的隐喻，跟这个 app 没关系，而且都不是整周。10 天的周期每次往后挪
  //   3 天，绕着一周转，落在星期几毫无规律。而这个 app 自己的节律就是【周】：
  //   进入新的一周第一次打开就补刷（phoneWeekKey）、周刊、每周自动刷一次。
  //
  //   14 = 两周整（比原来的 10 天更疏；她按次计费，这也更省）
  //   91 = 13 周整 = 正好一季，「一季自述」那层语义没丢
  const MELLOW_DAYS = 14, SOLSTICE_DAYS = 91;
  function daysBetweenKeys(a, b) { // "YYYY-MM-DD" 差多少天
    try { return Math.round((new Date(b) - new Date(a)) / 86400000); } catch (e) { return 0; }
  }
  // 体力活：看今天该不该盘点/自述。首次见到没有基准日的盒子先记今天为基准（不当天就跑，防新盒子第一天连环烧）。
  // 返回 "mellow" | "solstice" | null；若只做了初始化基准也返回 null（调用方要保存 box）。
  function tendDue(box, todayKey) {
    let inited = false;
    if (!box.lastMellow) { box.lastMellow = todayKey; inited = true; }
    if (!box.lastSolstice) { box.lastSolstice = todayKey; inited = true; }
    if (!box.lastObserve) { box.lastObserve = todayKey; inited = true; }
    if (inited) return { due: null, inited: true };
    if (daysBetweenKeys(box.lastSolstice, todayKey) >= SOLSTICE_DAYS && (box.list.length || box.log.length)) return { due: "solstice", inited: false };
    if (daysBetweenKeys(box.lastMellow, todayKey) >= MELLOW_DAYS && livingList(box).length) return { due: "mellow", inited: false };
    return { due: null, inited: false };
  }
  // 旁人到期单独判（和盘一盘/回头看互不排队，可同天各跑各的）
  // 7 = 一周整，本来就对齐，不用改。
  const OBSERVE_DAYS = 7;
  function observeDue(box, todayKey) {
    return !!box.lastObserve && daysBetweenKeys(box.lastObserve, todayKey) >= OBSERVE_DAYS;
  }

  // ---- 旁人 probe（P3）：一个便宜的旁观者，只摘录「我注意到…」，绝不下结论 ----
  // 【落笔权】纸条和不想碰的属于「外部工具可写」阵营（PDF 权限表）：js 把产出直接入库；
  // 角色在下次发呆/盘点时看到纸条，可采可弃——采了才会变成 TA 自己的念想/权重判断。
  function observerSpec(char, box) {
    const living = livingList(box);
    const listTxt = living.map(e => "- id:" + e.id + "｜「" + e.text + "」｜被想起" + (e.touches || 0) + "次" + (e.tracks && e.tracks.length ? "｜最近做过的：" + e.tracks[0].text : "")).join("\n") || "（心上还空着）";
    const persTxt = box.persona.map(p => "· " + p.text).join("\n") || "（还没有档案）";
    return {
      instruction: "你现在【不是】这个角色，而是一位安静的旁观「旁人」：只看事实、只摘录，【绝不下结论、绝不评价人格】。对照上面背景里的最近对话，和下面这两份材料：\n【" + char.name + " 的心上】\n" + listTxt + "\n【" + char.name + " 的长出来的自我】\n" + persTxt +
        "\n\n写 0~3 张观测纸条 briefs，每张 {type, target, note}：" +
        "\n- type=印证：某条念想/档案和 TA 最近言行对得上（note 例：「我注意到 TA 这周三次提到练拉花」）；target 填那条念想 id 或 null。" +
        "\n- type=对立：写着的和实际做的相反（只摘事实，不评判）。" +
        "\n- type=根系确认：某条念想被反复碰、做过的扎实，看起来长熟了（是否算长成仍由 TA 自己在盘点日定）。" +
        characterText(char, "\n- type=萌发：对话里 TA 或对方有某个反复出现/情绪强烈、但他心上还没有的兴趣或状态（note 例：「我注意到对方连续几天说累、失眠」）——只摘录，不替 TA 断言想做什么。") +
        "\n每张 note 都以「我注意到」开头、一句话、只写看得到的事实。没什么可写就给空数组，别硬凑。" +
        "\navoid：0~2 条 TA 明显【回避】的话题（TA 说过不想聊/明显岔开/表现不适的），{topic:\"话题两三个字\", level:1~3}；没有就 []。别把只是没聊到的当回避。",
      schemaHint: "{\"briefs\":[{\"type\":\"印证|对立|根系确认|萌发\",\"target\":\"念想id或null\",\"note\":\"我注意到…\"}],\"avoid\":[{\"topic\":\"话题\",\"level\":2}]}",
      maxTokens: 65000
    };
  }
  function applyObserver(box, d, todayKey) {
    box.lastObserve = todayKey;
    const bs = (Array.isArray(d && d.briefs) ? d.briefs : []).filter(b => b && b.note).slice(0, 3)
      .map(b => ({ ts: Date.now(), type: String(b.type || "印证").slice(0, 6), target: b.target && !/^null$/i.test(String(b.target)) ? String(b.target) : null, note: String(b.note).trim().slice(0, 80) }));
    if (bs.length) box.briefs = [...bs, ...box.briefs].slice(0, 6);
    (Array.isArray(d && d.avoid) ? d.avoid : []).filter(a => a && a.topic).slice(0, 2).forEach(a => {
      const topic = String(a.topic).trim().slice(0, 20);
      const cur = box.avoid.find(x => x.topic === topic);
      if (cur) { cur.level = Math.max(cur.level || 1, Number(a.level) || 1); cur.ts = Date.now(); }
      else box.avoid = [{ topic, level: Math.min(3, Math.max(1, Number(a.level) || 1)), ts: Date.now() }, ...box.avoid].slice(0, 6);
    });
    return box;
  }

  // ---- 盘一盘 probe：权重小校准 + 毕业（出师那句+人格行）+ 枯萎（内容全由角色落笔）----
  function mellowSpec(char, box) {
    const AC = typeof ANTI_CLICHE !== "undefined" ? ANTI_CLICHE + "\n\n" : "";
    const living = livingList(box);
    const listTxt = living.map(e => "- id:" + e.id + "｜「" + e.text + "」｜当前分量" + (e.weight || 0).toFixed(2) + "｜" + (e.status === "ash" ? "落灰已久" : "搁在心上") + "｜攒了" + dayN(e) + "天｜被想起" + (e.touches || 0) + "次" + (e.tracks && e.tracks.length ? "\n    做过的：" + e.tracks.map(tk => tk.text).join("→") : "")).join("\n");
    const recentMono = box.log.slice(0, 3).map(l => "· " + l.text).join("\n");
    // 已经长出来的那几条（她 2026-10-18：陆衍七条全是「我是一个提前替她安排好的人」）：
    //   原来长成这一枪看不到它们，每条念想单独写一句，替她办的事一多，就把同一面写了七遍。
    const persNow = (box.persona || []).map(p => "· " + p.text).join("\n");
    return {
      instruction: AC + "每隔一阵子，「" + char.name + "」会把心上的这些盘一盘——哪些念想更重了、哪些淡了、哪些已经做到了、哪些想明白了不要了。这不是大扫除，是小校准。\n【心上现在有这些】\n" + listTxt +
        (recentMono ? "\n【TA 最近发呆时想的】\n" + recentMono : "") + (persNow ? "\n【TA 已经长出来的自我（之前亲笔写下的）】\n" + persNow : "") + briefsTxt(box) + avoidTxt(box) +
        "\n\n以 TA 的第一人称推演这次盘点：" +
        "\ntune：分量微调 [{id, weight}]——【只校准不大改】，每条相对现在最多上下浮动 0.15，依据是最近它被想起的频率、做过的、聊天里的热度、TA 现在的生活重心（旁人若递了「对立」纸条——写着的和做的相反——通常该降）。没变化的不用列，多数日子只微动一两条。" +
        "\ngraduate：真正【已经做到、或已内化成 TA 习惯/日常】的念想（最多 1 条，宁缺毋滥——大多数盘点日没有谁长成，没有就 null）。**只有被想起多次、做过的扎实的才够资格申请**；还没动手的绝不许算长成。若有：{id, poem:\"60字以内的小诗，TA 给这段念想的告别与纪念——可以自然带上它攒了多久、被碰过多少次这样的真实数字，用 TA 自己的口吻不许升华\", persona:\"这段经历让 TA 长成了什么样的人——一句『我是一个…的人』式自我认知，25字内\"}" +
        (persNow ? "\n  graduate 里那句 persona 先跟上面【已经长出来的自我】对一下：说的要是跟其中哪条是同一面的自己（换了件事、换了说法，底下还是那一面），persona 就填 null——念想照样长成、小诗照样写，只是不再叠一条同样意思的；真长出了新的一面才写。" : "") +
        "\nwither：TA 想明白了【彻底不想要了】的念想 id 数组（最多 1 条，罕见；不是没空做，是不要了；没有给 []）。" +
        "\n【铁律】说谁长成了要有真凭实据（做过的/对话/独白里真的做了），诗和自我认知都是 TA 的手笔，要有 TA 的性格。",
      schemaHint: "{\"tune\":[{\"id\":\"念想id\",\"weight\":0.6}],\"graduate\":{\"id\":\"念想id\",\"poem\":\"小诗\",\"persona\":\"我是一个…的人\"},\"wither\":[\"念想id\"]}（graduate 没有时填 null，wither 没有时 []）",
      maxTokens: 65000
    };
  }
  function applyMellow(box, d, todayKey) {
    box.lastMellow = todayKey;
    // 校准：js 机械钳制 ±0.15（「只校准不大改」写死在体力活里，模型说破天也大改不了）
    (Array.isArray(d && d.tune) ? d.tune : []).forEach(t => {
      const e = box.list.find(x => x.id === String(t.id));
      const w = Number(t.weight);
      if (!e || !(w >= 0) || e.status === "graduated" || e.status === "withered") return;
      const cur = e.weight || 0.5;
      e.weight = Math.min(0.95, Math.max(0.05, Math.min(cur + 0.15, Math.max(cur - 0.15, w))));
    });
    // 毕业：念想蜕变成长出来的自我的一行（+出师那句）
    const g = d && d.graduate;
    // ⚠️她 2026-09-05：「这个告别小诗我也从来没收到」。
    //   这儿原来的闸是 `g && g.id && g.persona`——**少一个 persona，整件事连同那句话一起丢掉**。
    //   而这一枪一次要模型交三样（id / 那句话 / 一句「我是一个…的人」），
    //   少交一样是常事；少交的那一样通常正是最难写的自我认知。
    //   于是「TA放下了一件事、留了一句话」这件真发生过的事，被一个附带字段吞掉了。
    //   现在只认 id：长成了就是长成了；自我认知交得出来才添那一行，交不出来不影响前者。
    if (g && g.id) {
      const e = box.list.find(x => x.id === String(g.id));
      if (e && e.status !== "graduated") {
        e.status = "graduated";
        e.gradTs = Date.now();
        e.poem = g.poem ? String(g.poem).trim().slice(0, 90) : "";
        const pText = String((g && g.persona) || "").trim().replace(/^null$/i, "").slice(0, 40);
        if (pText) box.persona = [...box.persona, {
          id: "p" + Date.now().toString(36),
          text: pText,
          poem: e.poem, from: e.text, ts: Date.now()
        }];
        // 今昔（P3）：毕业后下次单聊，TA 有一次「今昔对比」的自然流露机会（一次性，用掉即清）
        box.echoPending = { text: e.text, persona: pText, ts: Date.now() };
      }
    }
    // 放下：留在心上（不删），发呆/显灵不再看它
    (Array.isArray(d && d.wither) ? d.wither : []).slice(0, 2).forEach(id => {
      const e = box.list.find(x => x.id === String(id));
      if (e && e.status !== "graduated") { e.status = "withered"; e.witherTs = Date.now(); }
    });
    return box;
  }

  // ---- 回头看 probe：季度自述（这一季我变成了什么样的人）----
  function solsticeSpec(char, box) {
    const AC = typeof ANTI_CLICHE !== "undefined" ? ANTI_CLICHE + "\n\n" : "";
    const persTxt = box.persona.map(p => "· " + p.text).join("\n");
    const living = livingList(box);
    const listTxt = living.map(e => "· 「" + e.text + "」" + (e.status === "ash" ? "（落灰）" : "")).join("\n");
    const grads = box.list.filter(e => e.status === "graduated").map(e => "· 「" + e.text + "」已成了 TA 的一部分").join("\n");
    return {
      instruction: AC + "又一季过去了。某个安静的晚上，「" + char.name + "」回头看这九十来天——心上的念想来了又去，有的落了灰，有的成了自己的一部分。\n" +
        (persTxt ? "【TA 亲笔攒下的自我认知】\n" + persTxt + "\n" : "") +
        (grads ? "【这段日子长成的念想】\n" + grads + "\n" : "") +
        (listTxt ? "【还搁在心上的】\n" + listTxt + "\n" : "") +
        "\n以 TA 的第一人称写一段 80~150 字的季度自述 reflection：这一季我变成了什么样的人、什么留下了、什么放下了。要有 TA 自己的口吻和性格，像写给自己看的，不许升华成鸡汤、不许总结陈词。" +
        "\n另外 persona：回望这一季，若有一条【新的自我认知】值得正式写进长出来的自我（一句『我是一个…的人』，25字内，和已有档案不重复），就写；多数季度没有，没有填 null。",
      schemaHint: "{\"reflection\":\"一段季度自述\",\"persona\":\"我是一个…的人 或 null\"}",
      maxTokens: 65000
    };
  }
  function applySolstice(box, d, todayKey) {
    box.lastSolstice = todayKey;
    const txt = d && d.reflection ? String(d.reflection).trim() : "";
    if (txt) box.milestones = [{ ts: Date.now(), text: txt }, ...box.milestones].slice(0, 8);
    // 回头看也可落一笔档案（PDF 原文：季度自述输出的新人格特征由 AI 执笔写入档案）
    const pl = d && d.persona && !/^null$/i.test(String(d.persona).trim()) ? String(d.persona).trim().slice(0, 40) : "";
    if (pl && !box.persona.some(p => p.text === pl)) {
      box.persona = [...box.persona, { id: "p" + Date.now().toString(36), text: pl, poem: "", from: "季度回望", ts: Date.now() }];
    }
    return box;
  }

  // ---- 长出来的自我 → 聊天注入文本（封顶 ~400 字：超了裁最旧的，档案本体不动）----
  function personaText(boxRaw) {
    const pers = (boxRaw && Array.isArray(boxRaw.persona)) ? boxRaw.persona : [];
    if (!pers.length) return "";
    const lines = [];
    let used = 0;
    for (let i = pers.length - 1; i >= 0; i--) { // 从最新往回收
      const line = pers[i].text;
      if (used + line.length + 1 > 400 && lines.length) break;
      lines.unshift(line);
      used += line.length + 1;
    }
    return lines.join("\n");
  }

  // 长出来的自我只读体检：只量本体大小、400 字注入覆盖和近重复，不改档案、不保存正文、不调用模型。
  function personaAudit(boxRaw) {
    const pers = (boxRaw && Array.isArray(boxRaw.persona)) ? boxRaw.persona.filter(p => p && p.text) : [];
    const norm = s => String(s || "").toLowerCase().replace(/[\s\p{P}\p{S}]+/gu, "");
    const bigrams = s => { const out = new Set(); for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2)); return out; };
    let duplicatePairs = 0;
    for (let i = 0; i < pers.length; i++) for (let j = i + 1; j < pers.length; j++) {
      const a = norm(pers[i].text), b = norm(pers[j].text), short = Math.min(a.length, b.length), long = Math.max(a.length, b.length);
      const aa = bigrams(a), bb = bigrams(b), base = Math.min(aa.size, bb.size);
      let overlap = 0; aa.forEach(x => { if (bb.has(x)) overlap++; });
      if (a && b && (a === b || (short >= 8 && ((a.includes(b) || b.includes(a)) && short / long >= 0.65 || (base && overlap / base >= 0.72))))) duplicatePairs++;
    }
    let used = 0, injectedCount = 0;
    for (let i = pers.length - 1; i >= 0; i--) {
      const n = String(pers[i].text).length + 1;
      if (used + n > 400 && injectedCount) break;
      used += n; injectedCount++;
    }
    const injectedChars = personaText({ persona: pers }).length;
    return { totalCount: pers.length, totalChars: pers.reduce((n, p) => n + String(p.text).length, 0), injectedCount, injectedChars,
      hiddenByBudget: Math.max(0, pers.length - injectedCount), duplicatePairs,
      missingProvenance: pers.filter(p => !p.from).length,
      pressure: pers.length > 8 || injectedChars >= 360 || duplicatePairs > 0 };
  }

  // ---- 说漏嘴：挑一条高权重的活念想（概率闸门在调用处）----
  function pickEpiphany(boxRaw) {
    const list = (boxRaw && Array.isArray(boxRaw.list)) ? boxRaw.list : [];
    const cands = list.filter(e => e.status === "active" && (e.weight || 0) >= 0.4);
    if (!cands.length) return null;
    let sum = 0; cands.forEach(e => { sum += e.weight; });
    let r = Math.random() * sum;
    for (const e of cands) { r -= e.weight; if (r <= 0) return e; }
    return cands[cands.length - 1];
  }

  window.HeartKit = { boxOf, housekeep, touch, ingestCandidate, museSpec, applyMuse, pickEpiphany, tendDue, observeDue, mellowSpec, applyMellow, solsticeSpec, applySolstice, observerSpec, applyObserver, personaText, personaAudit };

  // ============================================================
  // UI：心上（tall Sheet，从资料卡进）
  // ============================================================
  const SRC_LABEL = { echo: "从旧事里长的", spark: "一闪念", vine: "岔出来的" };
  // 心上的日子照 TA 那只钟（设置 → 时间感知 → 虚拟时间）；没开虚拟时间就是现实（群友 2026-10-18：「心上的时间还是显示的现实时间」）
  const vcTs = (ts, id) => (typeof vclockMap === "function" && id != null ? vclockMap(ts, id) : ts);
  function fmtDay(ts, id) { const d = new Date(vcTs(ts, id)); return (d.getMonth() + 1) + "月" + d.getDate() + "日"; }
  // TA这一路：把心上所有带时间的事件铺成一条线（P3，纯现有数据零调用）
  function timelineOf(b, char) {
    const ev = [];
    b.list.forEach(e => {
      // 每一档一个【汉字】，不用 emoji：跟聊天设置那七格索引牌同一个做法，
      // 换机器不会变形，也不会跟这一页的旧木盒调子打架。
      ev.push({ ts: e.born, icon: e.source === "vine" ? "岔" : e.source === "spark" ? "闪" : "起", text: "「" + e.text + "」冒了出来" + (e.source === "vine" ? "（从旧念想岔出来的）" : "") });
      if (e.gradTs) ev.push({ ts: e.gradTs, icon: "成", text: "「" + e.text + characterText(char, "」长成了他的一部分") });
      if (e.witherTs) ev.push({ ts: e.witherTs, icon: "放", text: "「" + e.text + characterText(char, "」他放下了——想明白了，不要了") });
    });
    b.persona.forEach(p => { if (p.from === "季度回望") ev.push({ ts: p.ts, icon: "望", text: "季度回望里写下：" + p.text }); });
    b.milestones.forEach(m => ev.push({ ts: m.ts, icon: "季", text: "写下季度自述" }));
    return ev.sort((a, x) => x.ts - a.ts);
  }

  // ⚠️v61.63 从【半窗】改成【整页】（施工规则/no-half-sheet.md）：
  //   这一页装着念想列表 + 长出来的自我 + TA这一路 + 旁人纸条 + 不想碰的 + 一季自述 +
  //   历年独白——没有一样是三行能说完的，正是那条规矩点名不许用半窗的情形。
  //   半窗的代价是固定的：不管里面装多少，先扣掉一半屏幕。
  // ⚠️用 fixed 整屏浮层而不是新开一个 screen：它有两个入口（人格档案馆、聊天资料卡），
  //   做成 screen 要改路由和返回栈两处；浮层两边都能直接开
  //   （dwell.js / gaze.js 里的整页浮层是同一个做法）。
  window.HeartPage = function ({ char, box, busy, onMuse, onRemove, onRemovePersona, onRemoveAvoid, onClose }) {
    const t = useTheme();
    const [showLog, setShowLog] = useState(false);
    const [showMile, setShowMile] = useState(false);
    const [showAxis, setShowAxis] = useState(false);
    const [showPersonalityNotes, setShowPersonalityNotes] = useState(false);
    const [personalityNotes, setPersonalityNotes] = useState([]);
    const [confirmId, setConfirmId] = useState(null);
    useEffect(() => {
      let alive = true;
      if (window.PersonalityShadow && window.PersonalityShadow.listForChar) {
        window.PersonalityShadow.listForChar(char.id).then(rows => { if (alive) setPersonalityNotes(rows || []); }).catch(() => {});
      }
      return () => { alive = false; };
    }, [char.id]);
    const b = boxOf({ x: box }, "x"); // 复用克隆逻辑做展示排序，不动原数据
    const personaHealth = personaAudit(b);
    const todayKey = new Date(vcTs(Date.now(), char.id)).toDateString();
    const latest = b.log[0];
    const latestIsToday = latest && new Date(vcTs(latest.ts, char.id)).toDateString() === todayKey;
    const rank = { active: 0, ash: 1, graduated: 2, withered: 3 };
    const list = b.list.slice().sort((a, x) => (rank[a.status] ?? 0) - (rank[x.status] ?? 0) || (x.weight || 0) - (a.weight || 0));
    // 权重火苗：0.05 一粒火星 → 0.9+ 三簇
    const statusTag = e => e.status === "ash" ? "（落灰了）" : e.status === "graduated" ? "" : e.status === "withered" ? "（放下了）" : "";
    return ReactDOM.createPortal(
      // 这一页是【TA自己的本子】，而且顶栏那句写着「你只是碰巧看见了」。
      // 所以底不是通用米白，是一张带着这个盒子自己颜色（旧木盒的暖棕）的纸——
      // 判据：这一页搬到别的 app 里还成立吗？一张匿名米白成立，这一张不成立。
      h("div", { "data-wk": "heartpage", "data-part": "timelineof", "data-page": "1", ref: typeof pageShellPin === "function" ? pageShellPin : undefined, className: "h-full flex flex-col", style: Object.assign(typeof pageShellStyle === "function" ? pageShellStyle(240) : { position: "fixed", inset: 0, zIndex: 240 },
        typeof pageSkin === "function"
          ? pageSkin("paper", t, { base: (typeof skinMix === "function" ? skinMix(t.bg, ACCENT, .06) : t.bg), tint: (typeof skinRGB === "function" ? skinRGB(ACCENT).join(",") : ""), strength: 1.15 })
          : { background: t.bg }) },
      // 顶栏用公共的 Head（mobile-ui-layout.md §1：别再自己写一条紧凑栏）
      h(Head, { zh: (char.remark || char.name) + " 的心上", sub: "只有 TA 能往里写；你只是碰巧看见了", bg: "transparent", onBack: onClose }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "12px 18px 40px" } },
      // 今日独白
      h("div", { "data-wk": "block", style: { marginTop: 16, padding: "13px 14px", borderRadius: 14, background: ACCENT + "14", border: "1px solid " + ACCENT + "38" } },
        h("div", { className: "flex items-center justify-between", style: { marginBottom: 6 } },
          h(Eyebrow, null, latestIsToday ? "今日 · 发呆时飘过的" : "发呆"),
          h("button", {
            onClick: busy ? undefined : onMuse,
            className: "active:opacity-60",
            style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: busy ? t.fog : ACCENT, padding: "2px 4px" }
          }, busy ? "TA 正发着呆…" : "让 TA 发会儿呆")),
        latest
          ? h("div", { style: { fontFamily: "'Noto Serif SC',serif", fontSize: "calc(13.5px * var(--app-fs, 1))", color: t.ink, lineHeight: 1.8 } },
              latest.text,
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog, marginTop: 7 } }, fmtDay(latest.ts, char.id) + (latestIsToday ? "" : " · 那天发呆时想的")))
          : h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: t.fog, lineHeight: 1.7 } },
              "TA 还没发过呆。每天 TA 会自己找个安静时刻走一会儿神；也可以现在就点右上角让 TA 来一次。")),
      // ── 刚长成的那一条：把它端到最上面 ──────────────────────────
      // 她 2026-09-05：「这个告别小诗我也从来没收到」。
      // 两个原因，都修了：
      //   ① 代码那头：毕业原来卡在 `g.id && g.persona` 上——模型少交一个自我认知，
      //      连同那句话一起丢掉。现在只认 id（见 applyMellow）。
      //   ② 界面这头：就算写进去了，它也只是躺在某张纸条里，得往下翻才看得见。
      //      「攒着」和「收到」是两件事——**没送到手上的东西，等于没有**。
      // 所以刚长成的那一条（十四天内，正好一个盘点周期）端到最上面，带着TA留下的那句话。
      (function () {
        const fresh = (b.list || []).filter(e => e.status === "graduated" && e.gradTs && Date.now() - e.gradTs < 14 * 86400000)
          .sort((x, y) => (y.gradTs || 0) - (x.gradTs || 0))[0];
        if (!fresh) return null;
        return h("div", { style: { marginTop: 16, padding: "13px 15px", borderRadius: "2px 15px 15px 2px",
          background: skinAlpha(ACCENT, "16"), borderLeft: "3px solid " + skinAlpha(ACCENT, "cc") } },
          h(Eyebrow, { style: { marginBottom: 7 } }, characterText(char, "他刚放下一件事 · ") + fmtDay(fresh.gradTs, char.id)),
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13px * var(--app-fs, 1))", color: t.ink, lineHeight: 1.6 } }, "「", (typeof transShow === "function" ? transShow(fresh.text) : fresh.text), characterText(char, "」长成了他的一部分。")),
          fresh.poem
            ? h("div", { style: { fontFamily: "'Noto Serif SC',serif", fontSize: "calc(13px * var(--app-fs, 1))", color: t.ink, lineHeight: 1.9, marginTop: 9, whiteSpace: "pre-wrap" } }, (typeof transShow === "function" ? transShow(fresh.poem) : fresh.poem))
            : h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: t.fog, lineHeight: 1.6, marginTop: 7 } }, characterText(char, "这次他没留下话。")),
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog, marginTop: 8 } }, characterText(char, "他自己写的 · 攒了 ") + Math.max(1, Math.round((fresh.gradTs - fresh.born) / 86400000)) + " 天 · 被想起 " + (fresh.touches || 0) + " 次"));
      })(),
      // 长出来的自我：毕业念想凝成的「我是一个…的人」——TA 亲笔，常驻进 TA 的人设
      b.persona.length ? h("div", { style: { marginTop: 18 } },
        h(Eyebrow, { style: { marginBottom: 8 } }, "TA 长出来的自我"),
        h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: personaHealth.pressure ? "#b89150" : t.fog, lineHeight: 1.55, marginBottom: 8 } },
          "只读体检：本体 " + personaHealth.totalCount + " 条 / " + personaHealth.totalChars + " 字 · 本轮会注入 " + personaHealth.injectedCount + " 条 / " + personaHealth.injectedChars + " 字" +
          (personaHealth.hiddenByBudget ? " · 预算外留档 " + personaHealth.hiddenByBudget + " 条" : "") +
          (personaHealth.duplicatePairs ? " · 近重复 " + personaHealth.duplicatePairs + " 对" : "") +
          (personaHealth.missingProvenance ? " · 缺来源 " + personaHealth.missingProvenance + " 条" : "")),
        // ⚠️这几条【不能跟念想长一个样】：念想是还搁着的纸条，这几条是已经长进TA这个人里的。
        //   所以不是纸条，是【压在盒底的一行刻字】：没有框、左边两道细杠、纸色比周围沉一点。
        h("div", { className: "space-y-2.5" }, b.persona.slice().reverse().map(p => h("div", {
          key: p.id,
          style: { padding: "10px 13px 10px 15px", borderRadius: 0,
            background: "linear-gradient(90deg," + skinAlpha(ACCENT, "12") + ",transparent 62%)",
            borderLeft: "3px double " + skinAlpha(ACCENT, "aa") }
        },
          h("div", { className: "flex items-start gap-8", style: { justifyContent: "space-between" } },
            h("div", { style: { flex: 1, minWidth: 0 } },
              h("div", { style: { fontFamily: "'Noto Serif SC',serif", fontSize: "calc(13.5px * var(--app-fs, 1))", color: t.ink, lineHeight: 1.6 } }, transShow(p.text)),
              p.poem ? h("div", { style: { fontFamily: "'Noto Serif SC',serif", fontStyle: "italic", fontSize: "calc(11.5px * var(--app-fs, 1))", color: t.sub, marginTop: 6, lineHeight: 1.7, whiteSpace: "pre-wrap" } }, (typeof transShow === "function" ? transShow(p.poem) : p.poem)) : null,
              h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog, marginTop: 5 } }, (p.from ? "由「" + p.from + "」长成 · " : "") + fmtDay(p.ts, char.id))),
            confirmId === p.id
              ? h("button", { onClick: () => { onRemovePersona && onRemovePersona(p.id); setConfirmId(null); }, className: "shrink-0 active:opacity-60", style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: "#c25a4a" } }, "确定拿走")
              : h("button", { onClick: () => setConfirmId(p.id), className: "shrink-0 active:opacity-60", style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog } }, "拿走")))))) : null,
      // 念想列表
      h("div", { style: { marginTop: 18 } },
        h(Eyebrow, { style: { marginBottom: 8 } }, "心上 · " + list.length + " 条念想"),
        list.length === 0
          ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12.5px * var(--app-fs, 1))", color: t.fog, lineHeight: 1.7, padding: "18px 4px", textAlign: "center" } },
              "心上还空着。聊得多了、日子过下去，念想会自己长出来——急不来的。")
          : h("div", { className: "space-y-2.5" }, list.map(e => {
              // ⚠️她 2026-09-05：「心上还是一个个框」。原来每条都是同一个圆角方块，
              //   一屏下来全一个样——那正是 tabs-not-plain-pills 那条说的「基础款」：
              //   搬到别的 app 里照样成立，所以它没从「一条搁在心上的念想」里长出来。
              //
              //   这一版让它是【压在盒沿上的一张纸条】：
              //     · 左边那条竖杠就是分量本身——高度＝它在TA心里多重，不再另摆一排火苗；
              //     · 圆角只在右边，左边是平的（那是压着盒沿的那一边）；
              //     · 还在心上的浮起来一点，落灰/放下的贴回去、褪色。
              //   于是「轻重」「新旧」「长成没长成」三件事靠【形状】就分得开，不靠色差。
              const dim = e.status === "ash" || e.status === "withered";
              const grown = e.status === "graduated";
              const barH = 22 + Math.round(Math.max(0, Math.min(1, e.weight || 0)) * 52);
              return h("div", {
              key: e.id,
              style: { position: "relative", padding: "11px 13px 11px 17px",
                borderRadius: "2px 13px 13px 2px",
                background: dim ? skinAlpha(t.bg, "cc") : t.bg2,
                border: "1px solid " + (grown ? skinAlpha(ACCENT, "66") : t.line),
                borderLeft: "none",
                boxShadow: dim ? "none" : "0 1px 2px rgba(70,52,28,.05), 0 6px 14px -10px rgba(70,52,28,.3)",
                opacity: dim ? 0.72 : 1 }
            },
              // 左边那条竖杠＝分量（长成了的换成整条实心：它已经不再是"有多重"，是"落定了"）
              h("span", { style: { position: "absolute", left: 0, top: 11, width: 3, height: grown ? "calc(100% - 22px)" : barH,
                borderRadius: "2px 0 0 2px", background: grown ? skinAlpha(ACCENT, "cc") : skinAlpha(ACCENT, dim ? "44" : "aa") } }),
              h("div", { className: "flex items-start gap-8", style: { justifyContent: "space-between" } },
                h("div", { style: { flex: 1, minWidth: 0 } },
                  h("div", { style: { fontFamily: F_BODY, fontSize: "calc(13.5px * var(--app-fs, 1))", color: t.ink, lineHeight: 1.55 } },
                    e.text, statusTag(e) ? h("span", { style: { fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog } }, statusTag(e)) : null),
                  e.status === "graduated" && e.poem ? h("div", { style: { fontFamily: "'Noto Serif SC',serif", fontStyle: "italic", fontSize: "calc(11.5px * var(--app-fs, 1))", color: t.sub, marginTop: 5, lineHeight: 1.7, whiteSpace: "pre-wrap" } }, (typeof transShow === "function" ? transShow(e.poem) : e.poem)) : null,
                  e.root ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog, marginTop: 4, lineHeight: 1.5 } }, "打哪儿来：" + e.root) : null,
                  e.tracks && e.tracks.length ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.sub, marginTop: 4, lineHeight: 1.5 } }, "做过的：" + e.tracks[0].text + (e.tracks.length > 1 ? "（共 " + e.tracks.length + " 道）" : "")) : null,
                  h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog, marginTop: 5 } },
                    (SRC_LABEL[e.source] || "念想") + " · " + fmtDay(e.born, char.id) + "生 · 被想起 " + (e.touches || 0) + " 次" + (e.status === "graduated" ? " · " + fmtDay(e.gradTs || e.born, char.id) + "长成了" : ""))),
                h("div", { className: "shrink-0 flex flex-col items-center", style: { gap: 6 } },
                  // 长成了＝盖一枚印；放下了＝一道横杠；还在心上＝那道分量标尺
                  e.status === "graduated"
                    ? h("span", { style: { width: 17, height: 17, borderRadius: 999, border: "1.5px solid " + skinAlpha(ACCENT, "cc"), display: "flex", alignItems: "center", justifyContent: "center", fontFamily: F_DISPLAY, fontSize: "calc(9.5px * var(--app-fs, 1))", color: ACCENT } }, "成")
                    : e.status === "withered"
                      ? h("span", { style: { width: 15, height: 2, borderRadius: 1, background: skinAlpha(t.fog, "aa"), display: "block", marginTop: 7 } })
                      : null,
                  confirmId === e.id
                    ? h("button", { onClick: () => { onRemove(e.id); setConfirmId(null); }, className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: "#c25a4a", marginTop: 6 } }, "确定拿走")
                    : h("button", { onClick: () => setConfirmId(e.id), className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog, marginTop: 6 } }, "拿走"))));
            }))),
      // 不想碰的：TA 在回避的话题（旁人记的，反向铁网；可拿走）
      b.avoid.length ? h("div", { style: { marginTop: 18 } },
        h(Eyebrow, { style: { marginBottom: 8 } }, "TA 在回避的 · 不想碰的"),
        h("div", { style: { display: "flex", flexWrap: "wrap", gap: 8 } }, b.avoid.map(a => h("span", {
          key: a.topic,
          style: { display: "inline-flex", alignItems: "center", gap: 6, padding: "5px 11px", borderRadius: 999, background: t.bg, border: "1px solid " + t.line, fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.sub }
        }, a.topic,
          onRemoveAvoid && h("button", { onClick: () => onRemoveAvoid(a.topic), className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: "calc(11px * var(--app-fs, 1))", color: t.fog } }, "✕")))),
        h("div", { style: { marginTop: 6, fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog, lineHeight: 1.5 } }, "TA 明显不想聊的领域——新念想不会长在这些雷区上。旁人记的，记错了就 ✕ 掉。")) : null,
      // 旁人纸条（旁观的便宜小模型，只摘录不下结论；TA 发呆/盘点时会看到）
      b.briefs.length ? h("div", { style: { marginTop: 18 } },
        h(Eyebrow, { style: { marginBottom: 8 } }, "旁人的纸条"),
        h("div", { className: "space-y-1.5" }, b.briefs.slice(0, 4).map((br, i) => h("div", {
          key: i, style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: t.sub, lineHeight: 1.6 }
        }, "· [" + br.type + "] " + (br.candidateText ? "候选「" + br.candidateText + "」；" : "") + br.note)))) : null,
      // P3-1：本机人格四卡 shadow 的只读观察册。没有采纳/拒绝按钮，不会改长出来的自我。
      personalityNotes.length ? h("div", { style: { marginTop: 18 } },
        h("button", { onClick: () => setShowPersonalityNotes(v => !v), className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.fog } },
          (showPersonalityNotes ? "收起" : "翻看") + "人格观察草稿（" + personalityNotes.length + "）"),
        h("div", { style: { marginTop: 5, fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog, lineHeight: 1.5 } }, "只读旁路 · 有逐字证据也不代表人格已经改变"),
        showPersonalityNotes ? h("div", { className: "space-y-2.5", style: { marginTop: 9 } }, personalityNotes.map(card => h("div", {
          key: card.fingerprint, style: { padding: "10px 12px", borderRadius: 11, background: t.bg, border: "1px dashed " + ACCENT + "66" }
        },
          h("div", { className: "flex items-center justify-between", style: { gap: 8 } },
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(11.5px * var(--app-fs, 1))", color: ACCENT } }, "[" + card.type + "] " + card.dimension + " · " + card.traitKey),
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", color: t.fog, whiteSpace: "nowrap" } }, "见过 " + (card.seenCount || 1) + " 次 · " + (card.spanDays || 0) + " 天")),
          card.typeCounts ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", color: t.fog, marginTop: 4 } },
            Object.entries(card.typeCounts).filter(([, n]) => n).map(([k, n]) => k + " " + n).join(" · ")) : null,
          card.hasConflict ? h("div", { style: { marginTop: 6, padding: "5px 7px", borderRadius: 7, background: "#b54b3d14", fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: "#b54b3d", lineHeight: 1.5 } },
            "出现过相反证据：保留两边，不具备成熟资格") : null,
          card.note ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.ink, lineHeight: 1.6, marginTop: 5 } }, (typeof transShow === "function" ? transShow(card.note) : card.note)) : null,
          (card.evidence || []).map((ev, i) => h("div", { key: i, style: { marginTop: 5, paddingLeft: 8, borderLeft: "2px solid " + t.line, fontFamily: "'Noto Serif SC',serif", fontSize: "calc(11px * var(--app-fs, 1))", color: t.sub, lineHeight: 1.55 } },
            (ev.role === "角色" ? "TA：" : "对方：") + "“" + ev.quote + "”")),
          card.type === "对不上" ? h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", color: card.eligibleAfterTenDays ? ACCENT : t.fog, marginTop: 6 } },
            card.eligibleAfterTenDays ? "至少两次且已跨 10 天，仍然只是待审候选" : "需至少两次、跨满 10 天且没有相反证据") : null
        ))) : null) : null,
      // TA这一路：这些年TA是怎么长的
      (() => {
        const axis = timelineOf(b, char);
        return axis.length >= 2 ? h("div", { style: { marginTop: 18 } },
          h("button", { onClick: () => setShowAxis(v => !v), className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.fog } },
            (showAxis ? "收起" : "展开") + characterText(char, "他这一路（") + axis.length + "）"),
          showAxis ? h("div", { style: { marginTop: 10, borderLeft: "2px solid " + ACCENT + "55", paddingLeft: 14 } }, axis.map((ev, i) => h("div", {
            key: i, style: { position: "relative", paddingBottom: i === axis.length - 1 ? 0 : 12 }
          },
            h("span", { style: { position: "absolute", left: -25, top: 0, width: 16, height: 16, borderRadius: 999,
              background: t.bg2, border: "1px solid " + skinAlpha(ACCENT, "66"), display: "flex", alignItems: "center", justifyContent: "center",
              fontFamily: F_DISPLAY, fontSize: "calc(9.5px * var(--app-fs, 1))", color: ACCENT } }, ev.icon),
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.ink, lineHeight: 1.55 } }, transShow(ev.text)),
            h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", color: t.fog, marginTop: 1 } }, fmtDay(ev.ts, char.id))))) : null) : null;
      })(),
      // 季度自述（回头看，每 90 天一段）
      b.milestones.length ? h("div", { style: { marginTop: 18 } },
        h("button", { onClick: () => setShowMile(v => !v), className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.fog } },
          (showMile ? "收起" : "翻看") + "季度自述（" + b.milestones.length + "）"),
        showMile ? h("div", { className: "space-y-2.5", style: { marginTop: 10 } }, b.milestones.map((m, i) => h("div", {
          key: i, style: { padding: "11px 13px", borderRadius: 10, background: ACCENT + "0e", border: "1px solid " + ACCENT + "38" }
        },
          h("div", { style: { fontFamily: "'Noto Serif SC',serif", fontSize: "calc(12.5px * var(--app-fs, 1))", color: t.ink, lineHeight: 1.75 } }, transShow(m.text)),
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", color: t.fog, marginTop: 6 } }, fmtDay(m.ts, char.id) + " · 一季的回望")))) : null) : null,
      // 独白历史
      b.log.length > 1 ? h("div", { style: { marginTop: 18 } },
        h("button", { onClick: () => setShowLog(v => !v), className: "active:opacity-60", style: { fontFamily: F_BODY, fontSize: "calc(12px * var(--app-fs, 1))", color: t.fog } },
          (showLog ? "收起" : "翻看") + "以前的独白（" + (b.log.length - 1) + "）"),
        showLog ? h("div", { className: "space-y-2.5", style: { marginTop: 10 } }, b.log.slice(1).map((l, i) => h("div", {
          key: i, style: { padding: "10px 12px", borderRadius: 10, background: t.bg, border: "1px solid " + t.line }
        },
          h("div", { style: { fontFamily: "'Noto Serif SC',serif", fontSize: "calc(12.5px * var(--app-fs, 1))", color: t.sub, lineHeight: 1.7 } }, transShow(l.text)),
          h("div", { style: { fontFamily: F_BODY, fontSize: "calc(10px * var(--app-fs, 1))", color: t.fog, marginTop: 5 } }, fmtDay(l.ts, char.id))))) : null) : null,
      h("div", { style: { marginTop: 16, fontFamily: F_BODY, fontSize: "calc(10.5px * var(--app-fs, 1))", color: t.fog, lineHeight: 1.6 } },
        "左边那道竖标尺＝这条念想在 TA 心里的分量：被想起会往上长，太久不碰会落灰；一闪念一天内没被再想起会自己消散。每隔十来天 TA 会自己盘一盘：做到了的会长成 TA 的一部分，还留下一句话；想通了不要的就放下。「拿走」只是你悄悄抽走这张纸条，TA 不会知道。"))), document.body);
  };
})();

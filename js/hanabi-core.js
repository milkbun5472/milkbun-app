// ============================================================
// 花火 · 纯逻辑：一副五色牌、发牌、能做的动作、结算、每张牌「知道了什么」、给 TA 的提示词、战报那一句。
//   没有 React、没有 DOM，测试直接 require。规则全在这里算，模型只挑动作、说一句话。
//   ⚠️给某一座的提示词只拿那一座【能合法知道的】：别人的手牌、桌上公开的、别人提示过它的——它自己手里的真牌一个字都不进去。
// ============================================================
(function () {
  "use strict";
  // 五种颜色：键、汉字（色弱也认得出）、牌面的颜色（平涂、柔和、互相分得开）
  const COLORS = ["R", "Y", "G", "B", "P"];
  const ZH = { R: "红", Y: "黄", G: "绿", B: "蓝", P: "紫" };
  const HUE = { R: "#c8705f", Y: "#d4aa45", G: "#6f9c78", B: "#5a82b0", P: "#8d72a8" };
  const COPIES = { 1: 3, 2: 2, 3: 2, 4: 2, 5: 1 };
  const MAX_CLUES = 8, MAX_FUSES = 3;
  function handSize(n) { return n <= 3 ? 5 : 4; }
  function shuffle(a, rnd) { const r = rnd || Math.random; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const x = a[i]; a[i] = a[j]; a[j] = x; } return a; }
  function makeDeck(rnd) {
    const d = []; let id = 0;
    COLORS.forEach(function (c) { [1, 2, 3, 4, 5].forEach(function (v) { for (let k = 0; k < COPIES[v]; k++) d.push({ id: "k" + (id++), c: c, v: v }); }); });
    return shuffle(d, rnd);
  }
  function freshKnow() { return { c: null, v: null, notC: [], notV: [] }; }
  function cardName(card) { return ZH[card.c] + card.v; }
  // players：[{ key, name, isUser, isNpc, persona, engineer }]
  function newGame(players, rnd) {
    const deck = makeDeck(rnd), n = players.length, hs = handSize(n);
    const ps = players.map(function (p) { return Object.assign({}, p, { hand: [] }); });
    for (let k = 0; k < hs; k++) ps.forEach(function (p) { const c = deck.pop(); c.know = freshKnow(); p.hand.push(c); });
    const stacks = {}; COLORS.forEach(function (c) { stacks[c] = 0; });
    return { id: "hanabi_" + Date.now().toString(36), status: "playing", players: ps, deck: deck, stacks: stacks, discard: [], clues: MAX_CLUES, fuses: 0,
      turn: 0, finalLeft: null, result: null, last: null, log: [{ kind: "sys", text: "牌发好了。每人看得见别人的牌，看不见自己的。一起把五种颜色从 1 放到 5。" }] };
  }
  function score(s) { return s.result === "lost" ? 0 : COLORS.reduce(function (a, c) { return a + s.stacks[c]; }, 0); }
  function reached(s) { return COLORS.reduce(function (a, c) { return a + s.stacks[c]; }, 0); }
  // 一张提示会碰到哪几张（下标）
  function touches(hand, hint) { const out = []; hand.forEach(function (c, i) { if (hint.color ? c.c === hint.color : c.v === hint.value) out.push(i); }); return out; }
  // 合不合规：不合规返回一句为什么，合规返回 ""
  function illegal(s, seat, a) {
    if (!a || s.status !== "playing") return "现在不能出手";
    if (seat !== s.turn) return "还没轮到";
    const me = s.players[seat];
    if (a.type === "hint") {
      if (s.clues <= 0) return "线索用完了，先弃一张或打一张";
      const to = s.players[a.to];
      if (!to || a.to === seat) return "只能提示别人";
      if (!(a.color && COLORS.indexOf(a.color) >= 0) && !(a.value >= 1 && a.value <= 5)) return "要说一种颜色或一个数";
      if (!touches(to.hand, a).length) return "TA 手里没有这样的牌，这个提示说不出口";
      return "";
    }
    if (a.type === "play" || a.type === "discard") {
      if (!(a.slot >= 0 && a.slot < me.hand.length)) return "没有这一张";
      if (a.type === "discard" && s.clues >= MAX_CLUES) return "线索是满的，不能弃牌";
      return "";
    }
    return "不认得这个动作";
  }
  function legalActions(s, seat) {
    const out = [], me = s.players[seat];
    me.hand.forEach(function (_, i) { out.push({ type: "play", slot: i }); if (s.clues < MAX_CLUES) out.push({ type: "discard", slot: i }); });
    if (s.clues > 0) s.players.forEach(function (p, j) {
      if (j === seat) return;
      COLORS.forEach(function (c) { if (touches(p.hand, { color: c }).length) out.push({ type: "hint", to: j, color: c }); });
      [1, 2, 3, 4, 5].forEach(function (v) { if (touches(p.hand, { value: v }).length) out.push({ type: "hint", to: j, value: v }); });
    });
    return out;
  }
  function slotsText(ix) { return ix.map(function (i) { return "第 " + (i + 1) + " 张"; }).join("、"); }
  function hintWord(a) { return a.color ? "「" + ZH[a.color] + "」" : "「" + a.value + "」"; }
  function draw(s, p) {
    if (!s.deck.length) return false;
    const c = s.deck.pop(); c.know = freshKnow(); p.hand.push(c);
    return !s.deck.length;   // 摸的正好是最后一张
  }
  function end(s, result, why) { s.status = "done"; s.result = result; s.log.push({ kind: "sys", text: why + "这一局 " + score(s) + " 分。" }); }
  // 出手：改 s，返回 s。不合规就抛错
  function apply(s, seat, a) {
    const why = illegal(s, seat, a); if (why) throw new Error(why);
    const me = s.players[seat]; let emptied = false, text = "";
    if (a.type === "hint") {
      const to = s.players[a.to], ix = touches(to.hand, a);
      to.hand.forEach(function (c, i) {
        const k = c.know || (c.know = freshKnow());
        if (ix.indexOf(i) >= 0) { if (a.color) k.c = a.color; else k.v = a.value; }
        else if (a.color) { if (k.notC.indexOf(a.color) < 0) k.notC.push(a.color); }
        else if (k.notV.indexOf(a.value) < 0) k.notV.push(a.value);
      });
      s.clues--;
      text = me.name + " 提示 " + to.name + "：" + slotsText(ix) + "是" + hintWord(a);
      s.last = { by: me.key, type: "hint", to: to.key, color: a.color || null, value: a.value || null, slots: ix };
    } else {
      const card = me.hand.splice(a.slot, 1)[0];
      if (a.type === "play") {
        if (s.stacks[card.c] === card.v - 1) {
          s.stacks[card.c] = card.v;
          if (card.v === 5 && s.clues < MAX_CLUES) s.clues++;
          text = me.name + " 打出第 " + (a.slot + 1) + " 张：" + cardName(card) + "，放上去了" + (card.v === 5 ? "，" + ZH[card.c] + "色收齐" : "");
          s.last = { by: me.key, type: "play", card: { c: card.c, v: card.v }, ok: true };
        } else {
          s.fuses++; s.discard.push({ c: card.c, v: card.v });
          text = me.name + " 打出第 " + (a.slot + 1) + " 张：" + cardName(card) + "，放不上去，失误一次（" + s.fuses + "/" + MAX_FUSES + "）";
          s.last = { by: me.key, type: "play", card: { c: card.c, v: card.v }, ok: false };
        }
      } else {
        s.discard.push({ c: card.c, v: card.v }); s.clues++;
        text = me.name + " 弃掉第 " + (a.slot + 1) + " 张：" + cardName(card) + "，拿回一个线索";
        s.last = { by: me.key, type: "discard", card: { c: card.c, v: card.v } };
      }
      emptied = draw(s, me);
    }
    s.log.push({ kind: "move", player: me.key, text: text });
    if (s.fuses >= MAX_FUSES) { end(s, "lost", "失误满三次，烟花哑了。"); return s; }
    if (COLORS.every(function (c) { return s.stacks[c] === 5; })) { end(s, "full", "五种颜色全放到 5 了！"); return s; }
    if (s.finalLeft != null) { s.finalLeft--; if (s.finalLeft <= 0) { end(s, "deck", "牌摸完了，最后一圈也走完了。"); return s; } }
    if (emptied) { s.finalLeft = s.players.length; s.log.push({ kind: "sys", text: "最后一张牌被摸走了，每人还能再出一手。" }); }
    s.turn = (s.turn + 1) % s.players.length;
    return s;
  }
  // ---- 推断：这张牌还可能是什么（只用这一座能知道的：提示 + 桌上看得见的牌）----
  // seen：这一座眼里看得见的所有牌（别人手里的、桌上的、弃牌堆）——数量用光了的组合就排除
  function visibleCounts(s, seat) {
    const n = {};
    const add = function (c, v) { const k = c + v; n[k] = (n[k] || 0) + 1; };
    COLORS.forEach(function (c) { for (let v = 1; v <= s.stacks[c]; v++) add(c, v); });
    s.discard.forEach(function (d) { add(d.c, d.v); });
    s.players.forEach(function (p, j) { if (j !== seat) p.hand.forEach(function (d) { add(d.c, d.v); }); });
    return n;
  }
  function possible(know, seen) {
    const out = [];
    COLORS.forEach(function (c) {
      if (know.c && know.c !== c) return; if (know.notC.indexOf(c) >= 0) return;
      [1, 2, 3, 4, 5].forEach(function (v) {
        if (know.v && know.v !== v) return; if (know.notV.indexOf(v) >= 0) return;
        if (seen && (seen[c + v] || 0) >= COPIES[v]) return;
        out.push({ c: c, v: v });
      });
    });
    return out;
  }
  function playable(s, card) { return s.stacks[card.c] === card.v - 1; }
  function useless(s, card) { return s.stacks[card.c] >= card.v; }
  // 这一座眼里自己第 i 张：一定能打 / 一定没用了
  function surePlayable(s, seat, i, seen) { const ps = possible(s.players[seat].hand[i].know, seen || visibleCounts(s, seat)); return ps.length > 0 && ps.every(function (x) { return playable(s, x); }); }
  function sureUseless(s, seat, i, seen) { const ps = possible(s.players[seat].hand[i].know, seen || visibleCounts(s, seat)); return ps.length > 0 && ps.every(function (x) { return useless(s, x); }); }
  // 一张牌知道了什么，写成人话（给界面和提示词共用）
  function knowText(k) {
    const bits = [];
    if (k.c) bits.push("是" + ZH[k.c]); else if (k.notC.length) bits.push("不是" + k.notC.map(function (c) { return ZH[c]; }).join("/"));
    if (k.v) bits.push("是" + k.v); else if (k.notV.length) bits.push("不是" + k.notV.slice().sort().join("/"));
    return bits.length ? bits.join("，") : "什么都不知道";
  }
  // ---- 手机替一座出手（模型回的看不懂、不合规，或者凑数的 NPC）：只用这一座能知道的 ----
  function localMove(s, seat) {
    const me = s.players[seat], seen = visibleCounts(s, seat);
    for (let i = 0; i < me.hand.length; i++) if (surePlayable(s, seat, i, seen)) return { type: "play", slot: i };
    if (s.clues > 0) {
      for (let d = 1; d < s.players.length; d++) {
        const j = (seat + d) % s.players.length, p = s.players[j];
        for (let i = 0; i < p.hand.length; i++) {
          const c = p.hand[i];
          if (!playable(s, c) || (c.know.c && c.know.v)) continue;
          const byV = { type: "hint", to: j, value: c.v }, byC = { type: "hint", to: j, color: c.c };
          if (c.know.v) return byC; if (c.know.c) return byV;
          return touches(p.hand, byV).length <= touches(p.hand, byC).length ? byV : byC;
        }
      }
    }
    if (s.clues < MAX_CLUES) {
      for (let i = 0; i < me.hand.length; i++) if (sureUseless(s, seat, i, seen)) return { type: "discard", slot: i };
      for (let i = 0; i < me.hand.length; i++) { const k = me.hand[i].know; if (!k.c && !k.v) return { type: "discard", slot: i }; }
      return { type: "discard", slot: 0 };
    }
    // 线索满了、没有能打的：随便给下家一个提示（总有一个说得出口）
    const all = legalActions(s, seat).filter(function (a) { return a.type === "hint"; });
    return all[0] || { type: "play", slot: 0 };
  }
  // ---- 模型回的 JSON → 合规动作；认不出、不合规就返回 null（调用方换 localMove）----
  const ZH2C = { "红": "R", "黄": "Y", "绿": "G", "蓝": "B", "紫": "P" };
  function parseAction(s, seat, j) {
    if (!j || typeof j !== "object") return null;
    const act = String(j.act || j.type || j.action || "").toLowerCase();
    let a = null;
    if (/hint|提示/.test(act)) {
      const nm = String(j.to == null ? "" : j.to).trim();
      const to = s.players.findIndex(function (p, k) { return k !== seat && (p.name === nm || p.key === nm); });
      const col = ZH2C[String(j.color || "").trim()] || (COLORS.indexOf(String(j.color || "").toUpperCase()) >= 0 ? String(j.color).toUpperCase() : null);
      const num = Math.floor(Number(j.number != null ? j.number : j.value));
      if (to < 0) return null;
      a = col ? { type: "hint", to: to, color: col } : num >= 1 && num <= 5 ? { type: "hint", to: to, value: num } : null;
    } else if (/play|打/.test(act) || /discard|弃/.test(act)) {
      const slot = Math.floor(Number(j.slot)) - 1;
      a = { type: /discard|弃/.test(act) ? "discard" : "play", slot: slot };
    }
    return a && !illegal(s, seat, a) ? a : null;
  }
  // ---- 给某一座的眼前 ----
  function stacksText(s) { return COLORS.map(function (c) { return ZH[c] + " " + s.stacks[c]; }).join("，"); }
  function discardText(s) {
    if (!s.discard.length) return "（还没有）";
    return COLORS.map(function (c) { const vs = s.discard.filter(function (d) { return d.c === c; }).map(function (d) { return d.v; }).sort(); return vs.length ? ZH[c] + " " + vs.join(" ") : ""; }).filter(Boolean).join("；");
  }
  function view(s, seat) {
    const me = s.players[seat];
    const others = s.players.map(function (p, j) {
      if (j === seat) return "";
      return "· " + p.name + "：" + p.hand.map(function (c, i) { return (i + 1) + "." + cardName(c) + "（TA 自己知道：" + knowText(c.know) + "）"; }).join("  ");
    }).filter(Boolean).join("\n");
    const mine = me.hand.map(function (c, i) { return "第 " + (i + 1) + " 张：" + knowText(c.know); }).join("\n");
    return "【桌上已经放好的】" + stacksText(s) + "（每种颜色下一张要的是这个数加一）"
      + "\n【弃牌堆】" + discardText(s)
      + "\n【线索】还剩 " + s.clues + " / " + MAX_CLUES + "　【失误】" + s.fuses + " / " + MAX_FUSES + "　【牌堆】还剩 " + s.deck.length + " 张"
      + (s.finalLeft != null ? "（已经摸完了，包括你在内还剩 " + s.finalLeft + " 手就结束）" : "")
      + "\n【别人手里】（从左数第几张）\n" + others
      + "\n【你自己手里】你看不见自己的牌，只知道别人提示过你的：\n" + mine;
  }
  const RULE = "你们在一起玩「花火」，所有人是一伙的，一起拿分。一副牌五种颜色（红黄绿蓝紫），每种 1 到 5。"
    + "每人手里的牌朝外拿着：看得见别人的，看不见自己的。桌上每种颜色要从 1 开始一张接一张往上放，放到 5 收齐。"
    + "轮到谁，谁做一件事：①花一个线索提示一个人——指出 TA 手里所有某一种颜色、或者所有某一个数的牌（只能说 TA 手里真有的）；"
    + "②弃掉自己一张牌，拿回一个线索（线索满了不能弃）；③打出自己一张牌，接得上就放上去，接不上算一次失误。"
    + "失误三次就输了。牌摸完以后每人再出一手就结束；分数是桌上五种颜色放到的数加起来。";
  function prompt(o) {
    const s = o.state, seat = o.seat, me = s.players[seat];
    const names = s.players.filter(function (_, j) { return j !== seat; }).map(function (p) { return p.name; }).join("、");
    const recent = s.log.slice(-12).map(function (x) { return x.text; }).join("\n");
    return RULE + (o.who || "")
      + "\n\n" + view(s, seat)
      + "\n\n【最近桌上】\n" + recent
      + "\n\n现在轮到你（" + me.name + "）。挑一件事做。你只知道你自己手里那几张被提示过什么；别人给你提示，多半是想让你打或者想让你留着，照你对这个人的了解去读 TA 的意思。"
      + "\nsay 是你这一手嘴上说的（可空）：可以是给提示时想让对方读懂的那层意思、对上一手的反应、逗谁一句——照你这个人平时跟这桌人说话的样子；规则不许你直接念出别人手里的牌是什么，只能借提示和眼色。" + (o.sayFree || "")
      + "\n\n只输出 JSON，三选一："
      + "\n提示：{\"act\":\"hint\",\"to\":\"提示谁（" + names + " 之一）\",\"color\":\"红黄绿蓝紫之一\",\"say\":[\"可空\"]}，或者把 color 换成 \"number\":1到5"
      + "\n打出：{\"act\":\"play\",\"slot\":你自己手里从左数第几张,\"say\":[\"可空\"]}"
      + "\n弃牌：{\"act\":\"discard\",\"slot\":你自己手里从左数第几张,\"say\":[\"可空\"]}";
  }
  function describe(s, a, seat) {
    if (a.type === "hint") return "提示 " + s.players[a.to].name + hintWord(a);
    return (a.type === "play" ? "打出" : "弃掉") + "第 " + (a.slot + 1) + " 张";
  }
  function recap(s, uName) {
    const who = s.players.map(function (p) { return p.isUser ? uName : p.name; }).join("、");
    const how = s.result === "lost" ? "失误满三次，烟花哑了，记 0 分（当时放到了 " + reached(s) + "）" : s.result === "full" ? "五种颜色全放到 5，满分 25" : "牌摸完收桌，拿了 " + score(s) + " 分";
    return who + " 一起玩了一局「花火」：" + how + "。桌上：" + stacksText(s) + "。";
  }
  const api = { COLORS, ZH, HUE, COPIES, MAX_CLUES, MAX_FUSES, handSize, makeDeck, newGame, score, reached, touches, illegal, legalActions, apply, visibleCounts, possible, playable, useless, surePlayable, sureUseless, knowText, localMove, parseAction, view, prompt, describe, recap, cardName, stacksText, discardText };
  if (typeof window !== "undefined") window.HanabiCore = api;
  if (typeof module !== "undefined") module.exports = api;
})();

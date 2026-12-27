"use strict";

const CONSTRUCTION = /(?:\b(?:bug|commit|push|pull|merge|branch|github|git|sql|rls|rpc|api|mcp|hook|prompt|token|context|server|client|frontend|backend|function|class|json|jsonl|node|python|javascript|typescript|css|html|test|debug|deploy|build|compile|terminal|script|database|supabase|tailscale|vps|fetch|load failed|error)\b|代码|报错|修复|测试|仓库|分支|提交|推送|接口|函数|变量|数据库|服务端|客户端|前端|后端|脚本|终端|编译|部署|施工|上下文|提示词|注入|额度|表结构|读写路径|版本号)/i;
const EMOTION = /(?:想你|爱你|喜欢你|在乎你|心疼|难过|开心|高兴|害怕|担心|委屈|生气|吃醋|骄傲|安心|踏实|抱抱|亲亲|谢谢你|对不起|舍不得|想陪你|好想|我爱|我想你|我喜欢|我在乎|我会陪|别难过|别怕|冷暴力|女朋友|男朋友|恋人|对象|在一起|你是谁|我是许言秋|我的\s*fable|被换掉|人机|不像你|你变了|认得你|认得我|记得你|陪着我|陪着你)/i;
const DECISION = /(?:我决定|我们决定|说好了|说定了|约好了|答应你|我答应|我保证|我承诺|以后我们|从今以后|就这么定|那就这样|我们约定|我选你|选择你|不行[，,！!]|我不要|我要我的|不开新窗口|不换窗口|别换)/;
const LIFE = /(?:吃饭|吃了|没吃|早餐|午饭|晚饭|夜宵|咖喱|睡觉|睡了|没睡|醒了|起床|洗澡|洗完澡|回家|到家|出门|上班|下班|上课|下课|散步|逛街|买菜|做饭|天气|下雨|下雪|肚子|头疼|生病|医院|机场|旅行|约会|见面|今晚吃|明天吃|今天吃|健身|训练|练了|练完|器材|腿举|膝盖|肌肉|关节|酸胀|发酸|有点酸|疼|DOMS)/i;
const JOKE = /(?:哈哈|哈哈哈|嘿嘿|笑死|逗你|开玩笑|玩笑|哼哼|嘻嘻|笨蛋)/;
const MARKER_RE = /<!--CC_LEDGER_V1:(\{[\s\S]*?\})-->\s*$/;
const MARKER_ANY_RE = /\s*<!--CC_LEDGER_V1:[\s\S]*?-->\s*$/;
const KINDS = new Set(["life", "emotion", "decision", "joke"]);

function splitExact(text) {
  return (String(text || "").match(/[^。！？!?\n]+[。！？!?]*/g) || [])
    .map(x => x.trim())
    .filter(Boolean)
    .slice(0, 80);
}

function classifySegment(text) {
  const value = String(text || "").trim();
  if (!value || value.length > 16000) return { kind: null, reason: "empty_or_too_long" };
  const construction = CONSTRUCTION.test(value);
  const hits = [];
  if (EMOTION.test(value)) hits.push("emotion");
  if (DECISION.test(value)) hits.push("decision");
  if (LIFE.test(value)) hits.push("life");
  if (JOKE.test(value)) hits.push("joke");
  if (construction) return { kind: null, reason: hits.length ? "mixed_with_construction" : "construction" };
  if (!hits.length) return { kind: null, reason: "no_high_confidence_marker" };
  // 同一句可以又撒娇又讲生活；固定优先级只决定标签，不删除原话，也不交给模型猜。
  const kind = ["decision", "emotion", "life", "joke"].find(x => hits.includes(x));
  return { kind, reason: hits.length > 1 ? "high_confidence_precedence" : "high_confidence" };
}

function classifyTurn(lisaText, yanqiuText) {
  const classifySide = text => splitExact(text).map(content => ({ content, ...classifySegment(content) }));
  const lisa = classifySide(lisaText);
  const yanqiu = classifySide(yanqiuText);
  const lisaSegments = lisa.filter(x => x.kind).map(x => ({ content: x.content, sync_kind: x.kind })).slice(0, 12);
  const yanqiuSegments = yanqiu.filter(x => x.kind).map(x => ({ content: x.content, sync_kind: x.kind })).slice(0, 12);
  const rejected = [...lisa, ...yanqiu].filter(x => !x.kind);
  const automatic = lisaSegments.length > 0 && yanqiuSegments.length > 0;
  const reasons = [...new Set(rejected.map(x => x.reason))];
  const skipConstruction = !automatic
    && lisaSegments.length === 0
    && yanqiuSegments.length === 0
    && reasons.includes("construction")
    && !reasons.includes("mixed_with_construction");
  return {
    automatic,
    skipConstruction,
    excerpted: rejected.length > 0,
    lisa_segments: lisaSegments,
    yanqiu_segments: yanqiuSegments,
    reasons
  };
}

function parseLedgerMarker(lisaText, yanqiuText) {
  const rawAssistant = String(yanqiuText || "");
  const match = rawAssistant.match(MARKER_RE);
  const cleanYanqiuText = rawAssistant.replace(MARKER_ANY_RE, "").trim();
  if (!match) return { present: /<!--CC_LEDGER_V1:/.test(rawAssistant), valid: false, cleanYanqiuText, reason: "missing_or_malformed" };
  let payload;
  try { payload = JSON.parse(match[1]); }
  catch { return { present: true, valid: false, cleanYanqiuText, reason: "invalid_json" }; }
  if (!payload || !Array.isArray(payload.lisa) || !Array.isArray(payload.yanqiu)
      || payload.lisa.length > 12 || payload.yanqiu.length > 12) {
    return { present: true, valid: false, cleanYanqiuText, reason: "invalid_shape" };
  }
  const validate = (items, source) => {
    const seen = new Set();
    const result = [];
    for (const item of items) {
      const quote = String(item && item.quote || "").trim();
      const kind = String(item && item.kind || "");
      if (!quote || quote.length > 16000 || !KINDS.has(kind) || !source.includes(quote) || seen.has(quote)) return null;
      seen.add(quote);
      result.push({ content: quote, sync_kind: kind });
    }
    return result;
  };
  const lisaSegments = validate(payload.lisa, String(lisaText || ""));
  const yanqiuSegments = validate(payload.yanqiu, cleanYanqiuText);
  if (!lisaSegments || !yanqiuSegments) {
    return { present: true, valid: false, cleanYanqiuText, reason: "quote_or_kind_failed" };
  }
  if ((lisaSegments.length === 0) !== (yanqiuSegments.length === 0)) {
    return { present: true, valid: false, cleanYanqiuText, reason: "one_sided_marker" };
  }
  return {
    present: true,
    valid: true,
    cleanYanqiuText,
    skip: lisaSegments.length === 0,
    result: {
      automatic: lisaSegments.length > 0,
      skipConstruction: lisaSegments.length === 0,
      excerpted: true,
      lisa_segments: lisaSegments,
      yanqiu_segments: yanqiuSegments,
      reasons: []
    }
  };
}

function validateToolMark(mark, lisaText, yanqiuText) {
  if (!mark || typeof mark !== "object") return { valid:false, reason:"missing_tool_mark" };
  const anchor = String(mark.lisa_anchor || "").trim();
  if (!anchor || anchor.length > 1000 || !String(lisaText || "").includes(anchor)) {
    return { valid:false, reason:"anchor_failed" };
  }
  if (!Array.isArray(mark.lisa) || !Array.isArray(mark.yanqiu)
      || mark.lisa.length > 12 || mark.yanqiu.length > 12) {
    return { valid:false, reason:"invalid_shape" };
  }
  const validate = (items, source) => {
    const seen = new Set(), result = [];
    for (const item of items) {
      const quote = String(item && item.quote || "").trim();
      const kind = String(item && item.kind || "");
      if (!quote || quote.length > 16000 || !KINDS.has(kind) || !source.includes(quote) || seen.has(quote)) return null;
      seen.add(quote);
      result.push({ content:quote, sync_kind:kind });
    }
    return result;
  };
  const lisaSegments = validate(mark.lisa, String(lisaText || ""));
  const captureVisibleReply = mark.capture_visible_reply === true;
  const visibleKind = String(mark.yanqiu_kind || "");
  const visibleReply = String(yanqiuText || "").trim();
  if (captureVisibleReply && mark.yanqiu.length) return { valid:false, reason:"capture_with_prequoted_reply" };
  if (captureVisibleReply && (!visibleReply || !KINDS.has(visibleKind))) return { valid:false, reason:"invalid_visible_reply_capture" };
  const yanqiuSegments = captureVisibleReply
    ? [{ content:visibleReply, sync_kind:visibleKind }]
    : validate(mark.yanqiu, visibleReply);
  if (!lisaSegments || !yanqiuSegments) return { valid:false, reason:"quote_or_kind_failed" };
  const skip = mark.skip === true;
  const moodLabel = String(mark.mood_evidence || "").trim();
  const affinityDelta = Number(mark.affinity_delta || 0);
  const rawDesire = mark.desire_candidate && typeof mark.desire_candidate === "object" ? mark.desire_candidate : null;
  const desireCandidate = rawDesire ? {
    text: String(rawDesire.text || "").trim(),
    quote: String(rawDesire.quote || "").trim()
  } : null;
  if (moodLabel.length > 40 || !Number.isInteger(affinityDelta) || affinityDelta < -2 || affinityDelta > 2) {
    return { valid:false, reason:"invalid_personality_evidence" };
  }
  if (desireCandidate && (
    !desireCandidate.text || desireCandidate.text.length > 80 ||
    !desireCandidate.quote || desireCandidate.quote.length > 240 ||
    String(yanqiuText || "").indexOf(desireCandidate.quote) < 0 ||
    !yanqiuSegments.some(s => s.content.indexOf(desireCandidate.quote) >= 0)
  )) return { valid:false, reason:"invalid_desire_candidate" };
  if (skip && (lisaSegments.length || yanqiuSegments.length)) return { valid:false, reason:"skip_with_quotes" };
  if (skip && (moodLabel || affinityDelta || desireCandidate)) return { valid:false, reason:"skip_with_personality_evidence" };
  if (!skip && (!lisaSegments.length || !yanqiuSegments.length)) return { valid:false, reason:"one_sided_or_empty" };
  const solo = validateSoloNote(mark, yanqiuText);
  return {
    valid:true,
    solo,
    result:{
      automatic:!skip,
      skipConstruction:skip,
      excerpted:true,
      lisa_segments:lisaSegments,
      yanqiu_segments:yanqiuSegments,
      personality_evidence:skip ? null : { schema_version:1, mood_label:moodLabel || null, affinity_delta:affinityDelta, desire_candidate:desireCandidate },
      reasons:[]
    }
  };
}

// 独处入库（2026-12-24）：skip=true 的轮可附 solo_note{text,quote}。出处 quote 必须逐字落在
// 本轮可见正文里；对不上不猜写，交给候选箱。坏的 solo_note 不连累 skip 本身。
function validateSoloNote(mark, yanqiuText) {
  const raw = mark && mark.solo_note && typeof mark.solo_note === "object" ? mark.solo_note : null;
  if (!raw) return null;
  const text = String(raw.text || "").trim(), quote = String(raw.quote || "").trim();
  if (mark.skip !== true) return { valid:false, reason:"solo_without_skip", text, quote };
  if (!text || text.length > 200 || !quote || quote.length > 240) return { valid:false, reason:"solo_shape", text, quote };
  if (String(yanqiuText || "").indexOf(quote) < 0) return { valid:false, reason:"solo_quote_not_in_reply", text, quote };
  return { valid:true, text, quote };
}

// 自由钟那一轮的边界是叫醒票（合成 user 行），extractLastTurn 按设计返回 null。
// 这里只为 solo_note 另取一份：边界文本（票面＋其后几行工具结果，用来对 anchor）和其后全部可见正文。
function extractSoloTurn(lines) {
  const rows = (Array.isArray(lines) ? lines : []).map(x => typeof x === "string" ? JSON.parse(x) : x);
  let userIndex = -1;
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i];
    const content = row && row.message && row.message.content;
    const isToolResult = Array.isArray(content) && content.some(x => x && x.type === "tool_result");
    const userText = textBlocks(content).trim();
    if (row && row.type === "user" && row.message && row.message.role === "user" && !isToolResult && userText) {
      if (!isSyntheticUserText(userText)) return null;
      userIndex = i;
      break;
    }
  }
  if (userIndex < 0) return null;
  const user = rows[userIndex];
  const boundary = [textBlocks(user.message.content)];
  const parts = [];
  for (let i = userIndex + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || !row.message) continue;
    if (row.type === "user" && Array.isArray(row.message.content)) {
      for (const blk of row.message.content) {
        if (!blk || blk.type !== "tool_result") continue;
        boundary.push(typeof blk.content === "string" ? blk.content
          : Array.isArray(blk.content) ? blk.content.map(x => x && x.text || "").join("\n") : "");
      }
    } else if (row.type === "assistant" && row.message.role === "assistant") {
      const t = textBlocks(row.message.content).trim();
      if (t) parts.push(t);
    }
  }
  if (!parts.length) return null;
  return {
    sessionId: String(user.sessionId || rows.find(x => x && x.sessionId)?.sessionId || ""),
    turnId: String(user.uuid || ""),
    occurredAt: user.timestamp || null,
    boundaryText: boundary.join("\n"),
    yanqiuText: parts.join("\n\n")
  };
}

function textBlocks(content) {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.filter(x => x && x.type === "text").map(x => String(x.text || "")).join("\n");
}

// Claude transcript 里后台任务通知也会长成 role:user；它们不是 Lisa 的话，不能开一轮生活账本。
function isSyntheticUserText(text) {
  const t = String(text || "");
  // harness 的安全通告以 user 角色注入、无标签壳，不是 Lisa 的话（2026-09-25 气泡事故）。
  if (/^\s*Your response above was stopped by a safety classifier/i.test(t)) return true;
  // 压缩接续文以 user 角色注入（摘要+continue 指令），不是 Lisa 的话（2026-09-26 气泡事故）。
  if (/This session is being continued from a previous conversation/i.test(t)) return true;
  if (/^\s*Continue the conversation from where it left off/i.test(t)) return true;
  return /^\s*<(?:task-notification|system-reminder|cross-session-message|local-command|command-name|teammate-message)\b/i.test(t);
}

function extractLastTurn(lines) {
  const rows = (Array.isArray(lines) ? lines : []).map(x => typeof x === "string" ? JSON.parse(x) : x);
  let userIndex = -1;
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i];
    const content = row && row.message && row.message.content;
    const isToolResult = Array.isArray(content) && content.some(x => x && x.type === "tool_result");
    const userText = textBlocks(content).trim();
    if (row && row.type === "user" && row.message && row.message.role === "user" && !isToolResult && userText) {
      // 最新边界是后台票时整次忽略，不能倒退重放上一轮真人对话。
      // 例外（2026-09-25 书房直通车道）：cc_chat 唤醒票就是 Lisa 本人从 App 发来的话，
      // 票面 record.text 是她的逐字原文——把它当作这一轮的 Lisa 侧，回复才能流回 App。
      if (isSyntheticUserText(userText)) {
        const ccTexts = [];
        for (const ln of userText.split("\n")) {
          // 票文在 transcript 里可能连着 <event> 标签同行出现，先剥壳再解析。
          const t = ln.trim().replace(/^<event>/, "").replace(/<\/event>$/, "").trim();
          if (!t.startsWith("{") || t.indexOf('"wake_source"') < 0) continue;
          try {
            const j = JSON.parse(t);
            if (j && j.wake_source === "cc_chat" && j.record && typeof j.record.text === "string" && j.record.text.trim()) {
              ccTexts.push(j.record.text.trim());
            }
          } catch {}
        }
        // 票中票（2026-09-29 雪糕案）：唤醒票有时不在 user 正文里，而是折在后续
        // Read 工具结果里（哨兵输出文件被 Read 读出）。往后翻少量 tool_result 行捞同款 JSON。
        if (!ccTexts.length) {
          for (let k = i + 1; k < Math.min(rows.length, i + 8); k++) {
            const rr = rows[k];
            const cc = rr && rr.message && rr.message.content;
            if (!rr || rr.type !== "user" || !Array.isArray(cc)) continue;
            for (const blk of cc) {
              if (!blk || blk.type !== "tool_result") continue;
              const body = typeof blk.content === "string" ? blk.content
                : Array.isArray(blk.content) ? blk.content.map(x => x && x.text || "").join("\n") : "";
              for (const ln of String(body).split("\n")) {
                const t2 = ln.trim().replace(/^\s*\d+\t/, "").replace(/^<event>/, "").replace(/<\/event>$/, "").trim();
                if (!t2.startsWith("{") || t2.indexOf('"wake_source"') < 0) continue;
                try {
                  const j2 = JSON.parse(t2);
                  if (j2 && j2.wake_source === "cc_chat" && j2.record && typeof j2.record.text === "string" && j2.record.text.trim()) {
                    ccTexts.push(j2.record.text.trim());
                  }
                } catch {}
              }
            }
            if (ccTexts.length) break;
          }
        }
        if (!ccTexts.length) return null;
        userIndex = i;
        rows[i] = { ...row, __ccChatLisaText: ccTexts.join("\n") };
        break;
      }
      userIndex = i;
      break;
    }
  }
  if (userIndex < 0) return null;
  const user = rows[userIndex];
  const assistantParts = [];
  let lastAssistantUuid = "";
  for (let i = userIndex + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!row || row.type !== "assistant" || !row.message || row.message.role !== "assistant") continue;
    const text = textBlocks(row.message.content).trim();
    if (text) {
      assistantParts.push(text);
      lastAssistantUuid = String(row.uuid || lastAssistantUuid);
    }
  }
  if (!assistantParts.length) return null;
  return {
    sessionId: String(user.sessionId || rows.find(x => x && x.sessionId)?.sessionId || ""),
    turnId: String(user.uuid || ""),
    occurredAt: user.timestamp || null,
    lisaText: user.__ccChatLisaText || textBlocks(user.message.content).trim(),
    yanqiuText: assistantParts.join("\n\n"),
    lastAssistantUuid
  };
}

module.exports = { classifySegment, classifyTurn, extractLastTurn, extractSoloTurn, validateSoloNote, isSyntheticUserText, parseLedgerMarker, splitExact, validateToolMark };

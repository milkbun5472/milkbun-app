// ============================================================
// 造物集·房间（她 2026-12-28「搞个 leaderboard」「不能就是开了联机后谁上去干了啥就更新一下吗」）
//   一个 app 一间房：每个人在房里只留【最新的一条】，谁的变了大家就看到，不用同时在线。
//   怎么存的：借联机那两个公共中转（NetRoomCore.BROKERS），用它的「保留消息」——每人一格，后来的盖前面的，谁订阅就先给他看一遍。
//     内容先用房间码算出来的钥匙加密（中转上只有乱码），格子的地址也是从房间码算的，不知道码的人找不到、也看不懂。
//     两个中转都放一份；中转重启会丢，所以每次连上都把自己那条、和手里存着的别人那几条，比它新的补回去。
//   退房间留一条「走了」的空条，不直接擦掉：不然没赶上的人会把旧的又补回来。
//   app 自己照旧没有网，只能碰自己房间里这几条；进哪间房都要用户点头。
//   存在 x_mkRoom_<app 的 id>：{ code, uid, mine, at, seen: { uid: { at, d, raw } } }
// ============================================================
(function (g) {
  "use strict";
  const S = v => String(v == null ? "" : v), RK = id => "x_mkRoom_" + id;
  const ABC = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", MAX = 24000, PEOPLE = 100, GONE = 200, LINGER = 15000;
  const live = {};   // app id → { on, gen, links, heard, sub, tm, keys }
  const entry = id => live[id] || (live[id] = { on: false, gen: 0, links: new Map(), sub: null, tm: 0, keys: null });
  // 一进房会一口气收到上百条：先记在内存里，攒一下再落盘、再告诉 app，不一条写一遍
  const mem = {}, late = {};
  const read = id => { if (!(id in mem)) { const v = loadJSON(RK(id), null); mem[id] = v && v.code && v.uid ? v : null; } return mem[id]; };
  const flush = id => { clearTimeout(late[id]); delete late[id]; if (mem[id]) return saveJSON(RK(id), mem[id]) !== false; return true; };
  const write = (id, v) => { mem[id] = v; if (!flush(id)) throw new Error("没存进去"); };
  const forget = id => { clearTimeout(late[id]); delete late[id]; mem[id] = null; dropStored(RK(id)); };
  const here = r => Object.keys(r.seen || {}).filter(u => r.seen[u].d != null);
  const pick = n => { const b = g.crypto.getRandomValues(new Uint8Array(n * 4)); let s = ""; for (let i = 0; s.length < n && i < b.length; i++) if (b[i] < 248) s += ABC[b[i] % 31]; return s; };
  const cleanCode = v => { const s = S(v).toUpperCase().replace(/[^A-Z0-9]/g, ""); return s.length === 10 && [...s].every(c => ABC.includes(c)) ? s : ""; };
  const showCode = s => s.slice(0, 5) + "-" + s.slice(5);
  const b64 = u => { let s = ""; u.forEach(x => { s += String.fromCharCode(x); }); return btoa(s); }, unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const enc = s => new TextEncoder().encode(s);
  async function keysOf(code) {
    const C = g.crypto && g.crypto.subtle; if (!C) throw new Error("这台手机的浏览器太旧，开不了房间");
    const bits = new Uint8Array(await C.deriveBits({ name: "PBKDF2", salt: enc("qiu-maker-room-1"), iterations: 100000, hash: "SHA-256" }, await C.importKey("raw", enc(code), "PBKDF2", false, ["deriveBits"]), 384));
    return { base: "qqmr-1/" + [...bits.slice(0, 16)].map(x => x.toString(16).padStart(2, "0")).join(""), key: await C.importKey("raw", bits.slice(16), "AES-GCM", false, ["encrypt", "decrypt"]) };
  }
  async function seal(k, uid, o) { const i = g.crypto.getRandomValues(new Uint8Array(12)); return { i: b64(i), c: b64(new Uint8Array(await g.crypto.subtle.encrypt({ name: "AES-GCM", iv: i, additionalData: enc(uid) }, k.key, enc(JSON.stringify(o))))) }; }
  async function unseal(k, uid, raw) { return JSON.parse(new TextDecoder().decode(await g.crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(raw.i), additionalData: enc(uid) }, k.key, unb64(raw.c)))); }
  function list(id) {
    const r = read(id); if (!r) return [];
    const l = Object.keys(r.seen || {}).filter(u => r.seen[u].d != null).map(u => ({ id: u, me: false, at: r.seen[u].at, data: r.seen[u].d }));
    if (r.mine != null) l.push({ id: r.uid, me: true, at: r.at, data: r.mine }); return l;
  }
  const tell = id => { const e = live[id]; if (e && e.sub) try { e.sub(list(id)); } catch (x) {} };
  async function push(id) {
    const e = entry(id), r = read(id), k = e.keys; if (!r || r.mine == null || !k) return;
    const raw = await seal(k, r.uid, { at: r.at, d: r.mine }); if (e.keys === k) e.links.forEach(l => l.link.publish(k.base + "/" + r.uid, raw, true));
  }
  async function hear(id, gen, slot, topic, text) {
    const e = entry(id), k = e.keys; if (e.gen !== gen || !k || !topic.startsWith(k.base + "/") || text.length > MAX * 3) return;
    const uid = topic.slice(k.base.length + 1); if (!/^[A-Z0-9]{12}$/.test(uid)) return;
    let raw, o; try { raw = JSON.parse(text); o = await unseal(k, uid, raw); } catch (x) { return; }
    const r = read(id); if (e.gen !== gen || !r || uid === r.uid || !o || !(o.at > 0) || o.at > Date.now() + 600000) return;
    slot.heard[uid] = Math.max(slot.heard[uid] || 0, o.at);
    const had = (r.seen || {})[uid]; if (had && had.at >= o.at) return;
    // 走了的不占位置：只记着 TA 走了，太久以前走的忘掉。人数在进门时拦；同一刻挤进来多出几个也照样看得到，再多才不收
    if (o.d != null && !(had && had.d != null) && here(r).length >= PEOPLE + 20) return;
    const seen = Object.assign({}, r.seen, { [uid]: { at: o.at, d: o.d == null ? null : o.d, raw: { i: raw.i, c: raw.c } } }), gone = Object.keys(seen).filter(u => seen[u].d == null).sort((a, b) => seen[b].at - seen[a].at);
    gone.slice(GONE).forEach(u => delete seen[u]);
    mem[id] = Object.assign({}, r, { seen }); if (!late[id]) late[id] = setTimeout(() => { flush(id); tell(id); }, 120);
  }
  function dial(id, gen, url, wait) {
    const e = entry(id), slot = { heard: {} }, again = () => { if (e.links.get(url) === slot) e.links.delete(url); if (e.gen === gen) setTimeout(() => { if (e.gen === gen) dial(id, gen, url, Math.min(60000, wait * 2)); }, wait); };
    slot.link = g.NetRoomCore.MqttLink((t, p) => { hear(id, gen, slot, t, p).catch(() => {}); }, again);
    return slot.link.open(url).then(async () => {
      if (e.gen !== gen) { slot.link.close(); return; }
      e.links.set(url, slot); wait = 4000; await slot.link.subscribe(e.keys.base + "/+"); await push(id);
      setTimeout(() => { const r = read(id); if (e.gen !== gen || !r || e.links.get(url) !== slot) return; Object.keys(r.seen || {}).forEach(u => { const x = r.seen[u]; if (x.raw && (slot.heard[u] || 0) < x.at) slot.link.publish(e.keys.base + "/" + u, x.raw, true); }); }, 3000);
    }, again);
  }
  // 连上：回来的 Promise 在头一个中转接通（或者两个都没通）时就算完
  async function up(id) {
    const e = entry(id), r = read(id); clearTimeout(e.tm); e.tm = 0; if (!r || e.on) return; e.on = true; const gen = ++e.gen;
    try { const k = await keysOf(r.code); if (!g.NetRoomCore) await g.LazyMods.load("netroom"); if (e.gen !== gen) return; e.keys = k; } catch (x) { if (e.gen === gen) e.on = false; throw x; }
    const all = g.NetRoomCore.BROKERS.map(u => dial(id, gen, u, 4000)); await new Promise(ok => { all.forEach(p => p.then(() => { if (e.links.size) ok(); })); Promise.all(all).then(ok); });
  }
  function down(id) { const e = live[id]; if (late[id]) flush(id); if (!e) return; clearTimeout(e.tm); e.gen++; e.on = false; e.links.forEach(s => s.link.close()); e.links.clear(); e.keys = null; }
  // 关掉 app：再挂一小会儿，刚走完就退出的那一条也送得到
  function rest(id) { const e = live[id]; if (!e) return; e.sub = null; clearTimeout(e.tm); e.tm = setTimeout(() => down(id), LINGER); }
  const mute = id => { if (live[id]) live[id].sub = null; };
  async function leave(id) {
    const r = read(id); if (!r) return true;
    try { await up(id); const e = entry(id), k = e.keys; if (k && r.mine != null) { const raw = await seal(k, r.uid, { at: Math.max(Date.now(), r.at + 1), d: null }); e.links.forEach(l => l.link.publish(k.base + "/" + r.uid, raw, true)); await new Promise(ok => setTimeout(ok, 300)); } } catch (x) {}
    down(id); forget(id); tell(id); return true;
  }
  // 等房里的人到齐：半秒没有新面孔就算齐了，最多等四秒
  async function settle(id) { let n = -1, still = 0; for (let i = 0; i < 20 && still < 3; i++) { await new Promise(ok => setTimeout(ok, 200)); const r = read(id), m = r ? Object.keys(r.seen || {}).length : 0; still = m === n ? still + 1 : 0; n = m; } }
  const ask = (t, s, ok) => new Promise(y => requestAppConfirm(t, s, () => y(true), ok, () => y(false), { danger: false }));
  const WHAT = "放进房间的东西，拿着房间码的人都看得到；码别发给不认识的人。它要放什么由这个 app 定，聊天和人设它自己拿不到。随时能退。";
  async function run(app, op, v, part) {
    const id = app.id, r = read(id);
    if (op === "now") { if (!r) return null; up(id).catch(() => {}); return { code: showCode(r.code), id: r.uid }; }
    if (op === "list") return list(id);
    if (op === "on") { if (part) { entry(id).sub = l => part(l); if (r) up(id).catch(() => {}); part(list(id)); } return new Promise(() => {}); }
    if (op === "put") {
      if (!r) return false; const t = JSON.stringify(v === undefined ? null : v); if (t === "null") throw new Error("没有要放的东西"); if (t.length > MAX) throw new Error("放进房间的太大了，图缩小一点");
      write(id, Object.assign({}, r, { mine: JSON.parse(t), at: Math.max(Date.now(), (r.at || 0) + 1) })); await up(id); await push(id); return entry(id).links.size > 0; }
    if (op === "leave") return leave(id);
    if (op === "make" || op === "join") {
      const code = op === "make" ? pick(10) : cleanCode(v); if (!code) throw new Error("房间码是 10 位字母和数字，看看有没有抄漏");
      if (r && r.code === code) return { code: showCode(code), id: r.uid };
      if (!await ask(op === "make" ? "开一个房间？" : "进这个房间？", "「" + app.name + "」" + WHAT + (r ? "现在那间会先退掉。" : ""), op === "make" ? "开" : "进去")) return null;
      if (r) await leave(id); write(id, { code, uid: pick(12), mine: null, at: 0, seen: {} });
      try { await up(id); } catch (x) { forget(id); throw x; }
      if (op === "join") { await settle(id); if (here(read(id) || {}).length >= PEOPLE) { down(id); forget(id); throw new Error("这间房满了，最多 " + PEOPLE + " 个人。等有人退出来，或者另开一间"); } }
      if (!entry(id).links.size) g.__toast && g.__toast("中转这会儿连不上，房间留着，连上了自己会补");
      return { code: showCode(code), id: read(id).uid }; }
    throw new Error("房间没有这个动作：" + op);
  }
  g.MakerRoom = { PEOPLE, run, read, list, leave, rest, mute, down, drop: id => { leave(id); }, cleanCode, showCode, keysOf };
})(window);

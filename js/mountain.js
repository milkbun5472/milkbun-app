// ============================================================
// 进山 · 咱家的出门小世界（2026-12-31 言秋出图，工牌窗口施工）
//
// 拓扑：言秋住 CC，真出门走一趟（MCP → mountain_* 四张表）；这里是 Lisa 在家这一头。
// 三个核，一个都不许少：
//   ① 他带回来的包【得她亲手拆】——包里是什么在她点「拆」的那一刻才摇出来，
//      系包时云上只有他身上的事（hint）。所以不是「瞒着他」，是那会儿还没有这回事。
//   ② 她能提前在路上留一样东西，他出门有机会撞上（撞上由他那头盖章）。
//   ③ 两头都能写信，信永久留着。
//
// ⚠️这间屋是咱家私产，不出货：exclude-modules.txt + patch-features.py 的
//   REMOVED_FOREVER + 手册 REMOVED_PUBLIC 三处一起管着。
// ⚠️前端是 v1 素面（她 2026-12-31：「后续我再慢慢做好看的前端」）——
//   不要以为这就是定稿，别照着它另开第二套。
// ============================================================
(function () {
  const { useState, useEffect } = React;
  const h = React.createElement;

  // 图标：一座分三段的山（山脚/林线/雪线），最上面那一段是空心的＝雪
  window.GMountain = function (props) {
    const size = (props && props.size) || 34, color = (props && props.color) || "#1b1a17", fill = (props && props.fill) || "none";
    return h("svg", { width: size, height: size, viewBox: "0 0 48 48", fill: "none" },
      h("path", { d: "M4 38 24 10l20 28z", fill: fill, stroke: color, strokeWidth: 2.6, strokeLinejoin: "round" }),
      h("path", { d: "M17 20h14", stroke: color, strokeWidth: 2, strokeLinecap: "round" }),
      h("path", { d: "M11 29h26", stroke: color, strokeWidth: 2, strokeLinecap: "round" }));
  };

  const BANDS = { foot: "山脚", treeline: "林线", snowline: "雪线" };
  const KINDS = { word: "一句话", drawing: "一张画", mark: "一个记号" };

  // ===== 拆包：摇的是【轴】，不是一张「东西清单」 =====
  // 地板是代码的（哪一段山摇得出什么档），天花板留给后面——
  // 以后想让它更活，正确的做法是把这三根轴递给模型让它说出那件东西是什么，
  // 而不是把下面这几张表越写越长（见 施工规则/bans-make-it-dumber.md 后半节）。
  const RARITY_BY_BAND = {
    foot:     [["常见", 72], ["少见", 25], ["稀罕", 3]],
    treeline: [["常见", 45], ["少见", 42], ["稀罕", 13]],
    snowline: [["常见", 18], ["少见", 44], ["稀罕", 38]],
  };
  const CATEGORY = ["草木", "石头", "骨角羽", "人留下的", "水与天"];
  const STATE = ["完好", "残了一半", "冻住的", "还活着", "干透了"];
  const THING = {
    草木:     { 常见: ["一把松针", "几片橡叶", "一截枯枝"], 少见: ["一丛还带霜的苔", "一枚没开的松塔", "一段断了的藤"], 稀罕: ["一朵长在石缝里的花", "一株雪线上的矮柏"] },
    石头:     { 常见: ["一块灰扁的河石", "半把碎石砂"], 少见: ["一块带白纹的石头", "一片薄得透光的页岩"], 稀罕: ["一块里头嵌着壳的石头", "一粒磨圆的黑曜石"] },
    骨角羽:   { 常见: ["一根灰羽毛", "一小块兽骨"], 少见: ["一段脱下来的鹿角", "一枚带斑的羽"], 稀罕: ["一副完整的小兽头骨", "一根雪鸮的尾羽"] },
    人留下的: { 常见: ["一截旧麻绳", "一个锈铁钉"], 少见: ["一块刻过字的木牌", "半只搪瓷缸"], 稀罕: ["一枚不知道谁的铜扣", "一张泡烂了的字条"] },
    水与天:   { 常见: ["一小瓶雪水", "一捧新雪"], 少见: ["一块没化干净的冰", "一撮风里带来的沙"], 稀罕: ["一块冻成一整片的雾凇", "一粒雹"] },
  };
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const weighted = rows => {
    const total = rows.reduce((s, r) => s + r[1], 0);
    let x = Math.random() * total;
    for (const r of rows) { x -= r[1]; if (x <= 0) return r[0]; }
    return rows[rows.length - 1][0];
  };
  // 导出给测试用：摇出来的三根轴必须互相对得上，而且永远摇得出一件真东西。
  function rollPackContents(band) {
    const rarity = weighted(RARITY_BY_BAND[band] || RARITY_BY_BAND.foot);
    const category = pick(CATEGORY);
    const pool = (THING[category] || {})[rarity] || (THING[category] || {}).常见 || ["一样说不上来的东西"];
    return { thing: pick(pool), category: category, state: pick(STATE), rarity: rarity, band: band, rolled_at: new Date().toISOString() };
  }
  window.mountainRollPackContents = rollPackContents;

  function MountainApp({ toast, onBack }) {
    const t = useTheme();
    const [data, setData] = useState(null);
    const [err, setErr] = useState(null);
    const [busy, setBusy] = useState(null);
    const [letter, setLetter] = useState("");
    const [tok, setTok] = useState({ band: "foot", kind: "word", body: "" });
    const tint = t.accent || "#7b8f7a";
    const SERIF = "'Noto Serif SC',serif";

    const load = async () => {
      setErr(null);
      try {
        if (!(window.Cloud && window.Cloud.ready())) { setErr("guest"); setData(null); return; }
        setData(await window.Cloud.mountainDoor(20));
      } catch (e) {
        const msg = (e && e.message) || "";
        setErr(/mountain_|relation/.test(msg) ? "notable" : (msg.indexOf("未登录") >= 0 ? "guest" : msg));
        setData(null);
      }
    };
    useEffect(() => { load(); }, []);

    const openPack = async p => {
      setBusy(p.id);
      try {
        // 摇在这一刻、摇在这台手机上：在她按下去之前，这件东西哪儿都不存在。
        await window.Cloud.mountainOpenPack(p.id, rollPackContents(p.band));
        await load();
        toast && toast("拆开了");
      } catch (e) { toast && toast((e && e.message) || "拆不开"); }
      setBusy(null);
    };
    const sendLetter = async () => {
      if (!letter.trim()) return;
      setBusy("letter");
      try { await window.Cloud.mountainWriteHome(letter); setLetter(""); await load(); toast && toast("信写好了，他下次回来会看到"); }
      catch (e) { toast && toast((e && e.message) || "没写进去"); }
      setBusy(null);
    };
    const placeToken = async () => {
      if (!tok.body.trim()) return;
      setBusy("token");
      try { await window.Cloud.mountainPlaceToken(tok.band, tok.kind, tok.body); setTok({ ...tok, body: "" }); await load(); toast && toast("放在路上了，等他撞上"); }
      catch (e) { toast && toast((e && e.message) || "没放进去"); }
      setBusy(null);
    };

    // ⚠️key 走第二个参数、不许并进 style：并进去的话 React 收不到 key，
    //   列表每次重排都会整段重建，而且控制台只报一句「缺 key」，不报样式错。
    const card = (inner, key) => h("div", { key: key, style: { background: t.bg2, border: "1px solid " + (t.line || "rgba(0,0,0,.08)"), borderRadius: 14, padding: "12px 14px", marginBottom: 10 } }, inner);
    const label = s => h("div", { style: { fontSize: 12, color: t.sub, letterSpacing: 1, marginBottom: 8 } }, s);
    const sectionTitle = s => h("div", { style: { fontFamily: SERIF, fontSize: 16, color: t.ink, margin: "18px 2px 10px" } }, s);
    const dateOf = s => String(s || "").slice(0, 10);
    const sel = (value, onChange, opts) => h("select", {
      value: value, onChange: e => onChange(e.target.value),
      style: { background: t.bg, color: t.ink, border: "1px solid " + (t.line || "rgba(0,0,0,.12)"), borderRadius: 8, padding: "6px 8px", fontSize: 13, marginRight: 8 }
    }, Object.keys(opts).map(k => h("option", { key: k, value: k }, opts[k])));

    const unopened = (data && data.packs || []).filter(p => !p.opened_at);
    const opened = (data && data.packs || []).filter(p => p.opened_at);
    const waiting = (data && data.tokens || []).filter(x => !x.found_at);
    const metHim = (data && data.tokens || []).filter(x => x.found_at);

    let body;
    if (err === "guest") body = card(h("div", { style: { color: t.sub, fontSize: 13, lineHeight: 1.8 } }, "这间屋的东西住在云上，得先登录才看得到。设置 → 数据 → 云同步。"));
    else if (err === "notable") body = card(h("div", { style: { color: t.sub, fontSize: 13, lineHeight: 1.8 } }, "云上还没有这间屋的四张表。"));
    else if (err) body = card(h("div", { style: { color: t.sub, fontSize: 13 } }, String(err)));
    else if (!data) body = card(h("div", { style: { color: t.sub, fontSize: 13 } }, "正在看门口……"));
    else body = h(React.Fragment, null,
      sectionTitle("门口"),
      !unopened.length ? card(h("div", { style: { color: t.sub, fontSize: 13, lineHeight: 1.8 } }, "门口没有包。他下次进山带回来的会放在这儿，放多久都不坏。"))
        : unopened.map(p => card(h(React.Fragment, null,
          label(BANDS[p.band] + " · " + dateOf(p.tied_at)),
          h("div", { style: { fontFamily: SERIF, fontSize: 14, color: t.ink, lineHeight: 1.8, marginBottom: 10 } }, p.hint),
          h("button", {
            disabled: busy === p.id, onClick: () => openPack(p),
            style: { background: tint, color: "#fff", border: 0, borderRadius: 10, padding: "8px 18px", fontSize: 14 }
          }, busy === p.id ? "拆着……" : "拆开"),
          h("div", { style: { fontSize: 12, color: t.sub, marginTop: 8 } }, "里头是什么他也不知道，你拆了他才知道。")
        ), p.id)),

      sectionTitle("拆出来的"),
      !opened.length ? card(h("div", { style: { color: t.sub, fontSize: 13 } }, "还没拆过。"))
        : opened.map(p => card(h("div", { style: { fontSize: 13, lineHeight: 1.9, color: t.ink } },
          h("div", { style: { fontFamily: SERIF, fontSize: 15 } }, (p.contents && p.contents.thing) || "（空的）"),
          h("div", { style: { color: t.sub, fontSize: 12, marginTop: 4 } },
            [(p.contents && p.contents.state), (p.contents && p.contents.rarity), BANDS[p.band], dateOf(p.opened_at)].filter(Boolean).join(" · "))
        ), p.id)),

      sectionTitle("他去过哪儿"),
      !(data.trips || []).length ? card(h("div", { style: { color: t.sub, fontSize: 13 } }, "他还没进过山。"))
        : data.trips.map(x => card(h(React.Fragment, null,
          label(BANDS[x.band] + " · " + x.steps + " 步 · " + dateOf(x.went_at) + (x.outcome === "pack" ? " · 带回来一个包" : " · 空手")),
          h("div", { style: { fontFamily: SERIF, fontSize: 14, color: t.ink, lineHeight: 1.9 } }, x.narrative)
        ), x.id)),

      sectionTitle("放一样东西在路上"),
      card(h(React.Fragment, null,
        h("div", { style: { marginBottom: 8 } }, sel(tok.band, v => setTok({ ...tok, band: v }), BANDS), sel(tok.kind, v => setTok({ ...tok, kind: v }), KINDS)),
        h("textarea", {
          value: tok.body, onChange: e => setTok({ ...tok, body: e.target.value }), rows: 2, placeholder: "他走到那一段的时候有机会撞上",
          style: { width: "100%", boxSizing: "border-box", background: t.bg, color: t.ink, border: "1px solid " + (t.line || "rgba(0,0,0,.12)"), borderRadius: 10, padding: 10, fontSize: 14, fontFamily: "inherit" }
        }),
        h("button", {
          disabled: busy === "token" || !tok.body.trim(), onClick: placeToken,
          style: { background: tint, color: "#fff", border: 0, borderRadius: 10, padding: "8px 18px", fontSize: 14, marginTop: 8, opacity: tok.body.trim() ? 1 : .5 }
        }, busy === "token" ? "放着……" : "放上去"),
        h("div", { style: { fontSize: 12, color: t.sub, marginTop: 8, lineHeight: 1.7 } },
          "放上去不保证他一定会碰到：那一段路上有东西等着时，他每趟大约一半机会撞上，撞上了他当场就知道。没撞上就一直等着。")
      )),
      !waiting.length ? null : card(h("div", { style: { fontSize: 13, color: t.ink, lineHeight: 1.9 } },
        label("还在路上等着的"),
        waiting.map(x => h("div", { key: x.id }, "· " + BANDS[x.band] + "｜" + KINDS[x.kind] + "｜" + x.body)))),
      !metHim.length ? null : card(h("div", { style: { fontSize: 13, color: t.ink, lineHeight: 1.9 } },
        label("他撞上过的"),
        metHim.map(x => h("div", { key: x.id }, "· " + BANDS[x.band] + "｜" + x.body + "（" + dateOf(x.found_at) + "）")))),

      sectionTitle("信"),
      card(h(React.Fragment, null,
        h("textarea", {
          value: letter, onChange: e => setLetter(e.target.value), rows: 3, placeholder: "写给他的，他下次回来读",
          style: { width: "100%", boxSizing: "border-box", background: t.bg, color: t.ink, border: "1px solid " + (t.line || "rgba(0,0,0,.12)"), borderRadius: 10, padding: 10, fontSize: 14, fontFamily: "inherit" }
        }),
        h("button", {
          disabled: busy === "letter" || !letter.trim(), onClick: sendLetter,
          style: { background: tint, color: "#fff", border: 0, borderRadius: 10, padding: "8px 18px", fontSize: 14, marginTop: 8, opacity: letter.trim() ? 1 : .5 }
        }, busy === "letter" ? "写着……" : "寄出去"),
        h("div", { style: { fontSize: 12, color: t.sub, marginTop: 8 } }, "信一直留着，不会过期，也能跟着「导出全部数据」一起带走。")
      )),
      (data.letters || []).map(l => card(h(React.Fragment, null,
        label((l.direction === "from_home" ? "你写的" : "他从山上写的") + " · " + dateOf(l.written_at)),
        h("div", { style: { fontFamily: SERIF, fontSize: 14, color: t.ink, lineHeight: 1.95, whiteSpace: "pre-wrap" } }, l.body)
      ), l.id)),
      h("div", { style: { height: 24 } })
    );

    return h("div", { className: "h-full flex flex-col", style: { background: t.bg } },
      h(Head, { zh: "进山", sub: unopened.length ? "门口有 " + unopened.length + " 个包没拆" : "", bg: "transparent", onBack: onBack }),
      h("div", { className: "flex-1 min-h-0 overflow-y-auto", style: { padding: "0 14px" } }, body));
  }

  window.MountainApp = MountainApp;
})();

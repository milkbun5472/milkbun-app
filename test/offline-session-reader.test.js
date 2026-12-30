const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const src = fs.readFileSync(require('node:path').join(__dirname, '../js/components.js'), 'utf8');
// 桩照着【这一页现在真的要用什么】给（施工规则/stub-from-the-writer）：
//   v74.732 顶栏多了一颗「导出这一场」，它要用 offlineSessionsText / stampSlug / saveTextFile。
const saved = [];
const ctx = { h: (type, props, ...children) => ({ type, props, children }), F_BODY: '', fsz: n => n, F_DISPLAY: '',
  IArrow: 'arrow', ITrash: 'trash', OffCard: 'card', offlineSubSkin: t => t,
  offlineSessionsText: () => '一场', stampSlug: () => '戳',
  saveTextFile: (name, text) => saved.push([name, text]), window: {},
  // 往期补收进时刻那一套（她 2026-10-13）：挑选态、包卡、底栏、那颗星
  useState: v => [typeof v === 'function' ? v() : v, () => {}], offPickCard: card => card, OffPickBar: 'pickbar', CGlyph: 'glyph',
  // 书页（她 2026-11-30）：读设置、切换、那一页
  offBookLoad: () => ({ on: false }), OFFBOOK_KEY: 'x_offBook', OfflineBookView: 'book', saveJSON: () => {},
  // 往期也只画一截、能从查找记录跳过来（2026-12-14）：窗口、箭头、定位
  useRef: v => ({ current: v }), useEffect: () => {}, ChatJumpArrows: 'jump', offLocateCard: () => {}, offRoundCount: () => 0,
  useChatWindow: (ref, n) => ({ winStart: 0, winEnd: n - 1, growMore() {}, growDown() {}, toLatest() { return false; }, reveal() {}, startRef: { current: 0 } }) };
vm.createContext(ctx);
vm.runInContext(src.slice(src.indexOf('function OfflineSessionReader('), src.indexOf('function OfflinePastSessions(')), ctx);
function fixture(extra = {}) {
  const session = { id: 'off_1', startTs: 1, endTs: 2, summary: '总结', msgs: [{ id: 'n_1', role: 'narration', content: '场景', ts: 1 }], customNotes: ['旧便签', { id: 'note_1', text: '新便签' }] };
  const calls = [], props = { session, sessions: [{ id: 'other' }, session], t: {}, profile: {},
    fmtStamp: ts => String(ts), onClose: () => calls.push('close'), onDelSession: (...args) => calls.push(args), ...extra };
  return { tree: ctx.OfflineSessionReader(props), calls, props };
}
test('单人群聊共享只读详情，身份和状态入口完整传递', () => {
  assert.equal((src.match(/h\(OfflineSessionReader, /g) || []).length, 2);
  for (const extra of [{ char: { id: 'c' } }, { members: [{ id: 'g' }], showNotes: true, onOpenState: () => {} }]) {
    const f = fixture(extra), card = f.tree.children[1].children[5][0];   // [0] 是上下跳的箭头（2026-12-14），[3] 是「补拍」那一块（没开时 null）
    assert.equal(card.props.m, f.props.session.msgs[0]);
    assert.equal(card.props.editable, false);
    assert.equal(card.props.char, extra.char);
    assert.equal(card.props.members, extra.members);
    assert.equal(card.props.onOpenState, extra.onOpenState);
    assert.equal(card.props.meProfile, f.props.profile);
  }
});
test('返回只关闭当前详情，删除先关闭再传原 ID 与原列表索引', () => {
  const f = fixture();
  f.tree.children[0].children[0].props.onClick();
  assert.deepEqual(f.calls, ['close']);
  f.tree.children[0].children[4].props.onClick();   // [2] 是「补拍」（没给 onShootPast 时 null）
  assert.deepEqual(f.calls, ['close', 'close', ['off_1', 1]]);
  assert.equal(fixture({ onDelSession: null }).tree.children[0].children[4], null);
});
test('便签仅显式启用时展示，正文层级与原滚动样式不变', () => {
  assert.equal(fixture().tree.children[1].children[3], false);   // 2026-12-30 [1] 多了「碰头之前」，往后挪一格
  const tree = fixture({ showNotes: true }).tree, notes = tree.children[1].children[3];   // [0] 箭头、[1] 碰头之前、[2] 总结
  assert.equal(notes.children[1][0].children[0], '· 旧便签');
  assert.equal(notes.children[1][1].children[0], '· 新便签');
  assert.equal(tree.props.className, 'absolute inset-0 z-20 flex flex-col');
  assert.equal(tree.children[1].props.className, 'flex-1 overflow-y-auto px-5 py-5');
});

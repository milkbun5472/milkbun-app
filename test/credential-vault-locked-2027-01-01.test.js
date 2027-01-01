// 2027-01-01 整份数据搬进新壳：旧锁跟不过来，金库解不开，结果连新填的密钥也存不进去（一条解不开就整批抛错）。
const test = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path");
const src = fs.readFileSync(path.join(__dirname, "../js/credential-vault.js"), "utf8");
function boot(db, ls, opts = {}) {
  const later = f => setTimeout(f, 0);
  const indexedDB = { open() { const r = {}; later(() => { r.result = {
    close() {}, objectStoreNames: { contains: () => true },
    transaction(store) { const tx = {}; tx.objectStore = () => ({
      get(k) { const q = {}; later(() => { if (opts.badKey && store === "keys" && k === "device") { q.error = new Error("unwrap"); q.onerror(); return; } q.result = db[store].get(k); q.onsuccess(); tx.oncomplete && tx.oncomplete(); }); return q; },
      put(v, k) { const q = {}; later(() => { db[store].set(k, v); q.result = k; q.onsuccess(); tx.oncomplete && tx.oncomplete(); }); return q; } }); return tx; } };
    r.onsuccess(); }); return r; } };
  const window = {}, localStorage = { getItem: k => ls[k] ?? null, setItem: (k, v) => { ls[k] = v; } };
  new Function("window", "indexedDB", "localStorage", "crypto", src)(window, indexedDB, localStorage, globalThis.crypto);
  return window;
}
const fresh = () => ({ keys: new Map(), credentials: new Map() });
const lines = [{ id: "a", name: "甲", apiKey: "old-a" }, { id: "b", name: "乙", apiKey: "old-b" }];
for (const [name, lose, opts] of [
  ["锁没了", db => db.keys.delete("device"), {}],
  ["锁那一格读就报错", () => {}, { badKey: true }],
]) test(name + "：线路都在、能重新填、重开还在，没填的不受连累，旧的不丢", async () => {
  const db = fresh(), ls = {};
  await boot(db, ls).CredentialVault.persistApiProfiles(lines);
  lose(db); const oldA = db.credentials.get("cred:a"), oldB = db.credentials.get("cred:b");
  let w = boot(db, ls, opts);
  assert.equal(await w.CredentialVault.hydrateApiCredentials(), 2);
  assert.equal(w.__credentialVaultLocked, 2);
  const list = w.CredentialVault.materializeApiProfiles([]);
  assert.deepEqual(list.map(p => [p.name, p.apiKey]), [["甲", undefined], ["乙", undefined]]);
  await w.CredentialVault.persistApiProfiles(list.map(p => p.id === "a" ? { ...p, apiKey: "new-a" } : p));
  assert.equal(db.credentials.get("cred:b"), oldB, "没重填的那条不许动");
  assert.equal(db.credentials.get("cred:a").sealed.cipher, oldA.cipher, "解不开的那份要留着");
  w = boot(db, ls, opts); await w.CredentialVault.hydrateApiCredentials();
  assert.equal(w.__credentialVaultLocked, 1);
  assert.deepEqual(w.CredentialVault.materializeApiProfiles([]).map(p => p.apiKey), ["new-a", undefined]);
  assert.ok(!/new-a|old-/.test(JSON.stringify(ls)), "密钥不许落进明文");
});
test("锁好好的时候照旧：改一条不丢另一条", async () => {
  const db = fresh(), ls = {}; await boot(db, ls).CredentialVault.persistApiProfiles(lines);
  const w = boot(db, ls); await w.CredentialVault.hydrateApiCredentials();
  assert.equal(w.__credentialVaultLocked, 0);
  await w.CredentialVault.persistApiProfiles([{ id: "a", name: "甲" }, { id: "b", name: "乙", apiKey: "b2" }]);
  assert.deepEqual(w.CredentialVault.materializeApiProfiles([]).map(p => p.apiKey), ["old-a", "b2"]);
});
test("文字模型卡片：缺密钥的标出来；一排按钮放不下就换行，不许一个字一行", () => {
  const ui = fs.readFileSync(path.join(__dirname, "../js/screens-ui.js"), "utf8");
  assert.match(ui, /p\.baseUrl && !p\.apiKey \?[^\n]*"还没填密钥"/);
  const rows = ui.split("\n").map((l, i, a) => a.slice(Math.max(0, i - 2), i).join("\n") + (/"复制副本"\)/.test(l) ? "" : "\0")).filter(x => !x.includes("\0"));
  assert.equal(rows.length, 4);
  for (const r of rows) assert.match(r, /flexWrap: "wrap", whiteSpace: "nowrap"/);
});

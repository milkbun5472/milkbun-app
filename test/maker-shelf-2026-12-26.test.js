// 造物集挂着的能分类、排序、钉住（她 2026-12-26「挂着的多了有没有办法排序分类一下」）
const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path"), vm = require("vm");
const src = fs.readFileSync(path.join(__dirname, "../js/maker.js"), "utf8"), i = src.indexOf("  const SHELF = "), seg = src.slice(i, src.indexOf("  const askCat = ", i));
const make = () => { const db = { list: [] }; const f = new Function("loadJSON", "saveJSON", "listAll", "saveList", "g", "S", "CustomEvent", seg + "return { arrange, shelfOf, saveShelf, moveApp, putCat, usedNow };"); return Object.assign(f((k, d) => k in db ? JSON.parse(JSON.stringify(db[k])) : d, (k, v) => { db[k] = v; }, () => JSON.parse(JSON.stringify(db.list)), l => { db.list = l; }, { dispatchEvent() {} }, x => String(x == null ? "" : x), class {}), { db }); };
const id = n => (1766000000000 + n * 1000).toString(36) + "abcd", ids = l => l.map(a => a.name).join("");
test("四种排法、钉住的在前、按类筛", () => {
  const K = make(); K.db.list = [{ id: id(1), name: "乙" }, { id: id(3), name: "甲" }, { id: id(2), name: "丙", pin: true }]; const s = o => Object.assign(K.shelfOf(), o);
  assert.equal(ids(K.arrange(K.db.list, s({ by: "new" }), null)), "丙甲乙"); assert.equal(ids(K.arrange(K.db.list, s({ by: "own" }), null)), "丙乙甲");
  assert.equal(ids(K.arrange(K.db.list, s({ by: "use", used: { [id(1)]: 9 } }), null)), "丙乙甲"); assert.equal(ids(K.arrange(K.db.list, s({ by: "name" }), null)), "丙甲乙");
  K.saveShelf({ cats: ["游戏"] }); K.putCat([id(1)], "游戏"); assert.equal(ids(K.arrange(K.db.list, K.shelfOf(), "游戏")), "乙"); assert.equal(ids(K.arrange(K.db.list, K.shelfOf(), "")), "丙甲");
  K.saveShelf({ cats: [] }); assert.equal(K.arrange(K.db.list, K.shelfOf(), "").length, 3, "类没了，里面的 app 回到没分的，不会不见");
});
test("自己排只在眼前这一串里换位置；用过的记得住，删掉的不留", () => {
  const K = make(); K.db.list = ["a", "b", "c", "d"].map((n, i) => ({ id: id(i), name: n })); K.moveApp(id(3), -1, [id(0), id(3)]); assert.equal(ids(K.db.list), "dabc"); K.moveApp(id(3), 1, [id(3), id(0)]); assert.equal(ids(K.db.list), "adbc"); K.moveApp(id(0), -1, [id(0)]); assert.equal(ids(K.db.list), "adbc");
  K.saveShelf({ used: { gone: 1 } }); K.usedNow(id(1)); assert.deepEqual(Object.keys(K.shelfOf().used), [id(1)]);
});

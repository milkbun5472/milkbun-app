// 不许再新写死主面具（她 2026-11-20 立）。
// 跟某个角色说话的地方要用 profileFor(charId)（单聊）或 herNameIn(gid) / groupProfileFor(gid)（群聊），
// 不是 profile / userName(profile)。
// 这是一道棘轮：下面是现存的数量（含真该用主面具的地方，如主面具列表、论坛 ID、生日表）。
// 只许变少不许变多。改掉一处就把这里的数字跟着调小；真要新加一处主面具，先想清楚它是不是全局的。
const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const BASE = { "netroom.js": 2, "app.js": 199, "assistant.js": 2, "astro-core.js": 1, "astro.js": 1, "capsule.js": 1, "companion.js": 1, "components.js": 27, "core.js": 2, "debate.js": 3, "dream.js": 1, "dreamjournal.js": 2, "engine.js": 23, "fairy-garden.js": 18, "fanfic-core.js": 2, "fanfic.js": 2, "games.js": 11, "impression-core.js": 1, "impression.js": 1, "ledger.js": 1, "listen-talk.js": 2, "live.js": 2, "map.js": 1, "memo.js": 1, "phone-ui.js": 8, "pomodoro.js": 1, "read.js": 7, "screens-ui.js": 4, "shike.js": 1, "shua.js": 1, "study.js": 11, "style-lab.js": 2, "tarot.js": 1, "theater.js": 1, "trpg.js": 1, "watch.js": 3, "weekly.js": 1,  };
// 2026-12-24 app.js 196→197：造物集里 app 问「用户叫什么」（没有哪个角色在场），是全局的「我」；带了角色的那条走 profileFor。
// 2026-12-21 components.js 26→27：给自己发消息那一格（__self）的名字，是全局的「我」，不对着任何一个角色。
//   同一轮把长文件、情侣抽屉回信那两处写死主面具的改成了 profileFor(char.id)，app.js 回到 196。
// 2026-12-02 app.js 195→196：论坛 forumHerNames 认「这是她」要把她所有名字都算上（论坛昵称、主面具名、小号名），是全局的「我」。
// 2026-11-29 app.js 187→195：新增的是拍立得/合照（一张图里好几个人，没有单一对面）、电影/故事卷宗的 me 主角、
//   网聊室 __self 外形、论坛自己的 handle 兜底、剧场 meName——都是全局的「我」；送礼记账那处改成了 profileFor(charId)。
// 2026-12-23 app.js 197→199：造物集的「我」（app 拿到的用户名字、画合照里的我）是全局主面具；转发进群那处改成了 herNameIn(gid)。
const RE = /userName\(profile\)|profile\.name/g;
test("没有新写死主面具的地方", () => {
  const dir = path.join(__dirname, "..", "js");
  const over = [];
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith(".js"))) {
    const n = (fs.readFileSync(path.join(dir, f), "utf8").match(RE) || []).length;
    if (n > (BASE[f] || 0)) over.push(f + "：" + n + " 处（上限 " + (BASE[f] || 0) + "）");
  }
  assert.deepStrictEqual(over, [], "新加了 userName(profile) / profile.name。跟角色说话用 profileFor(charId)，群里用 herNameIn(gid)；确实是全局主面具才调高上限：\n" + over.join("\n"));
});

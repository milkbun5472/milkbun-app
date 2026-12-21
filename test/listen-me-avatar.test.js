const test = require("node:test"), assert = require("node:assert"), fs = require("fs"), path = require("path");
const lt = fs.readFileSync(path.join(__dirname, "..", "js/listen-talk.js"), "utf8");
const app = fs.readFileSync(path.join(__dirname, "..", "js/app.js"), "utf8");
test("一起听：她的头像走 Avatar、用跟这个人聊天时那张面具", () => {
  assert.ok(lt.includes('h(Avatar, { character: isMe ? { name: me.name || "我", avatarImage: me.avatarImage'));
  assert.ok(!/isMe \? \(me\.avatarImage \? h\("img"/.test(lt));
  assert.ok(app.includes("avatarImage: meChatAvatarOf(listen.partnerId)"));
  assert.ok(/const meChatAvatarOf = charId => \{[\s\S]{0,200}c\.myChatAvatar/.test(app));
});

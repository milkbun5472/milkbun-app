// 自己架的 Gemini 协议网关要认得出来（她 2026-12-29 接本机那个反代：「我们没有选协议的地方」）。
//   app 里方言是【按地址猜】的，只认官方那两个域名；自己架的网关域名什么样都有，猜不出来，
//   于是会被当成 OpenAI 格式发 /v1/chat/completions，一枪就挂。给一条显式标识：结尾写 #gemini。
"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const SRC = fs.readFileSync(path.join(__dirname, "..", "js", "engine.js"), "utf8");
// 只取这几个纯函数来真跑，不拖整份 engine
function load() {
  const grab = name => { const i = SRC.indexOf(name); assert.ok(i > 0, "没找到 " + name); return i; };
  const seg = SRC.slice(grab("function detectFormat"), grab("const CATS_HOSTS"));
  const clean = SRC.slice(grab("function cleanBaseUrl"), grab("function normalizedOpenAIBase"));
  const ctx = {}; vm.createContext(ctx);
  vm.runInContext(clean + "\n" + seg + "\n", ctx);
  return ctx;
}

test("结尾写 #gemini 就按 Gemini 方言发", () => {
  const { detectFormat } = load();
  assert.equal(detectFormat("https://lisamacbook-air.tail542792.ts.net:8445#gemini"), "gemini");
  assert.equal(detectFormat("https://h.example.com:8445/#gemini"), "gemini");
  assert.equal(detectFormat({ baseUrl: "https://h.example.com:8445#Gemini" }), "gemini", "大小写要都认");
});

test("官方那两个域名照旧，别的照旧按 OpenAI", () => {
  const { detectFormat } = load();
  assert.equal(detectFormat("https://generativelanguage.googleapis.com"), "gemini");
  assert.equal(detectFormat("https://api.anthropic.com"), "anthropic");
  assert.equal(detectFormat("https://api.dzzi.ai/v1"), "openai");
  assert.equal(detectFormat("https://h.example.com:8445"), "openai", "没写标识的不许自作主张");
  assert.equal(detectFormat("https://gemini-relay.example.com/v1"), "openai", "域名里带 gemini 不算，只认结尾那个标识");
});

test("发请求前标识要摘掉，不然会拼成 host#gemini/v1beta", () => {
  const { geminiRootOf } = load();
  assert.equal(geminiRootOf("https://h.example.com:8445#gemini"), "https://h.example.com:8445");
  assert.equal(geminiRootOf("https://h.example.com:8445/#gemini"), "https://h.example.com:8445");
  assert.equal(geminiRootOf("  https://h.example.com:8445#gemini  "), "https://h.example.com:8445", "手机上粘地址常带空格");
  assert.equal(geminiRootOf("https://generativelanguage.googleapis.com"), "https://generativelanguage.googleapis.com");
});

test("摘标识只有一处，拉模型和发消息都问它要根", () => {
  assert.equal(SRC.split("function geminiRootOf").length - 1, 1, "不止一处");
  assert.equal(SRC.split("geminiRootOf(p.baseUrl)").length - 1, 2, "拉模型＋发消息两处没都接上");
  assert.ok(!/const gUrl = base \+ "\/v1beta/.test(SRC), "发消息那条还在用没摘标识的 base");
});

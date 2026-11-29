# 角色写给她看的字，一律带翻译（她 2026-11-29 立）

她原话：**「我已经来来回回无数次让你把所有翻译都接上了 但是每次都会有漏」「你加个测试以后新功能都要记得带上翻译」。**

外语角色（开着「外语消息自带中译」）写的每一段给她看的字，都要能看懂。漏一处，她就得截图来报一次。

## 两头都要接

1. **写字那头**：
   - 走 `runProbe` 且是 `voice` / `voiceThought` / `voiceScene` 的：`probeBiLine` 自动加「原文 | 中文」那条，不用管。
   - 聊天回复 JSON 里的字段：`bilingualRule` 按「这段字写给谁看」判，**不点名字段**——新加字段只要是写给她看的，自动算进去。别回去一个个点名。
   - 直接 `callAI` 写角色的话：带 `biFor`（engine.js callAI 里那一段），或者把 `probeBiLine(char)` 拼进 system。
2. **出屏那头**：卡片里把角色写的字当孩子塞进 `h(...)` 时，一律过公共出口 `transShow(text)`（components.js）：外语带译文、中文原样、老数据挂「译」。
   - 画进图片里（存到手机的明信片、剧照字幕）的，用「原文（中文）」拼好再画。
   - **不许另写一份翻译显示组件**——只有 `transShow` / `TransText` 这一条路。

## 守门的测试

`test/translation-everywhere.test.js`：扫全部 js，凡是 `}, x.text)` 这种把「像人写的字」（text/note/say/letter/reply/content/caption/message/summary/why/line……）直接塞进卡片、没过 `transShow` 的，就红。
真不是写给她看的（数字、id、系统标签）才进 `ALLOW`，并写清为什么。

判据一句话：**这段字是角色写给她看的吗？是 → 两头都接。**

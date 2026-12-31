# 安卓壳

一个只装着公共版网址的 WebView 窗口。**包里没有任何站内代码**（0 个 js/html/css），
所以站内怎么更新都不用重发包——用户下次打开就是新的。

```bash
JAVA_HOME=/opt/homebrew/opt/openjdk@21 ./gradlew assembleRelease
# 产物：app/build/outputs/apk/release/app-release.apk
```

## 签名

正式签名的钥匙和密码只在本机 `~/.gradle/gradle.properties`，不进仓库：

```
QIUQIU_STORE_FILE=/路径/qiuqiu-release.jks
QIUQIU_KEY_ALIAS=qiuqiu
QIUQIU_STORE_PASSWORD=……
```

配不齐就自动退回 debug 签名，编译照常过（别人 clone 下来不至于卡死），
但那种包只能自己试、不能发。

⚠️**钥匙丢了就永远发不了更新包**：签名一换，系统拒绝覆盖安装（`INSTALL_FAILED_UPDATE_INCOMPATIBLE`），
用户只能卸载重装，而卸载＝数据全没。包名同理，发出去就不能改。

## 壳里只有三件事

1. **进门那张 cookie 要活过「上划杀掉」**（门在服务端，每台设备输一次口令换一个专属码）。
   安卓只在正常关闭时才把 cookie 落盘，所以 `onPause` 里显式 `flush()` 一次。

2. **`<a download>` 的 blob 下载**：安卓 WebView 会静默吃掉它，而导出备份正是走这条路。
   注入一段 JS 把 blob 读成 data url 分块递给原生，再走系统保存面板让用户选位置。

3. **后台把站内那一轮叫起来**（`TickWorker`）：角色主动找你那套判断原来只在 app 打开时跑。
   每 15 分钟开一个看不见的 WebView，装上页面，叫一下 `window.__bgTick()`。
   ⚠️壳里不判断「谁想说话」，一个字都不写——那套判断只许有一份，在 `js/app.js`。

### TickWorker 踩过的坑

**别用 `View.postDelayed`。** 这个 WebView 从来没挂进界面，`View.postDelayed` 会把任务排进
`mRunQueue`、等 attach 到窗口才跑——而它永远不会 attach，于是回调永远不来，
表现是「页面装好了，然后什么都没发生」。用 `Handler(Looper.getMainLooper())`。

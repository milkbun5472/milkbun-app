# iOS 壳的数据搬家

换签名（免费 7 天签 → 付费开发签名）时，iOS 会拒绝原地升级，必须删 app 重装，
容器跟着一起没。这三个脚本把整个容器按字节搬过去，**全程不用点 app 里的导出**
——那边有十几 GB 的图，走 json 导出又慢又容易崩。

```bash
./导出.sh              # 手机 → 电脑（只读）
./体检.sh <目录>        # 验这份数据完不完整
./导回.sh <目录>        # 电脑 → 新壳，灌完自动核对张数
```

## 前提

**导回只能灌进开发签名的 app**（带 `get-task-allow`，Xcode 装的都是）。
TestFlight 和 App Store 的包没这个权限，灌不进去。

**新壳必须指向和导出那台一模一样的网址**，见下面 salt 那条。

## 搬的是哪些路径

| 路径 | 是什么 |
|---|---|
| `Library/WebKit/WebsiteData/Default` | localStorage + IndexedDB（含图库 blob）+ **salt** |
| `Library/Application Support` | `LisaPhoneMedia/selfies`，壳的原生图片存储 |
| `Library/Cookies`、`Library/Preferences`、`Documents` | 零碎 |

`Library/Caches` **故意不搬**，那是网络缓存，纯垃圾。

## 四个踩过的坑

1. **salt 是命门。** `WebsiteData/Default/salt` 是每个 app 容器各自随机生成的，
   源站目录名 = 加盐哈希。漏掉 salt，新 app 用自己的盐去算，算出另一个目录名，
   **数据明明在盘上却完全看不见，表现得跟全新安装一模一样——而且不报错。**
   体检第一条就卡这个。

2. **`Application Support/LisaPhoneMedia` 不在网页数据库里。** 角色自拍走
   `AppDelegate.swift` 的原生媒体桥，只有 iOS 壳才有。第一版漏了它，6.6G 自拍
   会无声消失，而体检还报全绿。改壳的存储位置时，这里要跟着改。

3. **`devicectl copy` 拷的是目录的「内容」，不是目录本身。** 目的地必须写完整
   路径（`$OUT/$p`），不能写父目录，否则会少一层。

4. **`ls *.blob` 在几千个长路径下会炸 ARG_MAX**，然后谎报「一个文件都没有」，
   看着像数据损坏。一律用 `find`。

## 顺带

图全是 1024×1536 的无损 PNG，一张 2.8MB。转 JPEG q85 只要 589KB（小 5 倍），
HEIC 286KB（小 10 倍，但安卓和网页显示不了）。哪天要治存储膨胀从这里下手。

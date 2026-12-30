#!/bin/bash
# 把一份导出的数据灌回手机上的新壳
# 前提: 新壳必须是【开发签名】装的(Xcode 装的都是)。TestFlight / App Store 的包没权限,灌不进去。
# 用法: ./导回.sh <导出目录>
set -euo pipefail
D="${1:?用法: ./导回.sh <导出目录>}"
BUNDLE="${BUNDLE:-com.lisa.xiaoshouji}"

"$(dirname "$0")/体检.sh" "$D" || { echo; echo "这份数据没通过体检,不往手机上灌。"; exit 1; }

echo
echo "== 找手机"
DEV=$(xcrun devicectl list devices 2>/dev/null \
  | grep -E 'iPhone' | grep -E 'connected|available' \
  | grep -oE '[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}' | head -1)
[ -n "$DEV" ] || { echo "没找到已连接的 iPhone。"; exit 1; }

xcrun devicectl device info apps --device "$DEV" 2>/dev/null | grep -q "$BUNDLE" \
  || { echo "手机上还没装 $BUNDLE —— 先用 Xcode 装上新壳。"; exit 1; }

cat <<'TIP'

⚠️  灌之前确认这三件事:
   1. 新壳已经装好,而且【打开过一次】,等页面加载完再退
      (不打开一次,WebKit 的目录还不存在,灌不进去)
   2. 新壳指向的网址和导出那台【一模一样】
      地址变了 = 哈希变了 = WebKit 找不到这些数据
   3. app 已经完全退掉(上划关掉)

TIP
read -r -p "    三条都确认了按回车,Ctrl-C 放弃: " _

for p in "Library/WebKit/WebsiteData/Default" "Library/Application Support" "Library/Cookies" "Library/Preferences" "Documents"; do
  [ -e "$D/$p" ] || { echo "跳过 $p (导出里没有)"; continue; }
  echo "== 灌 $p"
  xcrun devicectl device copy to --device "$DEV" \
    --domain-type appDataContainer --domain-identifier "$BUNDLE" \
    --source "$D/$p" --destination "$p" 2>&1 \
    | grep -vE "^[0-9]{2}:[0-9]{2}:[0-9]{2} " || true
done

echo
echo "== 核对手机上的文件数"
LOCAL=$(find "$D/Library/WebKit/WebsiteData/Default" -name "*.blob" 2>/dev/null | wc -l | tr -d ' ')
PHONE=$(xcrun devicectl device info files --device "$DEV" \
  --domain-type appDataContainer --domain-identifier "$BUNDLE" \
  --subdirectory Library/WebKit/WebsiteData/Default 2>/dev/null | grep -c "\.blob" || echo 0)
echo "   电脑上 $LOCAL 张 / 手机上 $PHONE 张"
if [ "$LOCAL" = "$PHONE" ]; then echo "✅ 对上了。打开 app 看看图。"
else echo "❌ 对不上,别急着用,再灌一次或者找我。"; exit 1; fi

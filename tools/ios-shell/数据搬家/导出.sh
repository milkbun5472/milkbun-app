#!/bin/bash
# 把 iPhone 上秋秋机壳的全部数据拷到电脑上(只读,手机上什么都不改)
# 用法: ./导出.sh [输出目录]
set -euo pipefail

BUNDLE="${BUNDLE:-com.lisa.xiaoshouji}"
OUT="${1:-$HOME/Desktop/秋秋机-iOS数据-$(date +%Y%m%d-%H%M)}"

# 要搬的(相对容器根);Library/Caches 是网络缓存,故意不搬
PATHS=(
  "Library/WebKit/WebsiteData/Default"
  "Library/Application Support"
  "Library/Cookies"
  "Library/Preferences"
  "Documents"
)

echo "== 找手机"
DEV=$(xcrun devicectl list devices 2>/dev/null \
  | grep -E 'iPhone' | grep -E 'connected|available' \
  | grep -oE '[0-9A-Fa-f]{8}-([0-9A-Fa-f]{4}-){3}[0-9A-Fa-f]{12}' | head -1)
[ -n "$DEV" ] || { echo "没找到已连接的 iPhone。插上线,解锁,信任这台电脑。"; exit 1; }
echo "   $DEV"

xcrun devicectl device info apps --device "$DEV" 2>/dev/null | grep -q "$BUNDLE" \
  || { echo "手机上没装 $BUNDLE"; exit 1; }

echo
echo "⚠️  开始前请把 app 完全退掉(上划关掉,不是切后台)。"
echo "    不退的话有几率拷到写了一半的数据库。"
read -r -p "    退好了按回车继续,Ctrl-C 放弃: " _

mkdir -p "$OUT"
for p in "${PATHS[@]}"; do
  echo "== $p"
  mkdir -p "$OUT/$p"
  xcrun devicectl device copy from --device "$DEV" \
    --domain-type appDataContainer --domain-identifier "$BUNDLE" \
    --source "$p" --destination "$OUT/$p" 2>&1 \
    | grep -vE "^[0-9]{2}:[0-9]{2}:[0-9]{2} " || true
done

{
  echo "包名: $BUNDLE"
  echo "设备: $DEV"
  echo "时间: $(date '+%Y-%m-%d %H:%M:%S %Z')"
  echo "总大小: $(du -sh "$OUT" | cut -f1)"
  echo "文件数: $(find "$OUT" -type f | wc -l | tr -d ' ')"
} > "$OUT/说明.txt"

echo
echo "== 导出完成: $OUT"
cat "$OUT/说明.txt"
echo
"$(dirname "$0")/体检.sh" "$OUT"

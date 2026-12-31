#!/bin/bash
# 检查一份导出的数据完整不完整 —— 重点是「搬完图还能不能打开」
# 用法: ./体检.sh <导出目录>
set -uo pipefail
D="${1:?用法: ./体检.sh <导出目录>}"
BAD=0
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT

echo "===== 数据体检: $D"
echo

if [ -f "$D/Library/WebKit/WebsiteData/Default/salt" ]; then
  echo "✅ salt 在（地址哈希对得上，WebKit 找得到这些数据）"
else
  echo "❌ 缺 salt —— 灌过去 WebKit 会当成空的"; BAD=1
fi

echo
echo "----- 角色自拍（壳的原生存储，不在网页数据库里）"
SF="$D/Library/Application Support/LisaPhoneMedia/selfies"
if [ -d "$SF" ]; then
  n=$(find "$SF" -type f -name '*.bin' 2>/dev/null | wc -l | tr -d ' ')
  m=$(find "$SF" -type f -name '*.mime' 2>/dev/null | wc -l | tr -d ' ')
  if [ "$n" -gt 0 ]; then
    echo "✅ $n 张   ($(du -sh "$SF" | cut -f1))"
    [ "$n" = "$m" ] || echo "   ⚠️ $n 个图 / $m 个类型标记，数量对不上"
  else echo "⚠️ 文件夹在但是空的"; fi
else
  echo "❌ 没备份到 LisaPhoneMedia/selfies —— 搬过去自拍会全没"; BAD=1
fi

echo
echo "----- 本地存储（设置、角色、聊天）"
found=0
while IFS= read -r f; do
  found=1
  n=$(sqlite3 "$f" "select count(*) from ItemTable;" 2>&1)
  if [[ "$n" =~ ^[0-9]+$ ]]; then
    echo "✅ $n 条   ($(du -h "$f" | cut -f1))"
  else
    echo "❌ 读不出来: $n"; BAD=1
  fi
done < <(find "$D" -name "localstorage.sqlite3" 2>/dev/null)
[ "$found" = 1 ] || { echo "❌ 一个 localstorage.sqlite3 都没有"; BAD=1; }

echo
echo "----- 图库 (IndexedDB)"
# 注意: WebKit 的 IndexedDB 用了自定义排序规则 IDBKEY,系统 sqlite3 不认,
# 所以 integrity_check / 查 Records 都会报错。这不是坏,是正常的。
# 真正该验的是: 索引里写的每个 blob 文件,盘上在不在。
TB=0; TM=0; TO=0
while IFS= read -r f; do
  dir=$(dirname "$f"); tag=$(basename "$dir" | cut -c1-10)

  if ! sqlite3 "$f" "pragma page_count;" >/dev/null 2>&1; then
    echo "❌ $tag… 文件打不开,八成是坏的"; BAD=1; continue
  fi

  rows=$(sqlite3 "$f" "select count(*) from BlobFiles;" 2>/dev/null || echo "")
  [[ "$rows" =~ ^[0-9]+$ ]] || { echo "❌ $tag… BlobFiles 读不出来"; BAD=1; continue; }
  [ "$rows" -gt 0 ] || continue

  abs=$(sqlite3 "$f" "select count(*) from BlobFiles where fileName like '%/%';" 2>/dev/null || echo 0)
  [ "$abs" = "0" ] || { echo "❌ $tag… 有 $abs 条绝对路径引用,换容器会坏"; BAD=1; }

  sqlite3 "$f" "select fileName from BlobFiles;" 2>/dev/null | sort -u > "$TMP/db"
  find "$dir" -maxdepth 1 -name '*.blob' 2>/dev/null | sed 's#.*/##' | sort -u > "$TMP/disk"
  miss=$(comm -23 "$TMP/db" "$TMP/disk" | wc -l | tr -d ' ')
  orph=$(comm -13 "$TMP/db" "$TMP/disk" | wc -l | tr -d ' ')
  TB=$((TB+rows)); TM=$((TM+miss)); TO=$((TO+orph))

  if [ "$miss" = "0" ]; then
    echo "✅ $tag…  $rows 张图，一张不缺   ($(du -sh "$dir" | cut -f1))"
  else
    echo "❌ $tag…  索引 $rows 张，盘上少 $miss 个 → 这些会变成坏图"; BAD=1
  fi
  [ "$orph" = "0" ] || echo "   ⚠️ 另有 $orph 个没人认领的文件（不影响显示，白占地方）"
done < <(find "$D" -name "IndexedDB.sqlite3" 2>/dev/null)

echo
echo "====="
echo "图片合计 $TB 张，缺 $TM 个，孤儿 $TO 个"
if [ "$BAD" = "0" ]; then
  echo "✅ 这份数据完整，灌过去图能正常打开。"
else
  echo "❌ 有问题，别拿这份搬家。"
fi
exit $BAD

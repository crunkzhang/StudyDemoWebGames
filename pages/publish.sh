#!/usr/bin/env bash
# DSL 页面发布脚本:改完 pages/{id}/{id}.json 后,一条命令上线。
#   用法:  ./publish.sh <pageId> <version>
#   例:    ./publish.sh me 1.2
#
# 自动:算 sha256 → 上传 {id}-v{version}.json → 更新 manifest 该页条目
#       → bump manifestVersion → 上传 manifest → 两者都设 no-cache → 校验
set -euo pipefail

OSSUTIL=/opt/homebrew/bin/ossutil
BUCKET=oss://cz-rn-bundle/pages
BASE_URL=https://cz-rn-bundle.oss-cn-hangzhou.aliyuncs.com/pages
HERE="$(cd "$(dirname "$0")" && pwd)"

PAGE_ID="${1:-}"
VERSION="${2:-}"
if [[ -z "$PAGE_ID" || -z "$VERSION" ]]; then
  echo "用法: ./publish.sh <pageId> <version>   例: ./publish.sh me 1.2"; exit 1
fi

SRC="$HERE/$PAGE_ID/$PAGE_ID.json"
[[ -f "$SRC" ]] || { echo "❌ 找不到工作副本: $SRC"; exit 1; }

# 1. JSON 合法性 + 写入 version
python3 - "$SRC" "$VERSION" <<'PY'
import json, sys
src, ver = sys.argv[1], sys.argv[2]
with open(src) as f: page = json.load(f)   # 顺带校验 JSON 合法
page['version'] = ver
with open(src, 'w') as f: json.dump(page, f, ensure_ascii=False, indent=2)
print(f"  JSON 合法,version={ver},{len(page['sections'])} 个 section")
PY

# 2. 算 sha256 + 上传版本化文件
SHA=$(shasum -a 256 "$SRC" | awk '{print $1}')
VERFILE="$PAGE_ID-v$VERSION.json"
echo "  sha256=$SHA"
$OSSUTIL cp "$SRC" "$BUCKET/$PAGE_ID/$VERFILE" -f >/dev/null
echo "  ⬆️  $VERFILE 已上传"

# 3. 拉取/更新 manifest(本地 pages/manifest.json 为准),更新该页条目 + bump
MANIFEST="$HERE/manifest.json"
python3 - "$MANIFEST" "$PAGE_ID" "$VERSION" "$SHA" "$BASE_URL/$PAGE_ID/$VERFILE" <<'PY'
import json, sys, os
mpath, pid, ver, sha, url = sys.argv[1:6]
m = json.load(open(mpath)) if os.path.exists(mpath) else {"manifestVersion":0,"pages":[]}
m['manifestVersion'] = m.get('manifestVersion',0) + 1
found = False
for p in m['pages']:
    if p['id'] == pid:
        p.update(version=ver, url=url, sha256=sha); found = True
if not found:
    m['pages'].append({"id":pid,"version":ver,"url":url,"sha256":sha,"minClient":1,
                       "grayscale":{"percentage":100,"whitelist":[]}})
json.dump(m, open(mpath,'w'), ensure_ascii=False, indent=2)
print(f"  manifest → v{m['manifestVersion']}")
PY

# 4. 上传 manifest + no-cache
$OSSUTIL cp "$MANIFEST" "$BUCKET/manifest.json" -f >/dev/null
$OSSUTIL set-meta "$BUCKET/manifest.json" --cache-control no-cache --metadata-directive update -f >/dev/null
$OSSUTIL set-meta "$BUCKET/$PAGE_ID/$VERFILE" --cache-control no-cache --metadata-directive update -f >/dev/null

# 5. 校验
echo "  ✅ 发布完成。线上:"
curl -s "$BASE_URL/manifest.json?t=$(date +%s)" | python3 -c "import sys,json;m=json.load(sys.stdin);p=[x for x in m['pages'] if x['id']=='$PAGE_ID'][0];print(f\"     manifest v{m['manifestVersion']}  {p['id']}→{p['version']}\")"
echo "  👉 杀 app 重启即可看到新页面(无需 ⌘B)"

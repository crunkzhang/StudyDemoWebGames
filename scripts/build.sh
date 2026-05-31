#!/bin/bash
# 用法: ./scripts/build.sh <gameId> <version>
# 例:   ./scripts/build.sh 2048 1.0
# 产出:  dist/<gameId>-v<version>.zip + 打印 SHA256 + manifest 片段

set -euo pipefail

if [ "$#" -ne 2 ]; then
    echo "用法: $0 <gameId> <version>"
    exit 1
fi

GAME_ID=$1
VERSION=$2
ROOT=$(cd "$(dirname "$0")/.." && pwd)
DIST_DIR=${ROOT}/dist
ZIP_NAME=${GAME_ID}-v${VERSION}.zip
DIST_PATH=${DIST_DIR}/${ZIP_NAME}

mkdir -p ${DIST_DIR}

if [ ! -d "${ROOT}/${GAME_ID}" ]; then
    echo "❌ 找不到 ${ROOT}/${GAME_ID}"
    exit 1
fi

# 先清旧 zip
rm -f ${DIST_PATH}

cd ${ROOT}/${GAME_ID}
zip -rq ${DIST_PATH} . -x "README.md" -x ".DS_Store" -x "icon.png"
# 注:icon.png 不打进 game zip(它单独传 OSS,manifest 引用),
# 想内嵌就把 -x "icon.png" 去掉

cd ${ROOT}

SHA256=$(shasum -a 256 ${DIST_PATH} | awk '{print $1}')
SIZE=$(wc -c < ${DIST_PATH} | tr -d ' ')

echo ""
echo "✅ Built ${DIST_PATH}"
echo "   SHA256: ${SHA256}"
echo "   Size:   ${SIZE} bytes"
echo ""
echo "OSS 上传路径:"
echo "  oss://cz-rn-bundle/games/${GAME_ID}/${ZIP_NAME}"
echo "  oss://cz-rn-bundle/games/${GAME_ID}/icon.png  (如果 icon 还没传)"
echo ""
echo "Manifest 条目片段(贴到 games/manifest.json 的 games 数组):"
cat <<EOF
    {
      "id": "${GAME_ID}",
      "title": "${GAME_ID}",
      "icon": "https://cz-rn-bundle.oss-cn-hangzhou.aliyuncs.com/games/${GAME_ID}/icon.png",
      "version": "${VERSION}",
      "url": "https://cz-rn-bundle.oss-cn-hangzhou.aliyuncs.com/games/${GAME_ID}/${ZIP_NAME}",
      "sha256": "${SHA256}",
      "size": ${SIZE},
      "grayscale": { "percentage": 100, "whitelist": [] }
    }
EOF

# WeChatGames

WeChatSwift 项目的游戏前端源码工程。每个游戏一个目录,内含纯 HTML/CSS/JS 静态资源,客户端通过 OSS 远程下载 + 解压加载。

## 目录结构

- `2048/` `tetris/` `memory/` — 各游戏源码,单文件 `index.html` + 同目录 css/js + icon.png
- `scripts/build.sh` — 打包指定游戏为 zip + 计算 SHA256 + 输出 manifest 片段
- `scripts/upload.sh` — 上传 zip 到 OSS + 自动更新 manifest.json(需 ossutil + jq)
- `dist/` — `build.sh` 产出目录(gitignore)

## 工作流

1. 修改游戏源码(`2048/main.js` 之类)
2. `./scripts/build.sh 2048 1.1` → 产出 `dist/2048-v1.1.zip` + 打印 SHA256 / Size / manifest 条目
3. **方式一**:手动用 OSS 控制台上传 zip + 改 manifest.json
   **方式二**:`./scripts/upload.sh 2048 1.1`(自动上传 + 更 manifest,需配好 ossutil + jq)
4. 客户端下次拉 manifest 自动发现新版,进游戏自动下载

## OSS 位置

`https://cz-rn-bundle.oss-cn-hangzhou.aliyuncs.com/games/`

目录结构:
```
games/
├── manifest.json
├── 2048/
│   ├── 2048-v1.0.zip
│   └── icon.png
├── tetris/...
└── memory/...
```

## 依赖

- macOS / Linux shell
- `zip`(系统自带)
- `shasum`(系统自带)
- `ossutil`(可选,upload.sh 用)
- `jq`(可选,upload.sh 用)

# WeChatGames 🎮

> 高仿微信「**游戏中心**」的 11 款小游戏源码 —— 纯 **HTML / CSS / JS** 手写,零框架、零构建。每款游戏打包成 zip 走**阿里云 OSS 热更新**下发,客户端「发现 → 游戏」里即点即玩、**无需发版即可上线 / 更新**。

<p align="center">
  <img src="screenshots/hall.png" width="280" alt="游戏中心">
</p>

> 本仓库 = 这些游戏的**源码 + 打包发布工具链**。宿主 App(WeChatSwift,原生 Swift)负责拉清单、下载、用 `WKWebView` 加载 —— 那部分不在本仓库。

---

## 游戏一览(11 款)

| 游戏 | 类型 | 亮点 |
|---|---|---|
| 🐢 **海龟汤** | AI 文字推理 | 接 3 个大模型当「主持人」实时出题 + 判定([详见下文](#-招牌海龟汤ai-情景推理)) |
| ♟️ **中国象棋** | 棋类 | **Alpha-Beta / negamax 搜索 AI**,三档难度,合法走子 + 将死判定 |
| ⚫ 五子棋 | 棋类 | 评估函数人机对弈(你 VS AI) |
| 🖼️ 看图猜成语 | 文字解谜 | emoji / 图形拼字猜成语,34 关内置题库 |
| 🀄 成语猜猜 | 文字解谜 | 成语版 Wordle,逐字颜色反馈 |
| 🔢 2048 | 休闲 | 经典滑动合并 |
| 🧱 俄罗斯方块 | 街机 | 下落消行,分数 / 行数 / 等级 |
| 🫧 泡泡龙 | 街机 | 拖动瞄准、三连同色消除 |
| 🏃 无尽跑酷 | 街机 | 二段跳躲障碍、收金币,程序化生成 |
| 🃏 记忆翻牌 | 休闲 | 翻牌配对,计步 + 计时 |
| 💣 扫雷 | 休闲 | 经典扫雷,长按插旗 |

### 截图

| | | |
|:-:|:-:|:-:|
| <img src="screenshots/haiguitang.png" width="220"><br>🐢 海龟汤 | <img src="screenshots/xiangqi.png" width="220"><br>♟️ 中国象棋 | <img src="screenshots/gomoku.png" width="220"><br>⚫ 五子棋 |
| <img src="screenshots/kantu.png" width="220"><br>🖼️ 看图猜成语 | <img src="screenshots/tetris.png" width="220"><br>🧱 俄罗斯方块 | <img src="screenshots/bubble.png" width="220"><br>🫧 泡泡龙 |
| <img src="screenshots/runner.png" width="220"><br>🏃 无尽跑酷 | <img src="screenshots/memory.png" width="220"><br>🃏 记忆翻牌 | <img src="screenshots/minesweeper.png" width="220"><br>💣 扫雷 |

---

## 🐢 招牌:海龟汤(AI 情景推理)

<img src="screenshots/haiguitang.png" width="240" align="right" alt="海龟汤">

**海龟汤**是一类情景猜谜:给出一段离奇的「**汤面**」(场景),玩家只能问**是非题**,主持人据隐藏的「**汤底**」(真相)回答是 / 否,层层逼近还原真相。本作把**主持人交给大模型**扮演 —— 出题、判定、提示全程 AI 实时生成,是整个游戏中心的技术招牌。

**玩法**
- 选难度(简单 / 普通 / 困难)+ 风格(悬疑命案 / 恐怖灵异 / 情感温情 / 纯逻辑 / 都市日常 / 历史古风 / 随机)
- 提问 → AI 判定:**是 / 不是 / 无关 / 是也不是 / 接近真相了**
- 可猜汤底、求提示、放弃揭晓;通关后才揭晓完整汤底

**三模型可切换**:游戏内一键切换 **DeepSeek / 通义千问 / 智谱 GLM** 当主持人,直观对比各家模型的推理与判定风格。

**本仓库负责的部分(H5 侧)**
- 游戏逻辑、UI、对话流(打字机式增量上屏)
- `bridge.js` —— 自封装 `WCGameBridge`,把原生 AI 能力以 Promise 协议暴露给 web:

  | 方法 | 入参 → 返回 |
  |---|---|
  | `ai.startPuzzle` | `{difficulty}` → `{puzzleId, title, surface}` ·**不含汤底** |
  | `ai.ask` | `{puzzleId, question}` → `{verdict, comment, solved}` |
  | `ai.guess` | `{puzzleId, guess}` → `{solved, comment, solution?}` ·通关才回 |
  | `ai.hint` / `ai.giveUp` | → `{hint}` / `{solution}` |
  | `sys.getProviders` / `sys.setProvider` | → 模型列表 / 切换 |

> **汤底不下发到前端**:出题只回汤面,判定与揭晓都由宿主 App 侧的 AI 裁决 —— 前端拿不到答案,无法靠查看源码 / 抓包作弊。模型接入与判定在宿主 `AIKit` 实现,不在本仓库。

---

## 热更新发布

```bash
# 1. 改游戏源码(如 2048/main.js)
# 2. 打包:产出 dist/<id>-vX.Y.zip,打印 SHA256 / Size / manifest 片段
./scripts/build.sh 2048 1.1
# 3. 上传 zip 到 OSS games/<id>/,更新 manifest.json(版本 + sha256 + size)
# 4. 客户端下次拉 manifest 自动发现新版,进入时按 sha256 校验下载、落盘缓存
```

**OSS 布局**
```
games/
├── manifest.json          # 清单:id / 版本 / sha256 / size / capabilities
├── xiangqi/  xiangqi-v1.0.zip  icon.png
├── haiguitang/ ...
└── ...
```

版本未变命中本地缓存秒开;版本更新自动下载;`sha256` 不匹配则丢弃重下,不污染缓存。

---

## 目录结构

```
WeChatGames/
├── <game>/            # 每游戏一目录:index.html + css/js + icon.png
│   └── haiguitang/    #   额外含 bridge.js(WCGameBridge H5 侧)
├── pages/             # 客户端 DSL 动态页 schema(JSON)+ 发布脚本
├── scripts/build.sh   # 打包:zip + sha256 + manifest 片段
├── screenshots/       # README 截图
├── dist/              # 打包产物(gitignore)
└── .ossutilconfig     # OSS 密钥(gitignore,绝不提交)
```

## 依赖

- macOS / Linux shell、`zip`、`shasum`(系统自带)
- `ossutil`(上传 OSS,可选)

---

*WeChatSwift 高仿微信项目的子工程,聚焦「H5 游戏的 OSS 热更新下发」这条线。*

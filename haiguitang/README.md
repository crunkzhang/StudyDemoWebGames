# 海龟汤(haiguitang)

情景推理 AI 小游戏。汤面/裁判由原生 Claude 生成,经 WCGameBridge 调用原生 AIKit。

## 依赖
需宿主 App 支持 JS Bridge(GameModule L2),manifest 中本游戏 `capabilities:["bridge"]`。
纯 web 游戏(2048 等)不受影响。

## Bridge 协议
- `ai.startPuzzle({difficulty})` -> `{puzzleId,title,surface}`(不下发汤底)
- `ai.ask({puzzleId,question})` -> `{verdict,comment,solved}`
- `ai.guess({puzzleId,guess})` -> `{solved,comment,solution?}`(通关才回 solution)
- `ai.hint({puzzleId})` -> `{hint}`
- `ai.giveUp({puzzleId})` -> `{solution}`

verdict: yes/no/irrelevant/partial/close → 是/不是/无关/是也不是/接近真相了

## 打包
`cd WeChatGames && ./scripts/build.sh haiguitang 1.0`

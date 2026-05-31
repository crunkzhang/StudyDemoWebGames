(function () {
  'use strict';
  // ════════════════════════════════════════════════════════════════
  //  中国象棋  —  9×10 棋盘,红方(下,玩家) vs 黑方(上,AI)
  //  棋子: K将/帅 A士/仕 B象/相 N马 R车 C炮 P卒/兵
  //  side: 'r' 红 / 'b' 黑     board[row][col], row0=黑底线, row9=红底线
  // ════════════════════════════════════════════════════════════════
  const COLS = 9, ROWS = 10;
  const HUMAN = 'r', AI = 'b';

  const GLYPH = {
    r: { K: '帅', A: '仕', B: '相', N: '马', R: '车', C: '炮', P: '兵' },
    b: { K: '将', A: '士', B: '象', N: '马', R: '车', C: '炮', P: '卒' },
  };
  // 子力基础价值
  const VAL = { K: 6000, R: 600, C: 300, N: 270, B: 120, A: 120, P: 30 };

  // 位置价值表(红方视角,row0..9)。黑方上下镜像。
  // 兵:鼓励过河 + 直插九宫
  const PST_P = [
    [  0,  0,  0,  0,  0,  0,  0,  0,  0],
    [  0,  0,  0,  0,  0,  0,  0,  0,  0],
    [  0,  0,  0,  0,  0,  0,  0,  0,  0],
    [  0,  0,  0,  0,  0,  0,  0,  0,  0],
    [  0,  0,  0,  0,  0,  0,  0,  0,  0],
    [ 10, 18, 22, 35, 40, 35, 22, 18, 10],  // 刚过河
    [ 20, 30, 45, 55, 65, 55, 45, 30, 20],
    [ 20, 30, 50, 65, 70, 65, 50, 30, 20],
    [ 14, 18, 28, 38, 40, 38, 28, 18, 14],  // 已在敌阵
    [  7,  0, 13,  0, 16,  0, 13,  0,  7],
  ];
  // 马:中心、过河更值钱
  const PST_N = [
    [  4,  8, 16, 12,  4, 12, 16,  8,  4],
    [  4, 10, 28, 16,  8, 16, 28, 10,  4],
    [ 12, 14, 16, 20, 18, 20, 16, 14, 12],
    [  8, 24, 18, 24, 20, 24, 18, 24,  8],
    [  6, 16, 14, 18, 20, 18, 14, 16,  6],
    [  6, 16, 14, 18, 16, 18, 14, 16,  6],
    [  8, 12, 18, 16, 14, 16, 18, 12,  8],
    [  4,  6, 16, 14, 12, 14, 16,  6,  4],
    [  2,  2,  8,  8,  4,  8,  8,  2,  2],
    [  0,  2,  4,  4,  0,  4,  4,  2,  0],
  ];
  // 车:占据要道(中线、过河线)
  const PST_R = [
    [ 14, 14, 12, 18, 16, 18, 12, 14, 14],
    [ 16, 20, 18, 24, 26, 24, 18, 20, 16],
    [ 12, 16, 14, 20, 20, 20, 14, 16, 12],
    [ 12, 18, 16, 22, 22, 22, 16, 18, 12],
    [ 12, 18, 16, 22, 22, 22, 16, 18, 12],
    [ 12, 18, 16, 22, 22, 22, 16, 18, 12],
    [ 12, 16, 14, 20, 20, 20, 14, 16, 12],
    [ 12, 14, 12, 18, 18, 18, 12, 14, 12],
    [  8, 10,  8, 16, 14, 16,  8, 10,  8],
    [  8, 10,  8, 16, 16, 16,  8, 10,  8],
  ];
  // 炮:中炮、巡河
  const PST_C = [
    [  6,  4,  0, -2, -4, -2,  0,  4,  6],
    [  2,  2,  0, -2, -4, -2,  0,  2,  2],
    [  2,  2,  0, -4, -6, -4,  0,  2,  2],
    [  0,  4,  6,  6,  8,  6,  6,  4,  0],
    [  0,  0,  4,  6, 10,  6,  4,  0,  0],
    [ -2,  0,  4,  6, 10,  6,  4,  0, -2],
    [  0,  0,  2,  4,  6,  4,  2,  0,  0],
    [  0,  0,  2,  4,  6,  4,  2,  0,  0],
    [  2,  2,  2,  4,  4,  4,  2,  2,  2],
    [  4,  4,  2,  6,  6,  6,  2,  4,  4],
  ];
  const PST = { P: PST_P, N: PST_N, R: PST_R, C: PST_C };

  // ── 初始布局 ──────────────────────────────────────────────────
  function initialBoard() {
    const b = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    const back = ['R', 'N', 'B', 'A', 'K', 'A', 'B', 'N', 'R'];
    for (let c = 0; c < COLS; c++) {
      b[0][c] = { t: back[c], s: 'b' };
      b[9][c] = { t: back[c], s: 'r' };
    }
    b[2][1] = { t: 'C', s: 'b' }; b[2][7] = { t: 'C', s: 'b' };
    b[7][1] = { t: 'C', s: 'r' }; b[7][7] = { t: 'C', s: 'r' };
    for (let c = 0; c <= 8; c += 2) {
      b[3][c] = { t: 'P', s: 'b' };
      b[6][c] = { t: 'P', s: 'r' };
    }
    return b;
  }

  function cloneBoard(b) {
    return b.map(row => row.map(p => (p ? { t: p.t, s: p.s } : null)));
  }
  const inBoard = (r, c) => r >= 0 && r < ROWS && c >= 0 && c < COLS;
  const inPalace = (r, c, s) =>
    c >= 3 && c <= 5 && (s === 'r' ? r >= 7 && r <= 9 : r >= 0 && r <= 2);
  const enemy = s => (s === 'r' ? 'b' : 'r');

  // ── 伪合法走子(不含"是否送将"过滤)────────────────────────────
  function pseudoMoves(board, r, c) {
    const p = board[r][c];
    if (!p) return [];
    const s = p.s, out = [];
    const add = (tr, tc) => {
      if (!inBoard(tr, tc)) return;
      const t = board[tr][tc];
      if (!t || t.s !== s) out.push([tr, tc]);
    };

    switch (p.t) {
      case 'K': {
        [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dr,dc]) => {
          const tr = r+dr, tc = c+dc;
          if (inPalace(tr, tc, s)) add(tr, tc);
        });
        break;
      }
      case 'A': {
        [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(([dr,dc]) => {
          const tr = r+dr, tc = c+dc;
          if (inPalace(tr, tc, s)) add(tr, tc);
        });
        break;
      }
      case 'B': {
        [[2,2],[2,-2],[-2,2],[-2,-2]].forEach(([dr,dc]) => {
          const tr = r+dr, tc = c+dc;
          if (!inBoard(tr, tc)) return;
          // 不可过河
          if (s === 'r' && tr < 5) return;
          if (s === 'b' && tr > 4) return;
          // 象眼
          if (board[r+dr/2][c+dc/2]) return;
          add(tr, tc);
        });
        break;
      }
      case 'N': {
        const cand = [
          [2,1,1,0],[2,-1,1,0],[-2,1,-1,0],[-2,-1,-1,0],
          [1,2,0,1],[-1,2,0,1],[1,-2,0,-1],[-1,-2,0,-1],
        ];
        cand.forEach(([dr,dc,lr,lc]) => {
          const tr = r+dr, tc = c+dc;
          if (!inBoard(tr, tc)) return;
          if (board[r+lr][c+lc]) return; // 蹩马腿
          add(tr, tc);
        });
        break;
      }
      case 'R': {
        [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dr,dc]) => {
          let tr = r+dr, tc = c+dc;
          while (inBoard(tr, tc)) {
            const t = board[tr][tc];
            if (!t) { out.push([tr, tc]); }
            else { if (t.s !== s) out.push([tr, tc]); break; }
            tr += dr; tc += dc;
          }
        });
        break;
      }
      case 'C': {
        [[1,0],[-1,0],[0,1],[0,-1]].forEach(([dr,dc]) => {
          let tr = r+dr, tc = c+dc, jumped = false;
          while (inBoard(tr, tc)) {
            const t = board[tr][tc];
            if (!jumped) {
              if (!t) out.push([tr, tc]);
              else jumped = true;            // 翻山架
            } else {
              if (t) { if (t.s !== s) out.push([tr, tc]); break; } // 吃翻山子
            }
            tr += dr; tc += dc;
          }
        });
        break;
      }
      case 'P': {
        const fwd = s === 'r' ? -1 : 1;
        add(r + fwd, c);
        const crossed = s === 'r' ? r <= 4 : r >= 5;
        if (crossed) { add(r, c-1); add(r, c+1); }
        break;
      }
    }
    return out;
  }

  // 找将
  function findKing(board, s) {
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const p = board[r][c];
        if (p && p.t === 'K' && p.s === s) return [r, c];
      }
    return null;
  }

  // 将帅照面
  function kingsFacing(board) {
    const rk = findKing(board, 'r'), bk = findKing(board, 'b');
    if (!rk || !bk || rk[1] !== bk[1]) return false;
    const col = rk[1];
    const lo = Math.min(rk[0], bk[0]), hi = Math.max(rk[0], bk[0]);
    for (let r = lo + 1; r < hi; r++) if (board[r][col]) return false;
    return true;
  }

  // 方 s 的将是否被攻击(送将判定核心)
  function isInCheck(board, s) {
    const kp = findKing(board, s);
    if (!kp) return true;
    if (kingsFacing(board)) return true;
    const e = enemy(s);
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const p = board[r][c];
        if (!p || p.s !== e) continue;
        if (p.t === 'K') continue; // 将的威胁已由 kingsFacing 覆盖
        const mv = pseudoMoves(board, r, c);
        for (const [tr, tc] of mv) if (tr === kp[0] && tc === kp[1]) return true;
      }
    return false;
  }

  // 全部合法走子(过滤送将)
  function legalMoves(board, s) {
    const res = [];
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const p = board[r][c];
        if (!p || p.s !== s) continue;
        for (const [tr, tc] of pseudoMoves(board, r, c)) {
          const nb = cloneBoard(board);
          nb[tr][tc] = nb[r][c];
          nb[r][c] = null;
          if (!isInCheck(nb, s)) res.push([r, c, tr, tc]);
        }
      }
    return res;
  }

  // ── 估值(红正黑负)─────────────────────────────────────────────
  function evaluate(board) {
    let score = 0;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const p = board[r][c];
        if (!p) continue;
        let v = VAL[p.t];
        const tbl = PST[p.t];
        if (tbl) v += (p.s === 'r' ? tbl[r][c] : tbl[ROWS - 1 - r][c]);
        score += (p.s === 'r' ? v : -v);
      }
    return score;
  }

  // ── Alpha-Beta(negamax),AI 执黑求最小红分 ────────────────────
  let nodeCount = 0;
  function search(board, depth, alpha, beta, side) {
    nodeCount++;
    if (depth === 0) {
      // 站在 side 视角:red→+evaluate, black→-evaluate
      return side === 'r' ? evaluate(board) : -evaluate(board);
    }
    let moves = legalMoves(board, side);
    if (moves.length === 0) return -99999 + (10 - depth); // 被将死/困毙
    // 吃子优先排序(提升剪枝)
    moves.sort((a, b) => captureVal(board, b) - captureVal(board, a));
    let best = -Infinity;
    for (const [r, c, tr, tc] of moves) {
      const cap = board[tr][tc];
      board[tr][tc] = board[r][c];
      board[r][c] = null;
      const val = -search(board, depth - 1, -beta, -alpha, enemy(side));
      board[r][c] = board[tr][tc];
      board[tr][tc] = cap;
      if (val > best) best = val;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break; // 剪枝
    }
    return best;
  }
  function captureVal(board, m) {
    const t = board[m[2]][m[3]];
    return t ? VAL[t.t] : 0;
  }

  function aiBestMove(board, depth) {
    nodeCount = 0;
    let moves = legalMoves(board, AI);
    if (moves.length === 0) return null;
    moves.sort((a, b) => captureVal(board, b) - captureVal(board, a));
    let best = -Infinity, bestMoves = [];
    let alpha = -Infinity;
    for (const m of moves) {
      const [r, c, tr, tc] = m;
      const cap = board[tr][tc];
      board[tr][tc] = board[r][c];
      board[r][c] = null;
      const val = -search(board, depth - 1, -Infinity, -alpha, HUMAN);
      board[r][c] = board[tr][tc];
      board[tr][tc] = cap;
      if (val > best) { best = val; bestMoves = [m]; }
      else if (val === best) bestMoves.push(m);
      if (best > alpha) alpha = best;
    }
    // 同分随机,避免每局一样
    return bestMoves[Math.floor(Math.random() * bestMoves.length)];
  }

  // ════════════════════════════════════════════════════════════════
  //  渲染 + 交互
  // ════════════════════════════════════════════════════════════════
  const canvas = document.getElementById('board');
  const ctx = canvas.getContext('2d');
  const statusEl = document.getElementById('status');
  const turnText = document.getElementById('turn-text');
  const turnDot = document.querySelector('.turn-badge .dot');
  const overlay = document.getElementById('overlay');

  let board, turn, selected, legalForSel, lastMove, history, aiDepth, busy, gameOver;
  let M = 22, G = 34; // margin, gap

  function fit() {
    const reservedH = 210;
    const maxW = Math.min(window.innerWidth - 24 - 16, 440);
    const maxH = window.innerHeight - reservedH;
    // 棋盘宽:8 间隔 + 2 边距;高:9 间隔 + 2 边距
    const gByW = maxW / (COLS - 1 + 1.3);
    const gByH = maxH / (ROWS - 1 + 1.3);
    G = Math.floor(Math.min(gByW, gByH));
    G = Math.max(26, G);
    M = Math.round(G * 0.65);
    canvas.width = M * 2 + (COLS - 1) * G;
    canvas.height = M * 2 + (ROWS - 1) * G;
  }

  const X = c => M + c * G;
  const Y = r => M + r * G;

  function reset() {
    board = initialBoard();
    turn = 'r';
    selected = null;
    legalForSel = [];
    lastMove = null;
    history = [];
    busy = false;
    gameOver = false;
    aiDepth = parseInt(document.getElementById('level-select').value, 10);
    overlay.classList.add('hidden');
    statusEl.textContent = '点击棋子选中,再点目标位置落子';
    updateTurn();
    fit();
    draw();
  }

  function updateTurn() {
    turnDot.className = 'dot ' + (turn === 'r' ? 'red' : 'black');
    turnText.textContent = turn === 'r' ? '红方(你)' : '黑方(AI)';
  }

  function draw() {
    // 木底
    ctx.fillStyle = '#E8C48A';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = '#5C4A33';
    ctx.lineWidth = 1.4;

    // 横线
    for (let r = 0; r < ROWS; r++) {
      line(X(0), Y(r), X(COLS - 1), Y(r));
    }
    // 竖线(中间楚河断开,只画边)
    for (let c = 0; c < COLS; c++) {
      if (c === 0 || c === COLS - 1) {
        line(X(c), Y(0), X(c), Y(ROWS - 1));
      } else {
        line(X(c), Y(0), X(c), Y(4));
        line(X(c), Y(5), X(c), Y(ROWS - 1));
      }
    }
    // 九宫斜线
    cross(3, 0, 5, 2);
    cross(3, 7, 5, 9);

    // 楚河汉界
    ctx.fillStyle = '#7A5C39';
    ctx.font = `${Math.floor(G * 0.5)}px "PingFang SC", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const ry = (Y(4) + Y(5)) / 2;
    ctx.fillText('楚 河', X(1.5), ry);
    ctx.fillText('漢 界', X(6.5), ry);

    // 上次走子高亮
    if (lastMove) {
      marker(lastMove[0], lastMove[1], 'rgba(60,120,220,0.25)');
      marker(lastMove[2], lastMove[3], 'rgba(60,120,220,0.35)');
    }

    // 棋子
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++)
        if (board[r][c]) drawPiece(r, c, board[r][c]);

    // 选中 + 可走点
    if (selected) {
      ring(selected[0], selected[1], '#C0392B');
      legalForSel.forEach(([tr, tc]) => {
        if (board[tr][tc]) ring(tr, tc, '#2E7D32');
        else dot(tr, tc);
      });
    }
  }

  function line(x1, y1, x2, y2) {
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  function cross(c1, r1, c2, r2) {
    line(X(c1), Y(r1), X(c2), Y(r2));
    line(X(c2), Y(r1), X(c1), Y(r2));
  }
  function marker(r, c, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(X(c), Y(r), G * 0.46, 0, Math.PI * 2);
    ctx.fill();
  }
  function dot(r, c) {
    ctx.fillStyle = 'rgba(46,125,50,0.55)';
    ctx.beginPath();
    ctx.arc(X(c), Y(r), G * 0.14, 0, Math.PI * 2);
    ctx.fill();
  }
  function ring(r, c, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(X(c), Y(r), G * 0.44, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawPiece(r, c, p) {
    const x = X(c), y = Y(r), R = G * 0.42;
    // 棋子底盘
    ctx.beginPath();
    ctx.arc(x, y, R, 0, Math.PI * 2);
    ctx.fillStyle = '#F3E2C0';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = p.s === 'r' ? '#C0392B' : '#222';
    ctx.stroke();
    // 内圈
    ctx.beginPath();
    ctx.arc(x, y, R * 0.82, 0, Math.PI * 2);
    ctx.strokeStyle = p.s === 'r' ? '#C0392B' : '#222';
    ctx.lineWidth = 1;
    ctx.stroke();
    // 字
    ctx.fillStyle = p.s === 'r' ? '#C0392B' : '#1A1A1A';
    ctx.font = `bold ${Math.floor(R * 1.1)}px "PingFang SC", serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(GLYPH[p.s][p.t], x, y + 1);
  }

  // 点击 → 最近交点
  function hitPoint(px, py) {
    let best = null, bestD = G * 0.5;
    for (let r = 0; r < ROWS; r++)
      for (let c = 0; c < COLS; c++) {
        const d = Math.hypot(px - X(c), py - Y(r));
        if (d < bestD) { bestD = d; best = [r, c]; }
      }
    return best;
  }

  canvas.addEventListener('click', e => {
    if (busy || gameOver || turn !== HUMAN) return;
    const rect = canvas.getBoundingClientRect();
    const pt = hitPoint(e.clientX - rect.left, e.clientY - rect.top);
    if (!pt) return;
    const [r, c] = pt;
    const p = board[r][c];

    if (selected) {
      // 点了一个可走点 → 落子
      if (legalForSel.some(([tr, tc]) => tr === r && tc === c)) {
        doMove(selected[0], selected[1], r, c);
        return;
      }
      // 点了自己另一子 → 改选
      if (p && p.s === HUMAN) { selectPiece(r, c); return; }
      // 点空白 → 取消
      selected = null; legalForSel = []; draw(); return;
    } else {
      if (p && p.s === HUMAN) selectPiece(r, c);
    }
  });

  function selectPiece(r, c) {
    selected = [r, c];
    const all = pseudoMoves(board, r, c);
    // 过滤送将
    legalForSel = all.filter(([tr, tc]) => {
      const nb = cloneBoard(board);
      nb[tr][tc] = nb[r][c]; nb[r][c] = null;
      return !isInCheck(nb, HUMAN);
    });
    draw();
  }

  function doMove(r, c, tr, tc) {
    history.push(cloneBoard(board));
    board[tr][tc] = board[r][c];
    board[r][c] = null;
    lastMove = [r, c, tr, tc];
    selected = null; legalForSel = [];
    turn = enemy(turn);
    updateTurn();
    draw();

    if (checkEnd()) return;

    if (turn === AI) {
      busy = true;
      statusEl.textContent = '黑方思考中…';
      // 让渡一帧渲染再算,避免卡 UI
      setTimeout(() => {
        const mv = aiBestMove(board, aiDepth);
        if (!mv) { busy = false; checkEnd(); return; }
        history.push(cloneBoard(board));
        board[mv[2]][mv[3]] = board[mv[0]][mv[1]];
        board[mv[0]][mv[1]] = null;
        lastMove = [mv[0], mv[1], mv[2], mv[3]];
        turn = HUMAN;
        updateTurn();
        busy = false;
        draw();
        if (!checkEnd()) {
          statusEl.textContent = isInCheck(board, HUMAN) ? '将军!' : '轮到你走';
        }
      }, 120);
    }
  }

  function checkEnd() {
    const moverNext = turn; // 即将走的一方
    const moves = legalMoves(board, moverNext);
    if (moves.length === 0) {
      gameOver = true;
      const loser = moverNext;
      const winner = enemy(loser);
      showOverlay(winner);
      return true;
    }
    return false;
  }

  function showOverlay(winner) {
    const youWin = winner === HUMAN;
    document.getElementById('overlay-emoji').textContent = youWin ? '🎉' : '😔';
    document.getElementById('overlay-title').textContent = youWin ? '红方胜 · 你赢了' : '黑方胜 · AI 赢了';
    setTimeout(() => overlay.classList.remove('hidden'), 350);
  }

  // ── 悔棋(撤销一回合:玩家 + AI 各一步)──────────────────────────
  document.getElementById('btn-undo').onclick = () => {
    if (busy || gameOver) return;
    // 回到玩家上一次落子前:弹两步(AI + 玩家)
    if (history.length >= 2) {
      board = history[history.length - 2];
      history = history.slice(0, history.length - 2);
    } else if (history.length === 1) {
      board = history[0];
      history = [];
    } else return;
    turn = HUMAN;
    selected = null; legalForSel = []; lastMove = null;
    gameOver = false;
    updateTurn();
    statusEl.textContent = '已悔棋';
    draw();
  };

  document.getElementById('btn-restart').onclick = reset;
  document.getElementById('btn-replay').onclick = reset;
  document.getElementById('level-select').onchange = e => {
    aiDepth = parseInt(e.target.value, 10);
    statusEl.textContent = 'AI 难度已调整,下一步生效';
  };

  window.addEventListener('resize', () => { fit(); draw(); });

  reset();
})();

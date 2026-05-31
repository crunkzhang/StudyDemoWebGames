(function () {
  const N = 12;  // 12x12 board (smaller for mobile)
  const EMPTY = 0, BLACK = 1, WHITE = 2;
  const canvas = document.getElementById('board');
  const ctx = canvas.getContext('2d');
  const statusEl = document.getElementById('status');
  const resultEl = document.getElementById('result');
  let CELL = 24;
  let board, current, locked, gameOver;

  function fit() {
    const reserved = 168;
    const maxW = Math.min(window.innerWidth - 24, 380);
    const maxH = window.innerHeight - reserved;
    const size = Math.min(maxW, maxH);
    CELL = Math.floor(size / N);
    canvas.width = CELL * N;
    canvas.height = CELL * N;
  }
  fit();
  window.addEventListener('resize', () => { fit(); draw(); });

  function reset() {
    board = Array.from({length: N}, () => Array(N).fill(EMPTY));
    current = BLACK;
    locked = false; gameOver = false;
    statusEl.textContent = '你执黑先手';
    resultEl.classList.add('hidden');
    draw();
  }

  function inBounds(r, c) { return r >= 0 && r < N && c >= 0 && c < N; }

  function checkWin(r, c, color) {
    const dirs = [[1,0],[0,1],[1,1],[1,-1]];
    for (const [dr, dc] of dirs) {
      let count = 1;
      for (let i = 1; i < 5; i++) { const nr = r+dr*i, nc = c+dc*i; if (inBounds(nr,nc) && board[nr][nc] === color) count++; else break; }
      for (let i = 1; i < 5; i++) { const nr = r-dr*i, nc = c-dc*i; if (inBounds(nr,nc) && board[nr][nc] === color) count++; else break; }
      if (count >= 5) return true;
    }
    return false;
  }

  // 简单启发式 AI:对每个空位评估"防守 + 进攻"得分,取最高
  function evalLine(r, c, dr, dc, color) {
    // 该方向连续 color 数量 + 是否两端封堵
    let n = 0, open1 = 0, open2 = 0;
    for (let i = 1; i < 5; i++) { const nr=r+dr*i, nc=c+dc*i; if (!inBounds(nr,nc)) {open1=1;break;} if (board[nr][nc]===color) n++; else { if (board[nr][nc]!==EMPTY) open1=1; break; } }
    for (let i = 1; i < 5; i++) { const nr=r-dr*i, nc=c-dc*i; if (!inBounds(nr,nc)) {open2=1;break;} if (board[nr][nc]===color) n++; else { if (board[nr][nc]!==EMPTY) open2=1; break; } }
    const blocked = open1 + open2;
    // n=连续棋子数(不含中心), blocked=被封端数
    if (n >= 4) return 100000;            // 直接成五
    if (n === 3 && blocked === 0) return 5000;  // 活四
    if (n === 3 && blocked === 1) return 600;
    if (n === 2 && blocked === 0) return 400;   // 活三
    if (n === 2 && blocked === 1) return 80;
    if (n === 1 && blocked === 0) return 30;
    if (n === 1 && blocked === 1) return 10;
    return 1;
  }

  function scoreAt(r, c, color) {
    let s = 0;
    for (const [dr, dc] of [[1,0],[0,1],[1,1],[1,-1]]) s += evalLine(r, c, dr, dc, color);
    return s;
  }

  function aiMove() {
    let best = -1, br = -1, bc = -1;
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      if (board[r][c] !== EMPTY) continue;
      // 仅考虑邻近已有棋子的位置(性能优化)
      let hasNeighbor = false;
      for (let dr = -2; dr <= 2 && !hasNeighbor; dr++) for (let dc = -2; dc <= 2 && !hasNeighbor; dc++) {
        if (inBounds(r+dr, c+dc) && board[r+dr][c+dc] !== EMPTY) hasNeighbor = true;
      }
      if (!hasNeighbor) continue;
      // 攻防均衡:AI 自己的得分 + 玩家若下此处的得分 × 0.95
      const s = scoreAt(r, c, WHITE) + scoreAt(r, c, BLACK) * 0.95;
      if (s > best) { best = s; br = r; bc = c; }
    }
    if (br === -1) { // 开局
      br = Math.floor(N / 2); bc = Math.floor(N / 2);
      if (board[br][bc] !== EMPTY) { br--; bc++; }
    }
    place(br, bc, WHITE);
  }

  function place(r, c, color) {
    board[r][c] = color;
    if (checkWin(r, c, color)) {
      gameOver = true;
      document.getElementById('result-title').textContent = color === BLACK ? '🎉 你赢了!' : '😢 AI 赢了';
      setTimeout(() => resultEl.classList.remove('hidden'), 300);
    }
    draw();
  }

  canvas.addEventListener('click', e => {
    if (locked || gameOver) return;
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left, y = e.clientY - rect.top;
    const c = Math.floor(x / CELL), r = Math.floor(y / CELL);
    if (!inBounds(r, c) || board[r][c] !== EMPTY) return;
    place(r, c, BLACK);
    if (gameOver) return;
    locked = true;
    statusEl.textContent = 'AI 思考中…';
    setTimeout(() => {
      aiMove();
      locked = false;
      if (!gameOver) statusEl.textContent = '你的回合';
    }, 250);
  });

  function draw() {
    ctx.fillStyle = '#E6C28E';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#5D4037';
    ctx.lineWidth = 1;
    for (let i = 0; i < N; i++) {
      ctx.beginPath();
      ctx.moveTo(CELL/2 + i*CELL, CELL/2);
      ctx.lineTo(CELL/2 + i*CELL, canvas.height - CELL/2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(CELL/2, CELL/2 + i*CELL);
      ctx.lineTo(canvas.width - CELL/2, CELL/2 + i*CELL);
      ctx.stroke();
    }
    for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) {
      if (board[r][c] === EMPTY) continue;
      ctx.beginPath();
      ctx.arc(c * CELL + CELL/2, r * CELL + CELL/2, CELL * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = board[r][c] === BLACK ? '#1A1A1A' : '#FAFAFA';
      ctx.fill();
      ctx.strokeStyle = '#1A1A1A';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  document.getElementById('btn-restart').onclick = reset;
  document.getElementById('btn-replay').onclick = reset;
  reset();
})();

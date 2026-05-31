(function () {
  const COLS = 9, ROWS = 9, MINES = 10;
  const grid = document.getElementById('grid');
  const minesEl = document.getElementById('mines');
  const timeEl = document.getElementById('time');
  const resultEl = document.getElementById('result');
  const modeBtn = document.getElementById('btn-mode');
  let board, opened, flagged, flagsLeft, timeStart, timer, dead, won, firstClick, flagMode = false;

  // size grid to viewport
  const cellSize = Math.max(28, Math.min(Math.floor((Math.min(window.innerWidth, 380) - 24) / COLS) - 2, 40));
  grid.style.gridTemplateColumns = `repeat(${COLS}, ${cellSize}px)`;

  function reset() {
    board = Array.from({length: ROWS}, () => Array(COLS).fill(0));
    opened = Array.from({length: ROWS}, () => Array(COLS).fill(false));
    flagged = Array.from({length: ROWS}, () => Array(COLS).fill(false));
    flagsLeft = MINES;
    dead = false; won = false; firstClick = true;
    minesEl.textContent = MINES;
    timeEl.textContent = '000';
    clearInterval(timer);
    resultEl.classList.add('hidden');
    render();
  }

  function plantMines(safeR, safeC) {
    let placed = 0;
    while (placed < MINES) {
      const r = Math.floor(Math.random() * ROWS);
      const c = Math.floor(Math.random() * COLS);
      if (board[r][c] === -1) continue;
      if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
      board[r][c] = -1;
      placed++;
    }
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (board[r][c] === -1) continue;
      let n = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const nr = r + dr, nc = c + dc;
        if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && board[nr][nc] === -1) n++;
      }
      board[r][c] = n;
    }
  }

  function open(r, c) {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return;
    if (opened[r][c] || flagged[r][c]) return;
    opened[r][c] = true;
    if (board[r][c] === -1) { dead = true; return; }
    if (board[r][c] === 0) {
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (dr || dc) open(r + dr, c + dc);
      }
    }
  }

  function toggleFlag(r, c) {
    if (opened[r][c]) return;
    if (flagged[r][c]) { flagged[r][c] = false; flagsLeft++; }
    else if (flagsLeft > 0) { flagged[r][c] = true; flagsLeft--; }
    minesEl.textContent = flagsLeft;
  }

  function checkWin() {
    let safeLeft = 0;
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      if (board[r][c] !== -1 && !opened[r][c]) safeLeft++;
    }
    return safeLeft === 0;
  }

  function handleCell(r, c) {
    if (dead || won) return;
    if (firstClick) {
      firstClick = false;
      plantMines(r, c);
      timeStart = Date.now();
      timer = setInterval(() => {
        timeEl.textContent = String(Math.min(999, Math.floor((Date.now() - timeStart) / 1000))).padStart(3, '0');
      }, 200);
    }
    if (flagMode) toggleFlag(r, c);
    else open(r, c);
    if (dead) endGame(false);
    else if (checkWin()) { won = true; endGame(true); }
    render();
  }

  function endGame(win) {
    clearInterval(timer);
    if (!win) {
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        if (board[r][c] === -1) opened[r][c] = true;
      }
    }
    document.getElementById('result-title').textContent = win ? '🎉 通关!' : '💥 踩雷了';
    const secs = Math.floor((Date.now() - timeStart) / 1000);
    document.getElementById('result-msg').textContent = win ? `用时 ${secs} 秒` : '再接再厉';
    setTimeout(() => resultEl.classList.remove('hidden'), 300);
  }

  function render() {
    grid.innerHTML = '';
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
      const div = document.createElement('div');
      div.className = 'cell';
      div.style.fontSize = (cellSize * 0.5) + 'px';
      if (opened[r][c]) {
        div.classList.add('open');
        if (board[r][c] === -1) { div.classList.add('mine'); div.textContent = '💣'; }
        else if (board[r][c] > 0) { div.textContent = board[r][c]; div.dataset.n = board[r][c]; }
      } else if (flagged[r][c]) {
        div.classList.add('flagged');
        div.textContent = '🚩';
      }
      let pressTimer = null;
      div.addEventListener('touchstart', e => {
        pressTimer = setTimeout(() => { toggleFlag(r, c); pressTimer = null; render(); }, 350);
      });
      div.addEventListener('touchend', () => {
        if (pressTimer) { clearTimeout(pressTimer); handleCell(r, c); }
      });
      div.addEventListener('click', e => {
        if (!('ontouchstart' in window)) handleCell(r, c);
      });
      div.addEventListener('contextmenu', e => { e.preventDefault(); toggleFlag(r, c); render(); });
      grid.appendChild(div);
    }
  }

  modeBtn.onclick = () => {
    flagMode = !flagMode;
    modeBtn.classList.toggle('flag', flagMode);
    modeBtn.classList.toggle('dig', !flagMode);
    modeBtn.textContent = flagMode ? '🚩 插旗' : '⛏ 挖掘';
  };

  document.getElementById('btn-restart').onclick = reset;
  document.getElementById('btn-replay').onclick = reset;
  reset();
})();

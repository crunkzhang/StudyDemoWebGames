(function () {
  const SIZE = 4;
  const BEST_KEY = '2048.best';
  let grid, score, best;

  const boardEl = document.getElementById('board');
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');
  const overlayEl = document.getElementById('gameover');
  const finalScoreEl = document.getElementById('final-score');

  document.getElementById('restart').addEventListener('click', start);
  document.getElementById('overlay-restart').addEventListener('click', start);

  function start() {
    grid = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
    score = 0;
    best = parseInt(localStorage.getItem(BEST_KEY) || '0', 10);
    overlayEl.classList.add('hidden');
    addRandom(); addRandom();
    render();
  }

  function addRandom() {
    const empties = [];
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) if (grid[r][c] === 0) empties.push([r, c]);
    if (empties.length === 0) return false;
    const [r, c] = empties[Math.floor(Math.random() * empties.length)];
    grid[r][c] = Math.random() < 0.9 ? 2 : 4;
    return true;
  }

  function render() {
    boardEl.innerHTML = '';
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        const v = grid[r][c];
        if (v) { cell.dataset.v = v; cell.textContent = v; }
        boardEl.appendChild(cell);
      }
    }
    scoreEl.textContent = score;
    if (score > best) { best = score; localStorage.setItem(BEST_KEY, best); }
    bestEl.textContent = best;
  }

  function moveRow(row) {
    let arr = row.filter(v => v);
    let changed = false;
    for (let i = 0; i < arr.length - 1; i++) {
      if (arr[i] === arr[i + 1]) {
        arr[i] *= 2;
        score += arr[i];
        arr.splice(i + 1, 1);
        changed = true;
      }
    }
    while (arr.length < SIZE) arr.push(0);
    if (!changed) {
      for (let i = 0; i < SIZE; i++) if (row[i] !== arr[i]) { changed = true; break; }
    }
    return { row: arr, changed };
  }

  function move(direction) {
    let moved = false;
    const rotated = direction === 'left' || direction === 'right';
    const reversed = direction === 'right' || direction === 'down';

    if (direction === 'up' || direction === 'down') {
      // transpose, move row-wise, transpose back
      const t = transpose(grid);
      for (let r = 0; r < SIZE; r++) {
        let row = t[r].slice();
        if (reversed) row.reverse();
        const { row: newRow, changed } = moveRow(row);
        if (reversed) newRow.reverse();
        if (changed) moved = true;
        t[r] = newRow;
      }
      grid = transpose(t);
    } else {
      for (let r = 0; r < SIZE; r++) {
        let row = grid[r].slice();
        if (reversed) row.reverse();
        const { row: newRow, changed } = moveRow(row);
        if (reversed) newRow.reverse();
        if (changed) moved = true;
        grid[r] = newRow;
      }
    }

    if (moved) {
      addRandom();
      render();
      if (isGameOver()) {
        finalScoreEl.textContent = score;
        overlayEl.classList.remove('hidden');
      }
    }
  }

  function transpose(g) {
    const t = Array.from({ length: SIZE }, () => Array(SIZE).fill(0));
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) t[c][r] = g[r][c];
    return t;
  }

  function isGameOver() {
    for (let r = 0; r < SIZE; r++) for (let c = 0; c < SIZE; c++) {
      if (grid[r][c] === 0) return false;
      if (c < SIZE - 1 && grid[r][c] === grid[r][c + 1]) return false;
      if (r < SIZE - 1 && grid[r][c] === grid[r + 1][c]) return false;
    }
    return true;
  }

  // 触摸 / 键盘
  let touchStartX = 0, touchStartY = 0;
  document.addEventListener('touchstart', e => {
    const t = e.touches[0]; touchStartX = t.clientX; touchStartY = t.clientY;
  }, { passive: true });
  document.addEventListener('touchend', e => {
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStartX, dy = t.clientY - touchStartY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 30) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
    else move(dy > 0 ? 'down' : 'up');
  }, { passive: true });
  document.addEventListener('keydown', e => {
    const map = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
    const d = map[e.key];
    if (d) { e.preventDefault(); move(d); }
  });

  start();
})();

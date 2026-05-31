(function () {
  const COLS = 10, ROWS = 20;
  const COLORS = ['#000', '#4FC3F7', '#FFEB3B', '#AB47BC', '#66BB6A', '#EF5350', '#5C6BC0', '#FFA726'];
  const SHAPES = [
    [],
    [[1,1,1,1]],                                    // I
    [[2,2],[2,2]],                                  // O
    [[0,3,0],[3,3,3]],                              // T
    [[0,4,4],[4,4,0]],                              // S
    [[5,5,0],[0,5,5]],                              // Z
    [[6,0,0],[6,6,6]],                              // J
    [[0,0,7],[7,7,7]],                              // L
  ];

  const canvas = document.getElementById('board');
  const ctx = canvas.getContext('2d');
  let CELL = 18;

  function fitCanvas() {
    // header(~50) + 12 + controls margin(10) + controls(46) + restart margin(8) + restart(30) + body padding(16)
    const reservedH = 172;
    const availW = window.innerWidth - 24;
    const availH = Math.max(200, window.innerHeight - reservedH);
    const cellByW = Math.floor(availW / COLS);
    const cellByH = Math.floor(availH / ROWS);
    CELL = Math.max(14, Math.min(cellByW, cellByH));
    canvas.width = CELL * COLS;
    canvas.height = CELL * ROWS;
  }
  fitCanvas();
  window.addEventListener('resize', () => { fitCanvas(); draw(); });

  let board, current, score, lines, level, gameOver, dropInterval, dropAcc, lastTime;

  function newPiece() {
    const id = Math.floor(Math.random() * 7) + 1;
    const shape = SHAPES[id].map(r => r.slice());
    return {
      shape,
      x: Math.floor((COLS - shape[0].length) / 2),
      y: 0
    };
  }

  function reset() {
    board = Array.from({length: ROWS}, () => Array(COLS).fill(0));
    current = newPiece();
    score = 0; lines = 0; level = 1; gameOver = false;
    dropInterval = 800; dropAcc = 0; lastTime = 0;
    updateHUD();
    document.getElementById('gameover').classList.add('hidden');
  }

  function collide(piece, ox = 0, oy = 0, shape = piece.shape) {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (!shape[r][c]) continue;
        const nx = piece.x + c + ox, ny = piece.y + r + oy;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && board[ny][nx]) return true;
      }
    }
    return false;
  }

  function merge() {
    current.shape.forEach((row, r) => row.forEach((v, c) => {
      if (v) board[current.y + r][current.x + c] = v;
    }));
  }

  function clearLines() {
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (board[r].every(v => v)) {
        board.splice(r, 1);
        board.unshift(Array(COLS).fill(0));
        cleared++;
        r++;
      }
    }
    if (cleared) {
      const pts = [0, 100, 300, 500, 800][cleared] || 0;
      score += pts * level;
      lines += cleared;
      level = Math.floor(lines / 10) + 1;
      dropInterval = Math.max(100, 800 - (level - 1) * 60);
      updateHUD();
    }
  }

  function rotate() {
    const s = current.shape;
    const rotated = s[0].map((_, i) => s.map(row => row[i]).reverse());
    if (!collide(current, 0, 0, rotated)) current.shape = rotated;
  }

  function move(dx) {
    if (!collide(current, dx, 0)) current.x += dx;
  }

  // 玩家按 ▼ 软降,不计分(只有消行才得分)
  function softDrop() {
    if (!collide(current, 0, 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }

  // 自动下落,不计分
  function gravityTick() {
    if (!collide(current, 0, 1)) {
      current.y++;
    } else {
      lockPiece();
    }
  }

  // 硬降也不计分,只为方便玩家快速落子
  function hardDrop() {
    while (!collide(current, 0, 1)) { current.y++; }
    lockPiece();
  }

  function lockPiece() {
    merge();
    clearLines();
    current = newPiece();
    if (collide(current)) {
      gameOver = true;
      document.getElementById('final-score').textContent = `${score} 分`;
      document.getElementById('gameover').classList.remove('hidden');
    }
  }

  function updateHUD() {
    document.getElementById('score').textContent = score;
    document.getElementById('lines').textContent = lines;
    document.getElementById('level').textContent = level;
  }

  function draw() {
    ctx.fillStyle = '#0D0D0D';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // grid
    ctx.strokeStyle = '#1A1A1A';
    ctx.lineWidth = 1;
    for (let c = 1; c < COLS; c++) {
      ctx.beginPath(); ctx.moveTo(c * CELL, 0); ctx.lineTo(c * CELL, canvas.height); ctx.stroke();
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.beginPath(); ctx.moveTo(0, r * CELL); ctx.lineTo(canvas.width, r * CELL); ctx.stroke();
    }
    // board
    board.forEach((row, r) => row.forEach((v, c) => {
      if (v) drawCell(c, r, COLORS[v]);
    }));
    // current
    if (current) current.shape.forEach((row, r) => row.forEach((v, c) => {
      if (v) drawCell(current.x + c, current.y + r, COLORS[v]);
    }));
  }

  function drawCell(x, y, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x * CELL + 1, y * CELL + 1, CELL - 2, CELL - 2);
  }

  function loop(time = 0) {
    if (gameOver) return;
    const delta = time - lastTime;
    lastTime = time;
    dropAcc += delta;
    if (dropAcc > dropInterval) {
      gravityTick();
      dropAcc = 0;
    }
    draw();
    requestAnimationFrame(loop);
  }

  // Controls
  document.getElementById('btn-left').onclick = () => { move(-1); draw(); };
  document.getElementById('btn-right').onclick = () => { move(1); draw(); };
  document.getElementById('btn-rotate').onclick = () => { rotate(); draw(); };
  document.getElementById('btn-down').onclick = () => { softDrop(); draw(); };
  document.getElementById('btn-drop').onclick = () => { hardDrop(); draw(); };
  document.getElementById('btn-restart').onclick = () => { reset(); requestAnimationFrame(loop); };
  document.getElementById('btn-replay').onclick = () => { reset(); requestAnimationFrame(loop); };

  // Touch swipe on canvas
  let touchStart = null;
  canvas.addEventListener('touchstart', e => {
    e.preventDefault();
    touchStart = { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now() };
  }, { passive: false });
  canvas.addEventListener('touchend', e => {
    if (!touchStart) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - touchStart.x;
    const dy = t.clientY - touchStart.y;
    const dt = Date.now() - touchStart.t;
    const absX = Math.abs(dx), absY = Math.abs(dy);
    if (absX < 10 && absY < 10 && dt < 300) {
      rotate();
    } else if (absX > absY) {
      move(dx > 0 ? 1 : -1);
    } else if (dy > 30) {
      if (dy > 80) hardDrop(); else softDrop();
    }
    draw();
    touchStart = null;
  });

  // Keyboard
  document.addEventListener('keydown', e => {
    if (gameOver) return;
    switch (e.key) {
      case 'ArrowLeft': move(-1); break;
      case 'ArrowRight': move(1); break;
      case 'ArrowUp': rotate(); break;
      case 'ArrowDown': softDrop(); break;
      case ' ': hardDrop(); break;
    }
    draw();
  });

  reset();
  requestAnimationFrame(loop);
})();

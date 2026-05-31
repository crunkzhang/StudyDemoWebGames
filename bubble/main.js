(function () {
  'use strict';
  // ════════════════════════════════════════════════════════════
  //  泡泡龙:六边形偏移网格 + flood-fill 三连消除 + 顶部连通掉落
  // ════════════════════════════════════════════════════════════
  const COLS = 11;            // 偶数行列数;奇数行 COLS-1,右偏半格
  const COLORS = ['#FF5252', '#FFD740', '#69F0AE', '#40C4FF', '#E040FB', '#FF8A65'];
  const START_ROWS = 5;

  const canvas = document.getElementById('board');
  const ctx = canvas.getContext('2d');
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');
  const overlay = document.getElementById('overlay');

  let R, D, rowH, W, H, shooterX, shooterY, deathY;
  let grid;                    // grid[r][c] = colorIndex | null
  let cur, next;               // 当前/下一颗颜色索引
  let flying = null;           // {x,y,vx,vy,color}
  let aim = null;              // 瞄准角度(弧度)
  let score, best, busy, over;

  best = parseInt(localStorage.getItem('bubble_best') || '0', 10);
  bestEl.textContent = best;

  function fit() {
    const reservedH = 150;
    const maxW = Math.min(window.innerWidth - 24, 400);
    const maxH = window.innerHeight - reservedH;
    D = Math.floor(maxW / COLS);
    R = D / 2;
    rowH = D * 0.866;          // 蜂窝行高
    W = D * COLS;
    // 高度容纳约 14 行 + 发射区
    const visRows = Math.min(16, Math.floor((maxH - 2 * D) / rowH));
    H = Math.round(rowH * visRows + 2 * D + R);
    canvas.width = W;
    canvas.height = H;
    shooterX = W / 2;
    shooterY = H - D;
    deathY = shooterY - D * 1.2;
  }

  function colsInRow(r) { return (r % 2 === 0) ? COLS : COLS - 1; }
  function cellX(r, c) { return R + (r % 2) * R + c * D; }
  function cellY(r) { return R + r * rowH; }

  // 六边形偏移坐标邻居(奇数行右偏)
  function neighbors(r, c) {
    const even = (r % 2 === 0);
    const list = even
      ? [[r, c - 1], [r, c + 1], [r - 1, c - 1], [r - 1, c], [r + 1, c - 1], [r + 1, c]]
      : [[r, c - 1], [r, c + 1], [r - 1, c], [r - 1, c + 1], [r + 1, c], [r + 1, c + 1]];
    return list.filter(([nr, nc]) => nr >= 0 && nr < grid.length && nc >= 0 && nc < colsInRow(nr));
  }

  function reset() {
    fit();
    const totalRows = Math.floor((H - 2 * D) / rowH);
    grid = [];
    for (let r = 0; r < totalRows; r++) {
      grid.push(new Array(colsInRow(r)).fill(null));
    }
    for (let r = 0; r < START_ROWS; r++) {
      for (let c = 0; c < colsInRow(r); c++) {
        grid[r][c] = Math.floor(Math.random() * COLORS.length);
      }
    }
    score = 0; busy = false; over = false; flying = null; aim = null;
    scoreEl.textContent = '0';
    overlay.classList.add('hidden');
    cur = randExistingColor();
    next = randExistingColor();
    draw();
  }

  // 优先选盘面已有的颜色,避免发射无用色
  function randExistingColor() {
    const present = new Set();
    grid.forEach(row => row.forEach(c => { if (c !== null) present.add(c); }));
    const arr = present.size ? [...present] : COLORS.map((_, i) => i);
    return arr[Math.floor(Math.random() * arr.length)];
  }

  // ── 发射 ──
  function shoot(angle) {
    if (flying || busy || over) return;
    const speed = D * 0.42;
    flying = {
      x: shooterX, y: shooterY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      color: cur
    };
    aim = null;
    requestAnimationFrame(step);
  }

  function step() {
    if (!flying) return;
    // 子步进,避免高速穿透
    const sub = 3;
    for (let i = 0; i < sub; i++) {
      flying.x += flying.vx / sub;
      flying.y += flying.vy / sub;
      if (flying.x < R) { flying.x = R; flying.vx *= -1; }
      if (flying.x > W - R) { flying.x = W - R; flying.vx *= -1; }
      if (flying.y <= R || hitsBubble()) { snap(); return; }
    }
    draw();
    requestAnimationFrame(step);
  }

  function hitsBubble() {
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        if (grid[r][c] === null) continue;
        const dx = flying.x - cellX(r, c), dy = flying.y - cellY(r);
        if (dx * dx + dy * dy < (D * 0.92) * (D * 0.92)) return true;
      }
    }
    return false;
  }

  function snap() {
    // 反算最近网格行列
    let r = Math.max(0, Math.round((flying.y - R) / rowH));
    if (r >= grid.length) r = grid.length - 1;
    const place = (rr) => {
      const off = (rr % 2) * R;
      let cc = Math.round((flying.x - R - off) / D);
      cc = Math.max(0, Math.min(colsInRow(rr) - 1, cc));
      return cc;
    };
    let c = place(r);
    // 若占用,找最近空邻格
    if (grid[r][c] !== null) {
      let bestCell = null, bestDist = Infinity;
      const cands = neighbors(r, c).concat([[r + 1, place(r + 1)]]);
      for (const [nr, nc] of cands) {
        if (nr < 0 || nr >= grid.length || nc < 0 || nc >= colsInRow(nr)) continue;
        if (grid[nr][nc] !== null) continue;
        const dx = flying.x - cellX(nr, nc), dy = flying.y - cellY(nr);
        const d = dx * dx + dy * dy;
        if (d < bestDist) { bestDist = d; bestCell = [nr, nc]; }
      }
      if (bestCell) { r = bestCell[0]; c = bestCell[1]; }
    }
    grid[r][c] = flying.color;
    const landedColor = flying.color;
    flying = null;
    resolve(r, c, landedColor);
  }

  // ── 消除 + 掉落 ──
  function resolve(r, c, color) {
    const cluster = sameColorCluster(r, c, color);
    if (cluster.length >= 3) {
      cluster.forEach(([rr, cc]) => grid[rr][cc] = null);
      score += cluster.length * 10;
      const dropped = removeFloating();
      score += dropped * 20;
      scoreEl.textContent = score;
    }
    // 胜负
    if (isCleared()) return endGame(true);
    if (reachedDeath()) return endGame(false);
    // 下一颗
    cur = next;
    next = randExistingColor();
    draw();
  }

  function sameColorCluster(r, c, color) {
    const seen = new Set([r + ',' + c]);
    const stack = [[r, c]], out = [[r, c]];
    while (stack.length) {
      const [cr, cc] = stack.pop();
      for (const [nr, nc] of neighbors(cr, cc)) {
        const key = nr + ',' + nc;
        if (seen.has(key)) continue;
        if (grid[nr][nc] === color) { seen.add(key); stack.push([nr, nc]); out.push([nr, nc]); }
      }
    }
    return out;
  }

  // 从顶行 BFS 标记连通泡泡,未标记的掉落
  function removeFloating() {
    const connected = new Set();
    const stack = [];
    for (let c = 0; c < colsInRow(0); c++) {
      if (grid[0][c] !== null) { stack.push([0, c]); connected.add('0,' + c); }
    }
    while (stack.length) {
      const [cr, cc] = stack.pop();
      for (const [nr, nc] of neighbors(cr, cc)) {
        const key = nr + ',' + nc;
        if (connected.has(key)) continue;
        if (grid[nr][nc] !== null) { connected.add(key); stack.push([nr, nc]); }
      }
    }
    let dropped = 0;
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        if (grid[r][c] !== null && !connected.has(r + ',' + c)) {
          grid[r][c] = null; dropped++;
        }
      }
    }
    return dropped;
  }

  function isCleared() {
    return grid.every(row => row.every(c => c === null));
  }
  function reachedDeath() {
    for (let r = 0; r < grid.length; r++)
      for (let c = 0; c < grid[r].length; c++)
        if (grid[r][c] !== null && cellY(r) + R >= deathY) return true;
    return false;
  }

  function endGame(win) {
    over = true;
    if (score > best) { best = score; localStorage.setItem('bubble_best', best); bestEl.textContent = best; }
    document.getElementById('ov-emoji').textContent = win ? '🎉' : '💥';
    document.getElementById('ov-title').textContent = win ? '通关!' : '游戏结束';
    document.getElementById('ov-score').textContent = `得分 ${score}`;
    draw();
    setTimeout(() => overlay.classList.remove('hidden'), 350);
  }

  // ── 渲染 ──
  function draw() {
    ctx.fillStyle = '#241A47';
    ctx.fillRect(0, 0, W, H);
    // 死亡线
    ctx.strokeStyle = 'rgba(255,80,80,0.35)';
    ctx.setLineDash([6, 6]);
    ctx.beginPath(); ctx.moveTo(0, deathY); ctx.lineTo(W, deathY); ctx.stroke();
    ctx.setLineDash([]);
    // 阵列
    for (let r = 0; r < grid.length; r++)
      for (let c = 0; c < grid[r].length; c++)
        if (grid[r][c] !== null) drawBubble(cellX(r, c), cellY(r), COLORS[grid[r][c]]);
    // 瞄准线
    if (aim !== null && !flying && !over) {
      ctx.strokeStyle = 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.moveTo(shooterX, shooterY);
      ctx.lineTo(shooterX + Math.cos(aim) * D * 5, shooterY + Math.sin(aim) * D * 5);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    // 飞行泡泡
    if (flying) drawBubble(flying.x, flying.y, COLORS[flying.color]);
    // 发射器:当前 + 下一颗
    drawBubble(shooterX, shooterY, COLORS[cur]);
    drawBubble(W - R - 2, H - R - 2, COLORS[next], 0.7);
  }

  function drawBubble(x, y, color, scale) {
    const rad = R * (scale || 1) - 1;
    const g = ctx.createRadialGradient(x - rad * 0.3, y - rad * 0.3, rad * 0.1, x, y, rad);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.25, color);
    g.addColorStop(1, shade(color, -0.25));
    ctx.beginPath();
    ctx.arc(x, y, rad, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    r = Math.max(0, Math.min(255, Math.round(r + r * amt)));
    g = Math.max(0, Math.min(255, Math.round(g + g * amt)));
    b = Math.max(0, Math.min(255, Math.round(b + b * amt)));
    return `rgb(${r},${g},${b})`;
  }

  // ── 输入:拖动瞄准,松手发射 ──
  function clampAngle(x, y) {
    let a = Math.atan2(y - shooterY, x - shooterX);
    // 只允许向上,限制 [-170°, -10°]
    const min = -Math.PI + 0.17, max = -0.17;
    if (a > 0) a = (x < shooterX) ? min : max; // 指向下方时贴边
    a = Math.max(min, Math.min(max, a));
    return a;
  }
  function localPos(e) {
    const rect = canvas.getBoundingClientRect();
    const t = e.touches ? e.touches[0] : e;
    return { x: t.clientX - rect.left, y: t.clientY - rect.top };
  }
  canvas.addEventListener('touchstart', e => { e.preventDefault(); const p = localPos(e); aim = clampAngle(p.x, p.y); draw(); }, { passive: false });
  canvas.addEventListener('touchmove', e => { e.preventDefault(); const p = localPos(e); aim = clampAngle(p.x, p.y); draw(); }, { passive: false });
  canvas.addEventListener('touchend', e => { e.preventDefault(); if (aim !== null) shoot(aim); }, { passive: false });
  // 桌面端:点击发射
  canvas.addEventListener('click', e => { const p = localPos(e); shoot(clampAngle(p.x, p.y)); });
  canvas.addEventListener('mousemove', e => { if (!flying && !over) { const p = localPos(e); aim = clampAngle(p.x, p.y); draw(); } });

  window.addEventListener('resize', () => { reset(); });
  document.getElementById('btn-restart').onclick = reset;
  document.getElementById('btn-replay').onclick = reset;

  reset();
})();

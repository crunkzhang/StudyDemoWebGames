(function () {
  'use strict';
  // ════════════════════════════════════════════════════════════
  //  无尽跑酷:重力跳跃(二段跳)+ 滚动障碍 + 金币 + 速度渐增
  // ════════════════════════════════════════════════════════════
  const canvas = document.getElementById('board');
  const ctx = canvas.getContext('2d');
  const distEl = document.getElementById('dist');
  const coinsEl = document.getElementById('coins');
  const bestEl = document.getElementById('best');
  const startOv = document.getElementById('start');
  const overOv = document.getElementById('over');

  let W, H, groundY;
  let player, obstacles, coins, clouds, dust;
  let speed, dist, coinCount, frame, running, best, spawnTimer, coinTimer;

  best = parseInt(localStorage.getItem('runner_best') || '0', 10);
  bestEl.textContent = best;

  const GRAV = 0.7, JUMP_V = -13;

  function fit() {
    const reservedH = 130;
    W = Math.min(window.innerWidth - 24, 460);
    H = Math.min(window.innerHeight - reservedH, 420);
    canvas.width = W; canvas.height = H;
    groundY = H - 56;
  }
  fit();
  window.addEventListener('resize', () => { fit(); });

  function reset() {
    fit();
    player = { x: 64, y: groundY, w: 34, h: 38, vy: 0, onGround: true, jumps: 0, squash: 0 };
    obstacles = []; coins = []; dust = [];
    clouds = [];
    for (let i = 0; i < 4; i++) clouds.push({ x: Math.random() * W, y: 30 + Math.random() * 90, s: 0.3 + Math.random() * 0.4, r: 16 + Math.random() * 18 });
    speed = 4.2; dist = 0; coinCount = 0; frame = 0;
    spawnTimer = 60; coinTimer = 90;
    running = true;
    overOv.classList.add('hidden');
    startOv.classList.add('hidden');
    requestAnimationFrame(loop);
  }

  function jump() {
    if (!running) return;
    if (player.jumps < 2) {
      player.vy = JUMP_V;
      player.onGround = false;
      player.jumps++;
      player.squash = 6;
    }
  }

  function loop() {
    if (!running) return;
    frame++;
    update();
    draw();
    requestAnimationFrame(loop);
  }

  function update() {
    // 速度渐增
    speed += 0.0016;
    dist += speed * 0.1;
    distEl.textContent = Math.floor(dist);

    // 玩家物理
    player.vy += GRAV;
    player.y += player.vy;
    if (player.y >= groundY) {
      player.y = groundY; player.vy = 0;
      if (!player.onGround) spawnDust();
      player.onGround = true; player.jumps = 0;
    }
    if (player.squash > 0) player.squash--;

    // 云(视差)
    clouds.forEach(c => { c.x -= c.s * speed * 0.3; if (c.x < -40) { c.x = W + 30; c.y = 30 + Math.random() * 90; } });

    // 生成障碍
    spawnTimer--;
    if (spawnTimer <= 0) {
      const h = 24 + Math.random() * 36;
      const w = 18 + Math.random() * 22;
      obstacles.push({ x: W + 20, w, h });
      // 间隔随速度收紧,但留出可通过的最小间距
      const minGap = 60 + Math.random() * 50;
      spawnTimer = Math.max(38, minGap - speed * 2);
    }
    obstacles.forEach(o => o.x -= speed);
    obstacles = obstacles.filter(o => o.x + o.w > -10);

    // 生成金币(弧线一串)
    coinTimer--;
    if (coinTimer <= 0) {
      const baseY = groundY - 30 - Math.random() * 80;
      const n = 3 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) {
        coins.push({ x: W + 20 + i * 26, y: baseY - Math.sin(i / (n - 1) * Math.PI) * 26, r: 9, got: false });
      }
      coinTimer = 110 + Math.random() * 120;
    }
    coins.forEach(c => c.x -= speed);
    coins = coins.filter(c => c.x > -20 && !c.got);

    // 碰撞:障碍
    for (const o of obstacles) {
      if (aabb(player.x, player.y - player.h, player.w, player.h, o.x, groundY - o.h, o.w, o.h)) {
        return gameOver();
      }
    }
    // 收集金币
    for (const c of coins) {
      if (c.got) continue;
      const px = player.x + player.w / 2, py = player.y - player.h / 2;
      if (Math.hypot(px - c.x, py - c.y) < c.r + 18) {
        c.got = true; coinCount++; coinsEl.textContent = coinCount;
      }
    }

    // 尘土
    dust.forEach(d => { d.x -= speed; d.life--; d.y -= 0.3; });
    dust = dust.filter(d => d.life > 0);
  }

  function aabb(ax, ay, aw, ah, bx, by, bw, bh) {
    // 留一点宽容,手感更好
    const pad = 4;
    return ax + pad < bx + bw && ax + aw - pad > bx && ay + pad < by + bh && ay + ah - pad > by;
  }

  function spawnDust() {
    for (let i = 0; i < 6; i++) {
      dust.push({ x: player.x + Math.random() * player.w, y: groundY, life: 14 + Math.random() * 8, r: 2 + Math.random() * 3 });
    }
  }

  // ── 渲染 ──
  function draw() {
    // 天空渐变
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#26336B');
    sky.addColorStop(1, '#3A4A8C');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
    // 云
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    clouds.forEach(c => {
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.arc(c.x + c.r * 0.8, c.y + 4, c.r * 0.7, 0, Math.PI * 2);
      ctx.arc(c.x - c.r * 0.8, c.y + 4, c.r * 0.6, 0, Math.PI * 2);
      ctx.fill();
    });
    // 地面
    ctx.fillStyle = '#2A1E10';
    ctx.fillRect(0, groundY, W, H - groundY);
    ctx.fillStyle = '#43A047';
    ctx.fillRect(0, groundY, W, 6);
    // 地面纹理(随速度滚动)
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    const off = (frame * speed) % 40;
    for (let x = -off; x < W; x += 40) ctx.fillRect(x, groundY + 16, 20, 3);

    // 尘土
    ctx.fillStyle = 'rgba(200,180,150,0.5)';
    dust.forEach(d => { ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill(); });

    // 金币
    coins.forEach(c => {
      if (c.got) return;
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fillStyle = '#FFD740'; ctx.fill();
      ctx.strokeStyle = '#FFA000'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#FFA000'; ctx.font = `${c.r}px -apple-system`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('¥', c.x, c.y + 1);
    });

    // 障碍(仙人掌风)
    obstacles.forEach(o => {
      ctx.fillStyle = '#2E7D32';
      roundRect(o.x, groundY - o.h, o.w, o.h, 4);
      ctx.fillStyle = '#1B5E20';
      ctx.fillRect(o.x + o.w * 0.3, groundY - o.h, o.w * 0.12, o.h);
    });

    // 玩家
    drawPlayer();
  }

  function drawPlayer() {
    const sq = player.squash;
    const w = player.w + sq, h = player.h - sq;
    const x = player.x, y = player.y - h;
    // 身体
    ctx.fillStyle = '#FF7043';
    roundRect(x, y, w, h, 8);
    // 眼睛
    ctx.fillStyle = 'white';
    ctx.beginPath(); ctx.arc(x + w * 0.72, y + h * 0.32, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#222';
    ctx.beginPath(); ctx.arc(x + w * 0.76, y + h * 0.32, 2.5, 0, Math.PI * 2); ctx.fill();
    // 腿(地面时交替摆动)
    ctx.fillStyle = '#D84315';
    if (player.onGround) {
      const swing = Math.sin(frame * 0.4) * 4;
      ctx.fillRect(x + w * 0.2, player.y - 8, 6, 8 + swing);
      ctx.fillRect(x + w * 0.6, player.y - 8, 6, 8 - swing);
    } else {
      ctx.fillRect(x + w * 0.25, player.y - 6, 6, 8);
      ctx.fillRect(x + w * 0.6, player.y - 6, 6, 8);
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.fill();
  }

  function gameOver() {
    running = false;
    const finalDist = Math.floor(dist);
    const score = finalDist + coinCount * 10;
    if (score > best) { best = score; localStorage.setItem('runner_best', best); bestEl.textContent = best; }
    document.getElementById('over-stat').textContent = `距离 ${finalDist}m · 金币 ${coinCount} · 得分 ${score}`;
    setTimeout(() => overOv.classList.remove('hidden'), 300);
  }

  // 输入
  function onTap(e) { e.preventDefault(); jump(); }
  canvas.addEventListener('touchstart', onTap, { passive: false });
  canvas.addEventListener('mousedown', e => { jump(); });
  document.addEventListener('keydown', e => { if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); jump(); } });

  document.getElementById('btn-start').onclick = reset;
  document.getElementById('btn-replay').onclick = reset;

  // 初始画面渲染一帧背景
  player = { x: 64, y: groundY, w: 34, h: 38, vy: 0, onGround: true, jumps: 0, squash: 0 };
  obstacles = []; coins = []; dust = []; clouds = [];
  for (let i = 0; i < 4; i++) clouds.push({ x: Math.random() * W, y: 30 + Math.random() * 90, s: 0.4, r: 20 });
  frame = 0; speed = 4; dist = 0;
  draw();
})();

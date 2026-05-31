(function () {
  'use strict';
  const ROWS = 6, LEN = 4;
  const list = (window.IDIOMS || []).filter(x => x.w && x.w.length === LEN);
  const validSet = new Set(list.map(x => x.w));
  const meaningMap = {};
  list.forEach(x => meaningMap[x.w] = x.m);

  const gridEl = document.getElementById('grid');
  const inputEl = document.getElementById('guess-input');
  const submitBtn = document.getElementById('btn-submit');
  const messageEl = document.getElementById('message');
  const hintEl = document.getElementById('hint');
  const overlay = document.getElementById('overlay');

  let answer, row, finished;

  function newGame() {
    const pick = list[Math.floor(Math.random() * list.length)];
    answer = pick.w;
    hintEl.textContent = pick.m || '(无提示)';
    row = 0;
    finished = false;
    overlay.classList.add('hidden');
    messageEl.textContent = '';
    inputEl.value = '';
    inputEl.disabled = false;
    submitBtn.disabled = false;
    buildGrid();
    // console 调试用,不暴露给玩家
    // console.log('answer:', answer);
  }

  function buildGrid() {
    gridEl.innerHTML = '';
    for (let r = 0; r < ROWS; r++) {
      const rowEl = document.createElement('div');
      rowEl.className = 'row';
      rowEl.id = 'row-' + r;
      for (let c = 0; c < LEN; c++) {
        const cell = document.createElement('div');
        cell.className = 'cell';
        cell.id = `cell-${r}-${c}`;
        rowEl.appendChild(cell);
      }
      gridEl.appendChild(rowEl);
    }
  }

  function flash(msg) {
    messageEl.textContent = msg;
    clearTimeout(flash._t);
    flash._t = setTimeout(() => { messageEl.textContent = ''; }, 1800);
  }

  function shakeRow(r) {
    const el = document.getElementById('row-' + r);
    el.classList.add('shake');
    setTimeout(() => el.classList.remove('shake'), 420);
  }

  // 标准 Wordle 配色算法:先标绿,再用剩余字标黄(正确处理重复字)
  function scoreGuess(guess, ans) {
    const res = Array(LEN).fill('absent');
    const remain = {};
    for (let i = 0; i < LEN; i++) {
      if (guess[i] === ans[i]) res[i] = 'correct';
      else remain[ans[i]] = (remain[ans[i]] || 0) + 1;
    }
    for (let i = 0; i < LEN; i++) {
      if (res[i] === 'correct') continue;
      const ch = guess[i];
      if (remain[ch] > 0) { res[i] = 'present'; remain[ch]--; }
    }
    return res;
  }

  function submit() {
    if (finished) return;
    const guess = (inputEl.value || '').trim();
    if (guess.length !== LEN) { flash('请输入四个字'); return; }
    // 必须全是汉字
    if (!/^[一-龥]{4}$/.test(guess)) { flash('请输入四个汉字'); return; }
    if (!validSet.has(guess)) { flash('词库中没有这个成语'); shakeRow(row); return; }

    const score = scoreGuess(guess, answer);
    for (let c = 0; c < LEN; c++) {
      const cell = document.getElementById(`cell-${row}-${c}`);
      cell.textContent = guess[c];
      setTimeout(() => {
        cell.classList.add('filled', score[c], 'pop');
      }, c * 120);
    }

    const win = guess === answer;
    inputEl.value = '';
    row++;

    setTimeout(() => {
      if (win) { finished = true; showResult(true); }
      else if (row >= ROWS) { finished = true; showResult(false); }
    }, LEN * 120 + 100);
  }

  function showResult(win) {
    inputEl.disabled = true;
    submitBtn.disabled = true;
    document.getElementById('ov-emoji').textContent = win ? '🎉' : '😖';
    document.getElementById('ov-title').textContent = win ? `第 ${row} 次猜中!` : '很遗憾,没猜出';
    document.getElementById('ov-answer').textContent = answer;
    document.getElementById('ov-meaning').textContent = meaningMap[answer] || '';
    overlay.classList.remove('hidden');
  }

  submitBtn.onclick = submit;
  inputEl.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
  document.getElementById('btn-restart').onclick = newGame;
  document.getElementById('btn-replay').onclick = newGame;

  newGame();
})();

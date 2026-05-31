(function () {
  'use strict';
  const LEN = 4;
  const BANK_SIZE = 12;
  // 干扰字池(常见字,用来凑满字块)
  const POOL = "风云山水火天地人心手口日月木金土龙虎马牛羊鸟鱼花草石门户黑白上下大小多少东南西北春秋一二三四五六七八九十的了在不和有无中生死爱恨美丑高低长短轻重快慢";

  const stageEl = document.getElementById('stage');
  const slotsEl = document.getElementById('slots');
  const bankEl = document.getElementById('bank');
  const progressEl = document.getElementById('progress');
  const toastEl = document.getElementById('toast');
  const overlay = document.getElementById('overlay');
  const doneEl = document.getElementById('done');

  let order, cursor, solved, slots, bank, locked;

  const ALL = (window.PUZZLES || []).filter(p => p.answer && p.answer.length === LEN);

  function shuffle(a) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function startRound() {
    order = shuffle(ALL.map((_, i) => i));
    cursor = 0;
    solved = 0;
    doneEl.classList.add('hidden');
    loadPuzzle();
  }

  function curPuzzle() { return ALL[order[cursor]]; }

  function loadPuzzle() {
    overlay.classList.add('hidden');
    locked = false;
    const p = curPuzzle();
    progressEl.textContent = `第 ${cursor + 1} / ${ALL.length} 关`;
    stageEl.innerHTML = p.html;

    // 答案字 + 干扰字 → 字块
    const ansChars = p.answer.split('');
    const distractPool = POOL.split('').filter(c => !ansChars.includes(c));
    const distract = shuffle(distractPool).slice(0, BANK_SIZE - LEN);
    bank = shuffle(ansChars.concat(distract)).map(ch => ({ ch, used: false }));

    slots = Array(LEN).fill(null);
    renderSlots();
    renderBank();
  }

  function renderSlots() {
    slotsEl.innerHTML = '';
    slots.forEach((s, i) => {
      const d = document.createElement('div');
      d.className = 'slot' + (s ? ' filled' : '');
      d.textContent = s ? s.ch : '';
      d.onclick = () => removeFromSlot(i);
      slotsEl.appendChild(d);
    });
  }

  function renderBank() {
    bankEl.innerHTML = '';
    bank.forEach((t, idx) => {
      const d = document.createElement('div');
      d.className = 'tile' + (t.used ? ' used' : '');
      d.textContent = t.ch;
      d.onclick = () => placeFromBank(idx);
      bankEl.appendChild(d);
    });
  }

  function placeFromBank(idx) {
    if (locked) return;
    const t = bank[idx];
    if (t.used) return;
    const empty = slots.findIndex(s => s === null);
    if (empty < 0) return;
    slots[empty] = { ch: t.ch, tileIdx: idx };
    t.used = true;
    renderSlots();
    renderBank();
    if (slots.every(s => s !== null)) check();
  }

  function removeFromSlot(i) {
    if (locked) return;
    const s = slots[i];
    if (!s) return;
    bank[s.tileIdx].used = false;
    slots[i] = null;
    renderSlots();
    renderBank();
  }

  function clearSlots() {
    if (locked) return;
    slots.forEach(s => { if (s) bank[s.tileIdx].used = false; });
    slots = Array(LEN).fill(null);
    renderSlots();
    renderBank();
  }

  function check() {
    const guess = slots.map(s => s.ch).join('');
    const ans = curPuzzle().answer;
    if (guess === ans) {
      locked = true;
      solved++;
      win();
    } else {
      slotsEl.classList.add('shake');
      toast('再想想~');
      setTimeout(() => {
        slotsEl.classList.remove('shake');
        clearSlots();
      }, 500);
    }
  }

  function win() {
    const p = curPuzzle();
    document.getElementById('ov-answer').textContent = p.answer;
    document.getElementById('ov-explain').textContent = p.explain || '';
    setTimeout(() => overlay.classList.remove('hidden'), 350);
  }

  function next() {
    cursor++;
    if (cursor >= ALL.length) {
      document.getElementById('done-stat').textContent = `本轮答对 ${solved} / ${ALL.length} 题`;
      doneEl.classList.remove('hidden');
    } else {
      loadPuzzle();
    }
  }

  // 提示:把下一个空位的正确字从字块自动填入
  function hint() {
    if (locked) return;
    const empty = slots.findIndex(s => s === null);
    if (empty < 0) return;
    const need = curPuzzle().answer[empty];
    const tileIdx = bank.findIndex(t => !t.used && t.ch === need);
    if (tileIdx < 0) { toast('提示用尽'); return; }
    slots[empty] = { ch: need, tileIdx };
    bank[tileIdx].used = true;
    renderSlots();
    renderBank();
    if (slots.every(s => s !== null)) check();
  }

  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toastEl.classList.remove('show'), 1200);
  }

  document.getElementById('btn-hint').onclick = hint;
  document.getElementById('btn-clear').onclick = clearSlots;
  document.getElementById('btn-skip').onclick = next;
  document.getElementById('btn-next').onclick = next;
  document.getElementById('btn-replay').onclick = startRound;

  startRound();
})();

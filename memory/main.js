(function () {
  const EMOJIS = ['🍎', '🍊', '🍇', '🍓', '🍑', '🍉', '🥝', '🍒'];

  let cards, flipped, matchedCount, moves, startTime, timerId, locked;

  const grid = document.getElementById('grid');
  const movesEl = document.getElementById('moves');
  const timeEl = document.getElementById('time');
  const winEl = document.getElementById('win');

  function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function fmt(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function reset() {
    flipped = [];
    matchedCount = 0;
    moves = 0;
    locked = false;
    movesEl.textContent = '0';
    timeEl.textContent = '00:00';
    winEl.classList.add('hidden');
    clearInterval(timerId);
    startTime = null;

    cards = shuffle([...EMOJIS, ...EMOJIS]);
    grid.innerHTML = '';
    cards.forEach((emoji, idx) => {
      const card = document.createElement('div');
      card.className = 'card';
      card.dataset.idx = idx;
      card.dataset.emoji = emoji;
      card.innerHTML = `<div class="face back"></div><div class="face front">${emoji}</div>`;
      card.addEventListener('click', onCardClick);
      grid.appendChild(card);
    });
  }

  function startTimer() {
    startTime = Date.now();
    timerId = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      timeEl.textContent = fmt(elapsed);
    }, 500);
  }

  function onCardClick(e) {
    if (locked) return;
    const card = e.currentTarget;
    if (card.classList.contains('flipped') || card.classList.contains('matched')) return;
    if (!startTime) startTimer();

    card.classList.add('flipped');
    flipped.push(card);

    if (flipped.length === 2) {
      moves++;
      movesEl.textContent = moves;
      const [a, b] = flipped;
      if (a.dataset.emoji === b.dataset.emoji) {
        a.classList.add('matched');
        b.classList.add('matched');
        a.classList.remove('flipped');
        b.classList.remove('flipped');
        matchedCount += 2;
        flipped = [];
        if (matchedCount === cards.length) win();
      } else {
        locked = true;
        setTimeout(() => {
          a.classList.remove('flipped');
          b.classList.remove('flipped');
          flipped = [];
          locked = false;
        }, 800);
      }
    }
  }

  function win() {
    clearInterval(timerId);
    const elapsed = Math.floor((Date.now() - startTime) / 1000);
    document.getElementById('win-moves').textContent = moves;
    document.getElementById('win-time').textContent = fmt(elapsed);
    setTimeout(() => winEl.classList.remove('hidden'), 500);
  }

  document.getElementById('btn-restart').onclick = reset;
  document.getElementById('btn-replay').onclick = reset;

  reset();
})();

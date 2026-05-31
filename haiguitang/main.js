const VERDICT_LABEL = {
  yes: "是", no: "不是", irrelevant: "无关", partial: "是也不是", close: "接近真相了"
};

// ── 状态 ──
let puzzleId = null;
let difficulty = "normal";
let theme = "";
let qCount = 0;
let current = null;            // { title, surface }

// ── localStorage ──
const SEEN_KEY = "htang_seen";
const GALLERY_KEY = "htang_gallery";
const readJSON = (k) => { try { return JSON.parse(localStorage.getItem(k)) || []; } catch { return []; } };
const writeJSON = (k, v) => localStorage.setItem(k, JSON.stringify(v));
function rememberTitle(t) {
  if (!t) return;
  const s = readJSON(SEEN_KEY).filter(x => x !== t);
  s.push(t);
  writeJSON(SEEN_KEY, s.slice(-20));
}
function saveToGallery(p) {
  const g = readJSON(GALLERY_KEY);
  g.unshift({ title: p.title, surface: p.surface, solution: p.solution, date: Date.now() });
  writeJSON(GALLERY_KEY, g.slice(0, 50));
}

// ── DOM ──
const feed = document.getElementById('feed');
const caseTitle = document.getElementById('caseTitle');
const caseBody = document.getElementById('caseBody');
const qcountEl = document.getElementById('qcount');
const input = document.getElementById('q');

function haptic(style) { try { WCGameBridge.call('sys.haptic', { style }); } catch {} }
function setQCount(n) { qCount = n; qcountEl.textContent = '已问 ' + n; }

function addBubble(text, cls) {
  const div = document.createElement('div');
  div.className = 'bubble ' + cls;
  div.textContent = text;
  feed.appendChild(div);
  feed.scrollTop = feed.scrollHeight;
  return div;
}
function addVerdict(verdict, comment) {
  const div = document.createElement('div');
  div.className = 'bubble ai';
  const chip = document.createElement('span');
  chip.className = 'verdict v-' + verdict;
  chip.textContent = VERDICT_LABEL[verdict] || verdict;
  div.appendChild(chip);
  if (comment) {
    const c = document.createElement('span');
    c.className = 'comment';
    c.textContent = comment;
    div.appendChild(c);
  }
  feed.appendChild(div);
  feed.scrollTop = feed.scrollHeight;
}
function showModal(title, body) {
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<div class="modal-card"><h3></h3><p></p><button>知道了</button></div>`;
  m.querySelector('h3').textContent = title;
  m.querySelector('p').textContent = body;
  m.querySelector('button').onclick = () => m.remove();
  document.body.appendChild(m);
}
function stars(n) {
  const s = n <= 5 ? 3 : (n <= 10 ? 2 : 1);
  return '★'.repeat(s) + '☆'.repeat(3 - s);
}

// ── 出题 ──
async function start() {
  feed.innerHTML = '';
  setQCount(0);
  puzzleId = null;
  current = null;
  resetControls();
  caseTitle.textContent = '';
  caseBody.textContent = '正在出题…';
  const avoid = readJSON(SEEN_KEY).slice(-10);
  try {
    const data = await WCGameBridge.call('ai.startPuzzle', { difficulty, theme, avoid }, 60000);
    puzzleId = data.puzzleId;
    current = { title: data.title || '', surface: data.surface };
    caseTitle.textContent = current.title;
    caseBody.textContent = current.surface;
    rememberTitle(current.title);
  } catch (e) {
    caseBody.textContent = '出题失败:' + (e.message || '未知错误') + '(点「换一题」重试)';
  }
}

async function ask() {
  const q = input.value.trim();
  if (!q || !puzzleId) return;
  input.value = '';
  addBubble(q, 'me');
  setQCount(qCount + 1);
  const thinking = addBubble('', 'ai thinking');
  try {
    const data = await WCGameBridge.call('ai.ask', { puzzleId, question: q });
    thinking.remove();
    addVerdict(data.verdict, data.comment);
    if (data.verdict === 'close') haptic('light');
    if (data.solved) onSolved();
  } catch (e) {
    thinking.remove();
    addBubble('AI 思考失败,再试一次', 'system');
  }
}

function onSolved() {
  haptic('success');
  if (current) saveToGallery({ title: current.title, surface: current.surface, solution: current._solution || '' });
}

// ── 交互 ──
document.querySelectorAll('#diffSeg button').forEach(b => {
  b.onclick = () => {
    document.querySelectorAll('#diffSeg button').forEach(x => x.classList.remove('on'));
    b.classList.add('on'); difficulty = b.dataset.d;
  };
});
document.querySelectorAll('#themeChips button').forEach(b => {
  b.onclick = () => {
    document.querySelectorAll('#themeChips button').forEach(x => x.classList.remove('on'));
    b.classList.add('on'); theme = b.dataset.t;
  };
});

// ── AI 模型切换 ──
async function loadProviders() {
  const box = document.getElementById('modelChips');
  try {
    const d = await WCGameBridge.call('sys.getProviders', {});
    box.innerHTML = '';
    (d.list || []).forEach(p => {
      const b = document.createElement('button');
      b.textContent = p.name;
      b.dataset.id = p.id;
      if (p.id === d.current) b.classList.add('on');
      b.onclick = async () => {
        try { await WCGameBridge.call('sys.setProvider', { id: p.id }); } catch {}
        box.querySelectorAll('button').forEach(x => x.classList.remove('on'));
        b.classList.add('on');
      };
      box.appendChild(b);
    });
  } catch {
    box.innerHTML = '<span style="color:var(--ink-dim);font-size:13px">模型列表加载失败</span>';
  }
}
loadProviders();

document.getElementById('startBtn').onclick = () => {
  document.getElementById('start').style.display = 'none';
  start();
};

document.getElementById('swapBtn').onclick = () => {
  if (current && current.title) rememberTitle(current.title);
  start();
};

// 页面内输入弹层(WKWebView 不支持原生 prompt,必须自绘)
function showInputModal(title, placeholder, onSubmit) {
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<div class="modal-card"><h3></h3>
    <textarea class="modal-input" rows="4"></textarea>
    <div class="modal-row"><button class="m-cancel">取消</button><button class="m-ok">提交</button></div></div>`;
  m.querySelector('h3').textContent = title;
  const ta = m.querySelector('textarea'); ta.placeholder = placeholder;
  m.querySelector('.m-cancel').onclick = () => m.remove();
  m.querySelector('.m-ok').onclick = () => {
    const v = ta.value.trim(); if (!v) return;
    m.remove(); onSubmit(v);
  };
  document.body.appendChild(m);
  setTimeout(() => ta.focus(), 50);
}
function showConfirm(title, body, onYes) {
  const m = document.createElement('div');
  m.className = 'modal';
  m.innerHTML = `<div class="modal-card"><h3></h3><p></p>
    <div class="modal-row"><button class="m-cancel">再想想</button><button class="m-ok">确定</button></div></div>`;
  m.querySelector('h3').textContent = title;
  m.querySelector('p').textContent = body;
  m.querySelector('.m-cancel').onclick = () => m.remove();
  m.querySelector('.m-ok').onclick = () => { m.remove(); onYes(); };
  document.body.appendChild(m);
}

const CTRL_IDS = ['guessBtn', 'hintBtn', 'giveUpBtn', 'send', 'q'];
function setControls(disabled) {
  CTRL_IDS.forEach(id => { const e = document.getElementById(id); if (e) e.disabled = disabled; });
}
function endGame() {
  puzzleId = null;
  setControls(true);
  input.placeholder = '本局已结束，点「换一题」继续';
}
function resetControls() {
  setControls(false);
  input.placeholder = '问一个是非题…';
}

// 提示:即时反馈 + 禁用,不再"点了像死了"
document.getElementById('hintBtn').onclick = async () => {
  if (!puzzleId) return;
  const btn = document.getElementById('hintBtn');
  btn.disabled = true;
  const tip = addBubble('💡 思考提示中…', 'system');
  try { const d = await WCGameBridge.call('ai.hint', { puzzleId }); tip.textContent = '💡 ' + d.hint; }
  catch { tip.textContent = '💡 提示获取失败,重试'; }
  if (puzzleId) btn.disabled = false;
};

// 我要解答:页面内输入框(修复无反应)+ 思考反馈
document.getElementById('guessBtn').onclick = () => {
  if (!puzzleId) return;
  showInputModal('🔍 还原真相', '说说你推理出的完整经过…', async (g) => {
    addBubble('我的解答:' + g, 'me');
    const thinking = addBubble('', 'ai thinking');
    try {
      const d = await WCGameBridge.call('ai.guess', { puzzleId, guess: g });
      thinking.remove();
      if (d.solved) {
        if (current) current._solution = d.solution;
        onSolved();
        showModal('🎉 真相大白  ' + stars(qCount), d.solution);
        endGame();
      } else {
        addBubble('裁判:' + (d.comment || '还差点意思,再想想'), 'ai');
      }
    } catch { thinking.remove(); addBubble('判定失败,重试', 'system'); }
  });
};

// 放弃:二次确认 → 揭晓 → 本局结束
document.getElementById('giveUpBtn').onclick = () => {
  if (!puzzleId) return;
  showConfirm('放弃本局?', '将直接揭晓汤底,本局结束。', async () => {
    haptic('warning');
    try {
      const d = await WCGameBridge.call('ai.giveUp', { puzzleId });
      if (current) { current._solution = d.solution; saveToGallery({ title: current.title, surface: current.surface, solution: d.solution }); }
      showModal('汤底揭晓', d.solution);
      endGame();
    } catch {}
  });
};

// ── 图鉴 ──
function openGallery() {
  const list = document.getElementById('galleryList');
  const items = readJSON(GALLERY_KEY);
  list.innerHTML = items.length ? '' : '<p class="empty">还没有破解记录，去玩一局吧</p>';
  items.forEach(it => {
    const card = document.createElement('div');
    card.className = 'g-card';
    card.innerHTML = `<h4></h4><p class="g-surface"></p><p class="g-sol"></p>`;
    card.querySelector('h4').textContent = '🐢 ' + (it.title || '无题');
    card.querySelector('.g-surface').textContent = it.surface;
    card.querySelector('.g-sol').textContent = '汤底:' + it.solution;
    list.appendChild(card);
  });
  document.getElementById('gallery').classList.remove('hidden');
}
document.getElementById('galleryLink').onclick = openGallery;
document.getElementById('galleryClose').onclick = () => document.getElementById('gallery').classList.add('hidden');

document.getElementById('send').onclick = ask;
input.addEventListener('keydown', e => { if (e.key === 'Enter') ask(); });

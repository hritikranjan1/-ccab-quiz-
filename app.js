const $ = id => document.getElementById(id);
const TIME = 30;
let questions, teams, scores = [0, 0, 0], q = 0, attempt = 0, timer, running, used;

for (let n = 1; n <= 61; n++) $('session').add(new Option('Session ' + n, n));

const shuffle = a => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const team = () => (q + attempt) % 3;

$('begin').onclick = async () => {
  const name = `session${String($('session').value).padStart(2, '0')}.html`;
  const picked = $('file').files[0];
  try {
    let html;
    if (picked) html = await picked.text();
    else {
      const res = await fetch('sessions/' + name).catch(() => null);
      if (!res?.ok) throw new Error(`${name} was not found (error ${res?.status ?? 'network'}). Check that it is inside the sessions folder and the name is exactly ${name}.`);
      html = await res.text();
    }
    const doc = new DOMParser().parseFromString(html, 'text/html');
    questions = [...doc.querySelectorAll('#bank li')].map(li => {
      const [text, ...options] = li.textContent.split('|').map(s => s.trim());
      return { text, answer: options[0], options: shuffle([...options]) };
    }).filter(x => x.options.length === 4);
    if (!questions.length) throw new Error(`${name} was found but has no valid questions. Each line must look like: <li>Question | Correct | Wrong | Wrong | Wrong</li> inside <ol id="bank">.`);
    questions = shuffle(questions).slice(0, Math.max(3, Number($('total').value) || 30));
  } catch (e) {
    $('error').textContent = location.protocol === 'file:' ? 'This page is opened as a local file. Please choose the session file in the "Session file" box, or use the GitHub Pages link.' : (e.message || `${name} could not be loaded.`);
    return;
  }
  teams = [...document.querySelectorAll('.name')].map((i, n) => i.value.trim() || 'Team ' + (n + 1));
  $('setup').hidden = true;
  $('game').hidden = false;
  newQuestion();
};

function drawScores() {
  $('scores').replaceChildren(...teams.map((name, i) => {
    const d = document.createElement('div');
    d.className = `score c${i}` + (i === team() ? ' active' : '');
    const b = document.createElement('b');
    b.textContent = scores[i];
    d.append(name, b);
    return d;
  }));
}

function newQuestion() {
  attempt = 0;
  used = new Set();
  const item = questions[q];
  $('count').textContent = `Question ${q + 1}/${questions.length}`;
  const h = $('question');
  h.textContent = item.text;
  h.style.animation = 'none'; h.offsetWidth; h.style.animation = '';
  $('options').replaceChildren(...item.options.map((o, i) => {
    const b = document.createElement('button');
    b.textContent = `${'ABCD'[i]}. ${o}`;
    b.dataset.value = o;
    b.style.animationDelay = i * 0.12 + 's';
    b.onclick = () => answer(b);
    return b;
  }));
  $('msg').textContent = '';
  ready();
}

function ready() {
  clearInterval(timer);
  running = false;
  $('turn').textContent = `${teams[team()]} - next student, please` + (attempt ? ' (pass)' : '');
  $('time').textContent = TIME;
  $('fill').style.width = '100%';
  $('time').classList.remove('hurry');
  $('start').hidden = false;
  $('pass').hidden = false;
  $('next').hidden = true;
  lock(true);
  drawScores();
}

const lock = off => [...$('options').children].forEach(b => b.disabled = off || used.has(b));

$('start').onclick = () => {
  running = true;
  $('start').hidden = true;
  $('msg').textContent = '';
  lock(false);
  const end = Date.now() + TIME * 1000;
  timer = setInterval(() => {
    const left = Math.max(0, (end - Date.now()) / 1000);
    $('time').textContent = Math.ceil(left);
    $('time').classList.toggle('hurry', left <= 10);
    $('fill').style.width = left / TIME * 100 + '%';
    if (!left) passOn('Time is up!');
  }, 100);
};

function answer(b) {
  if (!running) return;
  if (b.dataset.value === questions[q].answer) {
    const pts = Number($(attempt ? 'bonus' : 'full').value);
    scores[team()] += pts;
    confetti(60);
    beep(523, 784);
    finish(`Correct answer! ${teams[team()]} +${pts}`);
  } else {
    const neg = Math.abs(Number($('neg').value));
    scores[team()] -= neg;
    beep(220, 147);
    used.add(b);
    b.classList.add('wrong');
    const text = `Wrong answer! ${teams[team()]} -${neg}`;
    $('passWrong').checked ? passOn(text) : finish(text);
  }
}

function passOn(text) {
  clearInterval(timer);
  if (attempt === 2) return finish(text + ' All three teams have had a chance.');
  attempt++;
  $('msg').textContent = text + ' The question is passed.';
  ready();
}

function finish(text) {
  clearInterval(timer);
  running = false;
  drawScores();
  lock(true);
  [...$('options').children].find(b => b.dataset.value === questions[q].answer).classList.add('right');
  $('msg').textContent = text;
  $('start').hidden = $('pass').hidden = true;
  $('next').hidden = false;
  $('next').textContent = q === questions.length - 1 ? 'See final score' : 'Next question';
}

$('pass').onclick = () => passOn(`${teams[team()]} passed the question.`);
$('next').onclick = () => ++q < questions.length ? newQuestion() : showResult();
$('end').onclick = showResult;

function showResult() {
  clearInterval(timer);
  $('game').hidden = true;
  $('result').hidden = false;
  confetti(200);
  beep(659, 1047);
  const top = Math.max(...scores);
  const winners = teams.filter((_, i) => scores[i] === top);
  $('winner').textContent = winners.length > 1 ? `Tie: ${winners.join(' and ')}` : `🏆 ${winners[0]} wins!`;
  $('ranking').replaceChildren(...teams.map((n, i) => [n, scores[i]]).sort((a, b) => b[1] - a[1]).map(([n, s]) => {
    const li = document.createElement('li');
    li.textContent = `${n}: ${s} points`;
    return li;
  }));
}

function confetti(n) {
  for (let i = 0; i < n; i++) {
    const c = document.createElement('i');
    c.className = 'confetti';
    c.style.cssText = `left:${Math.random() * 100}vw;background:hsl(${Math.random() * 360} 90% 65%);animation-delay:${Math.random() * .6}s`;
    document.body.append(c);
    setTimeout(() => c.remove(), 3200);
  }
}
let audio;
function beep(...notes) {
  audio ||= new AudioContext();
  notes.forEach((f, i) => {
    const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * .15;
    o.frequency.value = f;
    g.gain.setValueAtTime(.15, t);
    g.gain.exponentialRampToValueAtTime(.001, t + .25);
    o.connect(g).connect(audio.destination);
    o.start(t);
    o.stop(t + .25);
  });
}

// Show only the sessions whose files exist in the sessions folder
(async () => {
  if (location.protocol === 'file:') return;
  const opts = [...$('session').options];
  await Promise.all(opts.map(async o => {
    try {
      const r = await fetch(`sessions/session${String(o.value).padStart(2, '0')}.html`);
      if (!r.ok) throw 0;
      const t = new DOMParser().parseFromString(await r.text(), 'text/html').title;
      if (t) o.text = t;
    } catch { o.disabled = true; o.text += ' (coming soon)'; }
  }));
  const first = opts.find(o => !o.disabled);
  if (first) first.selected = true;
})();

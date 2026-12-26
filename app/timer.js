'use strict';
// The focus timer and the reminders.
/* ---------- timer: one full turn is 60 minutes ---------- */
let timer = ls.get(TK) || { left: 900, run: false },
  ac = null;
const saveT = () => ls.set(TK, timer),
  left = () => (timer.run ? Math.max(0, Math.ceil((timer.end - Date.now()) / 1000)) : timer.left);
const pt = (r, m) => {
  const a = (m / 60) * 2 * Math.PI;
  return [150 + r * Math.sin(a), 150 - r * Math.cos(a)];
};
const FACE =
  '<circle cx="150" cy="150" r="147" class="d0"/><circle cx="150" cy="150" r="132" fill="#fff"/>' +
  Array.from({ length: 12 }, (_, i) => {
    const p = pt(115, i * 5);
    return `<text x="${p[0]}" y="${p[1]}">${i * 5}</text>`;
  }).join('') +
  '<path id="wedge" class="d1"/><circle cx="150" cy="150" r="15" class="d2"/>';
function drawT(b) {
  const s = left();
  document.title = timer.run ? tr('{0} min left', Math.ceil(s / 60)) : 'Lumi';
  if (!$('wedge')) return;
  const m = Math.min(s / 60, 59.999),
    e = pt(95, m);
  $('wedge').setAttribute('d', s ? `M150 150L150 55A95 95 0 ${m > 30 ? 1 : 0} 1 ${e[0]} ${e[1]}Z` : '');
  $('left').textContent = s ? Math.floor(s / 60) + ':' + pad(s % 60) : tr('Time’s up');
  if (b) {
    const m = $('tbtns').contains(document.activeElement) && marked(document.activeElement);
    $('tbtns').innerHTML =
      `<span class="sm">${tr('Timer:')}</span>` +
      btn('tgo', '', timer.run ? tr('Pause') : s ? tr('Start') : tr('5 more')) +
      (timer.run
        ? btn('tmore', '', tr('Add 5')) + btn('tset', 15, tr('Reset'))
        : [5, 15, 25, 45]
            .map(x => btn('tset', x, x, '', `aria-label="${tr('{0} minutes', x)}" aria-pressed="${s === x * 60}"`))
            .join(''));
    if (m) refocus(m);
  }
}
function beepInit() {
  try {
    ac = ac || new AudioContext();
    ac.resume();
  } catch {}
}
function beep() {
  beepInit();
  if (!ac) return;
  [523, 659, 784].forEach((f, i) => {
    const o = ac.createOscillator(),
      g = ac.createGain(),
      t = ac.currentTime + i * 0.28;
    o.frequency.value = f;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.16, t + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    o.connect(g).connect(ac.destination);
    o.start(t);
    o.stop(t + 0.75);
  });
}
let drag = false;
const turn = e => {
  const r = $('dial').getBoundingClientRect(),
    x = e.clientX - r.left - r.width / 2,
    y = e.clientY - r.top - r.height / 2;
  A.tset(Math.round(((Math.atan2(x, -y) / (2 * Math.PI) + 1) % 1) * 12) * 5 || 60);
};
document.addEventListener('pointerdown', e => {
  if (e.target.closest('#dial') && !timer.run) {
    drag = true;
    turn(e);
  }
});
document.addEventListener('pointermove', e => {
  if (drag && $('dial')) turn(e);
});
for (const n of ['pointerup', 'pointercancel']) document.addEventListener(n, () => (drag = false));
// Asleep or switched off when something began: one message says what it was, back to yesterday. The rest of the page waits without a word.
function caughtUp(was, now) {
  const L = [add(today(), -1), today()].flatMap(d => {
    const ticked = dd(d).ev;
    return on(d).filter(e => {
      if (!e.time || ticked.includes(e.id) || rung.has([e.id, d, e.time, 'soon'].join('|'))) return false;
      const at = dt(d);
      at.setHours(...e.time.split(':'));
      return at > was && at <= now;
    });
  });
  const time = e => (e.on === today() ? '' : near(e.on).toLowerCase() + ', ') + e.time;
  if (L.length) api.notify(tr('Meanwhile, this was on'), L.map(e => `${e.text} (${time(e)})`).join(', '));
}
// It was time to get ready during the sleep, and the thing itself is still ahead: that is worth saying late.
// In the last ten minutes the usual reminder does it.
const lateReady = (was, now) =>
  upcoming(dates(), new Date(was), (now - was) / 36e5, tr).filter(r => {
    const [, d, t, kind] = r.key.split('|'),
      at = dt(d);
    at.setHours(...t.split(':'));
    return kind === 'ready' && at - now > 6e5;
  });
const rung = new Set(ls.get('lumi-rung') || []);
let last = ls.get('lumi-last') || 0; // when the reminders were looked at, also before the computer was switched off
function remind() {
  if (!ready) return;
  const now = new Date(),
    was = last;
  ls.set('lumi-last', (last = +now));
  if (!set_().ring) return;
  const slept = was && now - was > 3e5;
  if (slept) caughtUp(was, now);
  const L = [...(slept ? lateReady(was, now) : []), ...reminders(dates(), now, tr)].filter(
    r => !dd(r.key.split('|')[1]).ev.includes(r.key.split('|')[0]),
  );
  if (now.getHours() >= 9)
    for (const b of due().filter(b => b.day === today()))
      L.push({ key: b.id + '|' + b.day + '|bill', title: tr('{0} is due today', b.text), body: cash(b.amount) });
  for (const r of L)
    if (!rung.has(r.key)) {
      rung.add(r.key);
      ls.set('lumi-rung', [...rung].slice(-300));
      api.notify(r.title, r.body);
    }
}
// the phone gets the next three days in advance; ticking off, moving or deleting something takes its reminder back
let phoneT,
  phoneErr = '';
const phoneSoon = () => {
  clearTimeout(phoneT);
  phoneT = setTimeout(phoneSync, 800);
};
async function phoneSync() {
  if (!ready || !pref.phoneTopic) return;
  const now = new Date(),
    L = !set_().ring
      ? []
      : upcoming(dates(), now, 71, tr).filter(r => !dd(r.key.split('|')[1]).ev.includes(r.key.split('|')[0]));
  if (set_().ring)
    for (const b of due()) {
      const at = dt(b.day);
      at.setHours(9, 0);
      if ((at > now || b.day === today()) && at - now < 71 * 36e5)
        L.push({
          key: b.id + '|' + b.day + '|bill',
          title: tr('{0} is due today', b.text),
          body: cash(b.amount),
          at: +at,
        });
    }
  let e;
  try {
    e = await api.phoneSync(L.sort((a, b) => a.at - b.at));
  } catch {
    e = 'failed';
  }
  if (!!e !== !!phoneErr) {
    phoneErr = e;
    if (tab === 'setup') render();
  }
}
let lm = new Date().getMinutes(),
  ld = today();
setInterval(() => {
  if (timer.run) {
    if (left() <= 0) {
      timer = { left: 0, run: false };
      saveT();
      drawT(true);
      beep();
      toast(tr('Time’s up. Stop, stretch, or take 5 more.'));
      if (!document.hasFocus()) api.notify(tr('Time’s up'), tr('Stop, stretch, or take 5 more.'));
    } else drawT();
  }
  const n = new Date().getMinutes();
  if (n !== lm) {
    lm = n;
    remind();
    phoneSync();
    const d = today();
    if (d !== ld) {
      if (cur === ld) cur = d;
      if (mon === ld.slice(0, 7)) mon = d.slice(0, 7);
      if (yv === +ld.slice(0, 4)) yv = YEAR();
      ld = d;
      if (ready) render();
    } else if (tab === 'today' && ready) render();
  }
}, 1000);

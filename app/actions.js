'use strict';
// What happens on a click, a key or Enter.
/* ---------- actions ---------- */
function capture(day) {
  const t = $('capText').value.trim();
  if (!t) return $('capText').focus();
  clr('capText');
  const p = read(t, today());
  if (p.rel) return put(made(p), tr('Added for {0}', when(p.day, p.time)));
  put(
    [[newId('task'), { k: 'task', text: t, day, min: 15, star: 0, steps: [], done: false, at0: Date.now() }]],
    day ? tr('On today’s list') : tr('Saved. You can forget it now.'),
  );
}
function go(v) {
  tab = v;
  skip = 0;
  find = '';
  if (location.hash.slice(1) !== v) location.hash = v;
  render(true);
  scrollTo(0, 0);
}
const day = (d, f, m) => {
  const x = dd(d);
  f(x);
  put([['day-' + d, x]], m);
};
const read = (t, d) => parse(t, d, new Date(), lang.now() === 'de'),
  when = (d, t) => [(d !== today() || !t) && near(d), t].filter(Boolean).join(', ');
const times = p => p.times.filter(Boolean).join(', ');
const made = p => {
  const at0 = Date.now(),
    task = { k: 'task', text: p.text, min: 15, star: 0, steps: [], done: false },
    event = { k: 'event', text: p.text, prep: 0, rep: p.rep },
    days = p.days.length ? p.days : [''];
  const L =
    p.rep && p.days.length > 1 // one entry with several weekdays
      ? p.times.map(time => ({ ...event, day: p.day, time, wd: p.days.map(weekday).sort() }))
      : p.time || p.rep
        ? days.flatMap(day => p.times.map(time => ({ ...event, day, time })))
        : days.map(day => ({ ...task, day }));
  return L.map((x, i) => [newId(x.k), { ...x, at0: at0 + i }]);
};
const A = {
  async zoom(z) {
    pref = await api.prefs({ zoom: Math.min(2, Math.max(0.6, Math.round(z * 10) / 10)) });
    if (tab === 'setup') render();
  },
  sortIt() {
    const L = $('dump')
      .value.split('\n')
      .map(x => x.trim())
      .filter(Boolean);
    if (!L.length) return $('dump').focus();
    const P = L.map(x => read(x, today())),
      a = P.flatMap(made),
      odd = P.filter(p => p.unsure).map(p => (p.text.length > 40 ? p.text.slice(0, 40).trim() + '…' : p.text)),
      e = a.filter(x => x[1].k === 'event').length,
      t = a.length - e;
    clr('dump');
    const w = P.filter(p => p.day)
      .slice(0, 3)
      .map(p => p.text + ': ' + when(p.day, times(p)))
      .join(' · ');
    put(
      a,
      tr(
        'Sorted: {0}',
        [e && tr(e > 1 ? '{0} dates' : '{0} date', e), t && tr(t > 1 ? '{0} to-dos' : '{0} to-do', t)]
          .filter(Boolean)
          .join(', '),
      ) +
        (w ? ' · ' + w : '') +
        (odd.length
          ? '. ' +
            tr(
              'Not sure when: “{0}”. It went to Thoughts as you wrote it.',
              odd[0] + (odd.length > 1 ? ' +' + (odd.length - 1) : ''),
            )
          : ''),
    );
  },
  wat(n) {
    day(cur, x => (x.water = Math.max(0, x.water + +n)));
  },
  mov(n) {
    day(cur, x => (x.move = Math.max(0, x.move + +n)));
  },
  slp(n) {
    day(cur, x => {
      const v = x.sleep === '' ? 7 : Math.min(SLEEP, Math.max(0, +x.sleep + +n));
      x.sleep = v || '';
    });
  },
  evt(id) {
    day(cur, x => (x.ev = x.ev.includes(id) ? x.ev.filter(y => y !== id) : [...x.ev, id]));
  },
  slip(id) {
    const x = S.get(id);
    put(
      [patch(id, { best: Math.max(+x.best || 0, diff(x.day, today())), day: today() })],
      tr('Fresh start. Your best number is safe'),
    );
  },
  low1(a) {
    openEd('task', null, { text: '', day: today(), min: 5, star: 1 });
    $('f_text').placeholder = tr('Five minutes for {0}', tr(a));
  },
  map(id) {
    mapId = id;
    nodeId = 'r';
    render(true);
  },
  bub(v) {
    [mapId, nodeId] = v.split('|');
    go('maps');
  },
  maps() {
    mapId = null;
    render(true);
  },
  node(i) {
    nodeId = i;
    render(true);
  },
  nodeDo(i) {
    const n = S.get(mapId).nodes.find(x => x.i === i);
    put(
      [
        [
          newId('task'),
          { k: 'task', text: n.t, day: today(), min: 15, star: 0, steps: [], done: false, at0: Date.now() },
        ],
      ],
      tr('On today’s list'),
    );
  },
  nodeDel(i) {
    const m = doc(mapId),
      gone = new Set([i]);
    nodeId = m.nodes.find(x => x.i === i).p;
    for (let n = -1; n !== gone.size;) {
      n = gone.size;
      for (const x of m.nodes) if (gone.has(x.p)) gone.add(x.i);
    }
    m.nodes = m.nodes.filter(x => !gone.has(x.i));
    put([[mapId, m]], gone.size > 1 ? tr('{0} bubbles removed', gone.size) : tr('Bubble removed'));
  },
  look(v) {
    put([['settings', { ...set_(), k: 'settings', look: v }]]);
  },
  ring() {
    const s = set_();
    put([['settings', { ...s, k: 'settings', ring: !s.ring }]]);
  },
  async ptray() {
    pref = await api.prefs({ tray: !pref.tray });
    render(true);
  },
  async pauto() {
    pref = await api.prefs({ autostart: !pref.autostart });
    render(true);
  },
  async pnews() {
    pref = await api.prefs({ news: !pref.news });
    render(true);
  },
  newsGo() {
    go('setup');
    $('upd').scrollIntoView({ block: 'center' });
  },
  async newsLook() {
    const b = document.querySelector('[data-a=newsLook]');
    b.disabled = true;
    b.textContent = tr('Checking…');
    showNews(await api.update('look'));
  },
  async newsLoad() {
    showNews(await api.update('load'));
  },
  newsStop() {
    api.update('stop');
  },
  async newsRun() {
    document.querySelector('[data-a=newsRun]').disabled = true; // checking the file takes a moment
    showNews(await api.update('install'));
  },
  async phone() {
    pref = await api.prefs({ phone: !pref.phone });
    render(true);
    await phoneSync();
  },
  async phoneHide() {
    pref = await api.prefs({ phoneHide: !pref.phoneHide });
    render(true);
    await phoneSync();
  },
  async phoneNew() {
    if (
      !(await ask(
        tr('Get a new code?'),
        tr(
          'The old one stops working: waiting reminders are taken back from it. Then type the new code into ntfy on your phone.',
        ),
        tr('New code'),
      ))
    )
      return;
    pref = await api.prefs({ phoneNew: true });
    render(true);
    toast(tr('New code made'));
    await phoneSync();
  },
  async phoneCopy() {
    await api.copy(pref.phoneTopic);
    toast(tr('Code copied'));
  },
  async phoneTest() {
    const e = await api.phoneTest();
    toast(
      e
        ? tr('That didn’t go through. Check your internet connection and try again.')
        : tr('Sent. It should reach your phone in a few seconds.'),
    );
  },
  ping() {
    api.notify(tr('Hello from Lumi'), tr('Reminders work. That’s all.'));
  },
  fold_() {
    api.folder();
  },
  async expo() {
    try {
      if (await api.export(Object.fromEntries(S))) toast(tr('Backup saved'));
    } catch {
      toast(tr('The backup could not be saved'));
    }
  },
  async impo() {
    let x;
    try {
      x = await api.import();
    } catch {
      return toast(tr('That file is not a Lumi backup'));
    }
    if (!x) return;
    const c = checker.check(x);
    x = c.data;
    if (!Object.keys(x).length) return toast(tr('That file is not a Lumi backup'));
    const count = m => [...m].filter(d => K[d.k]).length;
    if (
      !(await ask(
        tr('Replace everything with this backup?'),
        tr(
          'Now you have {0} entries, the backup has {1}. What you have now is saved to the backups folder first.',
          count(S.values()),
          count(Object.values(x)),
        ),
        tr('Replace'),
      ))
    )
      return;
    flush();
    try {
      await api.beforeRestore(Object.fromEntries(S));
    } catch {
      return toast(tr('The backup could not be saved'));
    }
    put(
      [...[...S.keys()].filter(k => !Object.hasOwn(x, k)).map(k => [k, null]), ...Object.entries(x)],
      [tr('Backup opened'), mended(c)].filter(Boolean).join('. '),
    );
  },
  yv(n) {
    yv = Math.min(2100, Math.max(2000, yv + +n));
    render(true);
  },
  moneyMore() {
    moneyN += 100;
    render(true);
  },
  go(v) {
    if (v === 'today') cur = today();
    if (v === 'year') yv = YEAR();
    if (v === 'money') moneyN = 100;
    if (v === 'maps') mapId = null;
    if (v === tab && v === 'calendar') mon = today().slice(0, 7);
    if (v === 'week') cur = today();
    go(v);
  },
  sub(k) {
    sub[tab] = k;
    render(true);
  },
  bills() {
    sub.money = 'b';
    go('money');
  },
  dayTo(d) {
    cur = d;
    go('today');
  },
  dayW(d) {
    cur = d;
    render(true);
  },
  wk(n) {
    cur = add(cur, +n);
    render(true);
  },
  mo(n) {
    const d = dt(mon + '-01');
    d.setMonth(d.getMonth() + +n);
    mon = iso(d).slice(0, 7);
    render(true);
  },
  moTo(m) {
    mon = m;
    year = false;
    render(true);
    scrollTo(0, 0);
  },
  yr(v) {
    year = !!v;
    render(true);
  },
  energy(e) {
    skip = 0;
    showAll = false;
    day(cur, x => (x.energy = e));
  },
  showAll() {
    showAll = true;
    render(true);
  },
  water(v) {
    const [d, n] = v.split('|');
    day(d, x => (x.water = x.water === +n ? +n - 1 : +n));
  },
  mood(v) {
    const [m, d] = v.split('|');
    day(d, x => (x.mood = x.mood === m ? '' : m));
  },
  hab(v) {
    const [h, d] = v.split('|');
    day(d, x => (x.h = x.h.includes(h) ? x.h.filter(y => y !== h) : [...x.h, h]));
  },
  tick(id) {
    const t = S.get(id);
    skip = 0;
    put(
      [patch(id, t.done ? { done: false, doneDay: '' } : { done: true, doneDay: tab === 'today' ? cur : today() })],
      t.done ? tr('Back on the list') : tr('Done. That counts.'),
    );
  },
  step(id) {
    const t = doc(id),
      s = t.steps.find(s => !s.d);
    if (s) s.d = true;
    put([[id, t]], tr('One step closer'));
  },
  gstep(v) {
    const [id, i] = v.split('|'),
      g = doc(id);
    g.steps[+i].d = !g.steps[+i].d;
    put([[id, g]]);
  },
  gtoday(id) {
    const s = S.get(id).steps.find(x => !x.d);
    if (s)
      put(
        [
          [
            newId('task'),
            { k: 'task', text: s.t, day: today(), min: 15, star: 1, steps: [], done: false, at0: Date.now() },
          ],
        ],
        tr('On today’s list'),
      );
  },
  rstep(v) {
    const [id, i] = v.split('|'),
      r = { id, ...S.get(id) },
      k = rkey(r, today()),
      x = doc(k, { k: 'rt', d: {} }),
      t = skeys(r)[+i],
      a = x.d[id] || [];
    x.d[id] = a.includes(t) ? a.filter(y => y !== t) : [...a, t];
    put([[k, x]]);
  },
  starter() {
    const s = a => a.map(t => ({ t, d: false }));
    put(
      [
        [
          newId('routine'),
          {
            k: 'routine',
            text: tr('Morning'),
            when: 'd',
            at0: Date.now(),
            steps: s([
              tr('Big glass of water'),
              tr('Meds, if you take them'),
              tr('Wash face, brush teeth'),
              tr('Get dressed'),
              tr('Look at Today'),
            ]),
          },
        ],
        [
          newId('routine'),
          {
            k: 'routine',
            text: tr('Evening'),
            when: 'd',
            at0: Date.now() + 1,
            steps: s([
              tr('Tidy for ten minutes'),
              tr('Pick one thing for tomorrow'),
              tr('Phone on the charger'),
              tr('Brush teeth'),
            ]),
          },
        ],
      ],
      tr('Two routines added'),
    );
  },
  skip() {
    skip++;
    render(true);
  },
  pick() {
    const p = all('task').filter(t => !t.done && !t.day),
      u = p.filter(t => !t.someday),
      l = u.length ? u : p,
      t = l[Math.floor(Math.random() * l.length)];
    if (t) put([patch(t.id, { day: cur < today() ? today() : cur, someday: false })], tr('Picked. Decision made.'));
  },
  toDay(x) {
    const [id, d] = x.split('|');
    put(
      [patch(id, { day: d, someday: false })],
      tr('Moved to {0}', Math.abs(diff(today(), d)) < 2 ? near(d).toLowerCase() : near(d)),
    );
  },
  some(id) {
    put([patch(id, { day: '', someday: true })], tr('Parked in someday'));
  },
  drop(id) {
    put([[id, null]], tr('Let go'));
  },
  oldIn() {
    const r = today();
    put(
      all('task')
        .filter(t => !t.done && t.day && t.day < r)
        .map(t => patch(t.id, { day: '', someday: false })),
      tr('Moved to thoughts'),
    );
  },
  paid(id) {
    const b = S.get(id);
    put(
      [
        patch(id, b.rep ? { day: nextDue(b) } : { done: true, doneDay: today() }),
        [
          newId('money'),
          {
            k: 'money',
            text: b.text,
            amount: b.amount || 0,
            dir: 'out',
            day: today(),
            cat: { bill: tr('Bills'), sub: tr('Subscriptions'), buy: tr('Shopping') }[b.type] || tr('Bills'),
            at0: Date.now(),
          },
        ],
      ],
      tr('Paid, and added to spending'),
    );
  },
  pg(v) {
    const [id, n] = v.split('|'),
      b = S.get(id),
      a = (+b.at || 0) + +n;
    put([patch(id, { at: +b.pages ? Math.min(a, +b.pages) : a })], tr('Nice reading'));
  },
  bdone(id) {
    put([patch(id, { status: 'done', at: S.get(id).pages || S.get(id).at || '' })], tr('Finished a book!'));
  },
  stage(id) {
    put([patch(id, { stage: STAGES[STAGES.indexOf(S.get(id).stage) + 1] })], tr('Moved along'));
  },
  edit(x) {
    const [id, d] = x.split('|'),
      r = S.get(id);
    if (r) openEd(r.k, id, {}, null, d);
  },
  delOne() {
    const { id, on } = ed;
    ed.kept = true;
    $('dlg').close();
    put([patch(id, { ex: [...(S.get(id).ex || []), on] })], tr('Only that one was deleted'));
  },
  new(v) {
    const [k, d, t] = v.split('|');
    openEd(k, null, { day: d || '', ...(t && { type: t, status: t }) });
  },
  close() {
    $('dlg').close();
  },
  delEd() {
    const id = ed.id;
    ed.kept = true;
    $('dlg').close();
    put([[id, null]], tr('Deleted'));
  },
  undo() {
    if (undo) {
      const u = undo;
      undo = null;
      $('toast').hidden = true;
      typeof u === 'function' ? u() : put(u);
    }
  },
  retry() {
    save();
  },
  capToday() {
    capture(today());
  },
  unfind() {
    find = '';
    render(true);
  },
  fold(k) {
    const s = set_();
    s.k = 'settings';
    s.off = s.off.includes(k) ? s.off.filter(x => x !== k) : [...s.off, k];
    put([['settings', s]]);
  },
  pat(k) {
    openFold(k);
  },
  fpat(i) {
    fe.p = +i;
    delete fe.f.t;
    drawFold();
  },
  fown(i) {
    fe.f.t = +i;
    drawFold();
  },
  fclose() {
    $('fdlg').close();
  },
  freset() {
    const s = set_(),
      id = fe.id,
      pt = { ...s.pat },
      fo = { ...s.fold };
    delete pt[id];
    delete fo[id];
    $('fdlg').close();
    put([['settings', { ...s, k: 'settings', pat: pt, fold: fo }]], tr('Back to the original look'));
  },
  foldsGo() {
    go('setup');
    $('folds').scrollIntoView({ block: 'center' });
  },
  shape(v) {
    put([['settings', { ...set_(), k: 'settings', shape: v }]]);
  },
  async lang(v) {
    pref = await api.prefs({ lang: v });
    $('toast').hidden = true;
    $('toast').firstChild.textContent = '';
    speak();
    render(true);
    phoneSync();
  },
  tset(m) {
    timer = { left: m * 60, run: false };
    saveT();
    drawT(true);
  },
  tgo() {
    beepInit();
    if (timer.left <= 0) timer.left = 300;
    timer = timer.run ? { left: left(), run: false } : { end: Date.now() + timer.left * 1000, run: true };
    saveT();
    drawT(true);
  },
  tmore() {
    beepInit();
    timer = { end: Date.now() + (left() + 300) * 1000, run: true };
    saveT();
    drawT(true);
  },
};
const ABOUT = new Set('tick step gstep gtoday rstep paid pg bdone stage toDay some slip map'.split(' ')), // about one saved thing
  ONCE = new Set(
    'tick step gtoday paid bdone stage toDay some drop slip oldIn pick sortIt nodeDo nodeDel delEd delOne starter capToday'.split(
      ' ',
    ),
  );
document.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b || !ready) return;
  const a = b.dataset.a,
    id = b.dataset.id;
  // The second half of a double click would pay twice, or hit the next line that has just moved up.
  if (e.detail > 1 && ONCE.has(a)) return e.preventDefault();
  if (ABOUT.has(a) && !S.has(id.split('|')[0])) {
    e.preventDefault();
    return render(true); // already gone, the page was a moment behind
  }
  A[a](id);
});
// a held Enter presses a button over and over, and the next line is already under it
document.addEventListener('keydown', e => {
  if (e.repeat && e.key === 'Enter' && ONCE.has(e.target.dataset?.a)) e.preventDefault();
});
document.addEventListener('submit', e => {
  if (e.target.id === 'cap') {
    e.preventDefault();
    capture('');
  }
  if (e.target.id === 'quick') {
    e.preventDefault();
    const t = $('quickT').value.trim();
    if (t) {
      clr('quickT');
      const p = read(t, cur);
      p.unsure
        ? put(made(p), tr('I’m not sure when you mean, so it went to Thoughts as you wrote it.'))
        : put(
            made(p).map(([i, d]) => [i, { ...d, day: d.day || cur }]),
            p.time || p.day ? tr('Added for {0}', when(p.day || cur, times(p))) : tr('Added'),
          );
    }
  }
  if (e.target.id === 'branch') {
    e.preventDefault();
    const t = $('branchT').value.trim();
    if (t) {
      clr('branchT');
      const m = doc(mapId);
      m.nodes = [...(m.nodes || []), { i: newId('n'), p: nodeId, t }];
      put([[mapId, m]]);
      $('branchT').focus();
    }
  }
  if (e.target.id === 'findF') {
    e.preventDefault();
    find = $('find').value.trim();
    render(true);
  }
});
// a weekly event starts on its own weekday; more can be ticked next to it
function weekdays() {
  const w = $('f_wd');
  if (!w) return;
  const L = [...w.querySelectorAll('input')],
    on_ = L.filter(x => x.checked);
  w.hidden = !['w', 'b'].includes($('f_rep').value);
  if ($('f_day').value && on_.length < 2) L.forEach((x, i) => (x.checked = i === weekday($('f_day').value)));
}
/* a question before something big; answers true or false */
function ask(h, p, yes) {
  $('askH').textContent = h;
  $('askP').textContent = p;
  $('askY').textContent = yes;
  const d = $('ask');
  d.returnValue = '';
  d.showModal();
  return new Promise(r => d.addEventListener('close', () => r(d.returnValue === 'yes'), { once: true }));
}
document.addEventListener('change', e => {
  if (e.target.id === 'f_photo') return photo(e);
  if (e.target.id === 'f_rep' || e.target.id === 'f_day') weekdays();
  if (!e.target.dataset.f || !ready) return;
  clearTimeout(liveT);
  live = null;
  put([field(e.target)]);
});
let upT; // a new press waits for its own release, or the redraw takes the button away under it
document.addEventListener(
  'pointerdown',
  () => {
    clearTimeout(upT);
    held = true;
  },
  true,
);
for (const n of ['pointerup', 'pointercancel'])
  document.addEventListener(
    n,
    () => {
      clearTimeout(upT);
      upT = setTimeout(() => {
        held = false;
        if (stale) render();
      }, 60);
    },
    true,
  );
document.addEventListener('focusout', () =>
  setTimeout(() => {
    if (stale) render();
  }, 60),
);
document.addEventListener('keydown', e => {
  if (!e.ctrlKey || e.altKey || !ready) return;
  const z =
    e.key === '+' || e.key === '='
      ? (pref.zoom || 1) + 0.1
      : e.key === '-'
        ? (pref.zoom || 1) - 0.1
        : e.key === '0'
          ? 1
          : 0;
  if (z) {
    e.preventDefault();
    A.zoom(z);
  }
});
let zw = 0;
addEventListener(
  'wheel',
  e => {
    if (!e.ctrlKey || !ready) return;
    e.preventDefault();
    if (Date.now() - zw > 80) {
      zw = Date.now();
      A.zoom((pref.zoom || 1) - Math.sign(e.deltaY) * 0.1);
    }
  },
  { passive: false },
);
document.addEventListener('keydown', e => {
  if (!e.ctrlKey || e.altKey || e.shiftKey || $('ask').open || $('dlg').open || $('fdlg').open || !ready) return;
  const p = { 1: 'today', 2: 'week', 3: 'calendar', 4: 'thoughts', 5: 'year', 6: 'maps' }[e.key];
  if (p) {
    e.preventDefault();
    A.go(p);
  } else if (e.key === 'k') {
    e.preventDefault();
    $('capText').focus();
  } else if (e.key === 'f') {
    e.preventDefault();
    A.go('thoughts');
    $('find').focus();
  }
});
addEventListener('hashchange', () => {
  const h = location.hash.slice(1);
  if (PAGES.includes(h) && h !== tab) {
    tab = h;
    render(true);
  }
});

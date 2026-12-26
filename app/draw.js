'use strict';
// Keeps what is being typed, and puts the page on the screen.
/* ---------- typing is kept as it happens: nothing waits for a click elsewhere or a clean exit ---------- */
const DR = { dump: '', quickT: '', branchT: '', capText: '', ...ls.get('lumi-drafts') },
  draft = (i, v) => {
    DR[i] = v;
    ls.set('lumi-drafts', DR);
  },
  clr = i => {
    $(i).value = '';
    draft(i, '');
  };
let liveT,
  live = null;
function field(e) {
  const [id, k] = e.dataset.f.split('|');
  let v = e.value.trim(),
    d;
  if (id === 'settings') {
    d = { ...set_(), k: 'settings' };
    if (k === 'water') v = Math.min(16, Math.max(1, Math.round(+v) || 8));
    if (k === 'move') v = Math.min(300, Math.max(5, Math.round(+v) || 30));
  } else if (id === 'wheel') {
    d = doc('wheel', { k: 'wheel', v: {} });
    d.v[k] = +v;
    return [id, d];
  } else
    d = id.startsWith('day')
      ? dd(id.slice(4))
      : doc(id, id.startsWith('week') ? { k: 'week', win: '' } : { k: 'month', goals: '', refl: '' });
  d[k] = v;
  return [id, d];
}
function flush() {
  clearTimeout(liveT);
  if (!live) return;
  const [id, d] = field(live);
  live = null;
  S.set(id, d);
  stale = true;
  save();
}
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id in DR) draft(t.id, t.value);
  if (t.closest('#dlg') && ed) {
    clearTimeout(ed.t);
    const me = ed;
    me.t = setTimeout(() => {
      if (ed === me && $('dlg').open) ls.set('lumi-form', { kind: me.kind, id: me.id, v: vals() });
    }, 300);
  }
  if (ready && t.dataset.f && t.matches('textarea,input:not([type]),input[type=text]')) {
    live = t;
    clearTimeout(liveT);
    liveT = setTimeout(flush, 500);
  }
});
addEventListener('beforeunload', () => {
  if (!ready) return;
  flush();
  api.saveNow(Object.fromEntries(S));
});
addEventListener('blur', () => {
  held = false;
  flush();
});

/* ---------- render ---------- */
// For the keyboard: a button is made new whenever the page is drawn, so the focus moves to the same one again,
// or to the next one of its kind when it is gone.
const alike = a => [...document.querySelectorAll('[data-a]')].filter(x => x.dataset.a === a && !x.closest('dialog'));
const marked = e =>
  e?.dataset?.a && document.body.contains(e) && !e.closest('dialog')
    ? { a: e.dataset.a, id: e.dataset.id || '', at: alike(e.dataset.a).indexOf(e) }
    : null;
function refocus(m) {
  const L = alike(m.a);
  (L.find(x => (x.dataset.id || '') === m.id) || L[Math.min(m.at, L.length - 1)] || $('view')).focus({
    preventScroll: true,
  });
  if (document.activeElement === document.body) $('view').focus({ preventScroll: true });
}
let painted = '';
function paint(s) {
  const l = { look: s.look, mbg: s.mbg, mhot: s.mhot },
    k = JSON.stringify(l);
  document.documentElement.dataset.shape = s.shape;
  if (k === painted) return;
  painted = k;
  api.theme({ ...themes.apply(document.documentElement, l), s: l });
}
function speak() {
  lang.set(pref.lang);
  document.documentElement.lang = lang.now();
  for (const e of document.querySelectorAll('[data-t]')) {
    const t = e.dataset.t;
    if (e.matches('input')) {
      e.placeholder = tr(t);
      e.setAttribute('aria-label', tr(e.dataset.l || t));
    } else if (e.matches('aside')) e.setAttribute('aria-label', tr(t));
    else e.textContent = tr(t);
  }
}
const typing = () => {
  const e = document.activeElement;
  return (
    $('view').contains(e) &&
    e.matches('input:not([type=checkbox]):not([type=range]):not([type=color]),textarea,select') &&
    !['dump', 'quickT', 'branchT'].includes(e.id)
  );
};
function render(force) {
  flush();
  if (!force && (held || typing())) {
    stale = true;
    return;
  }
  stale = false;
  const e = document.activeElement,
    button = marked(e),
    key = !button && e?.id && $('view').contains(e) ? '#' + e.id : null,
    at = key && e.id in DR ? e.selectionStart : 0;
  const s = set_();
  paint(s);
  const n = all('task').filter(t => !t.done && !t.day && !t.someday).length,
    c = k => (tab === k ? 'aria-current="page"' : '');
  const nav = (k, t) => `<button data-a="go" data-id="${k}" ${c(k)} title="${esc(t)}">${ico(k)}${t}</button>`;
  $('side').innerHTML =
    `<b>${esc(s.title || 'Lumi')}</b><button data-a="newsGo" class="go news" ${newsPill() ? '' : 'hidden'}>${esc(newsPill())}</button>${nav('today', tr('Today'))}${nav('week', tr('This week'))}${nav('calendar', tr('Calendar'))}${nav('thoughts', tr('Thoughts') + (n ? ` (${n})` : ''))}<span class="h row sb">${tr('My folders')}<button data-a="foldsGo" aria-label="${tr('Change how folders look')}" title="${tr('Change how folders look')}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-5L16 4l4 4L9 19z"/></svg></button></span>${FOLD.filter(
      f => !s.off.includes(f[0]),
    )
      .map(
        ([k]) =>
          `<button data-a="go" data-id="${k}" ${c(k)} title="${tr('Right-click to change its look')}">${foldEl(k)}<span class="ft">${esc(fname(k))}</span></button>`,
      )
      .join('')}<span class="h">${tr('More')}</span>${nav('setup', tr('Settings'))}`;
  const op = [...$('view').querySelectorAll('details[open]')].map(d => d.id);
  let h;
  try {
    h = V[tab]();
  } catch (x) {
    console.error(x);
    h = card(
      tr('This page could not be shown'),
      `<p>${tr('Your data is safe. The other pages still work.')}</p>`,
      btn('fold_', '', tr('Open data folder')),
      'pinkc',
    );
  }
  $('view').innerHTML = h;
  op.forEach(i => {
    if ($(i)) $(i).open = true;
  });
  if ($('dial')) {
    $('dial').innerHTML = FACE;
    drawT(true);
  }
  for (const i of ['dump', 'quickT', 'branchT'])
    if (DR[i] && $(i)) {
      $(i).value = DR[i];
      if (key === '#' + i) $(i).setSelectionRange(at, at);
    }
  if (button) refocus(button);
  else if (key) document.querySelector(key)?.focus({ preventScroll: true });
}
// Only what changed is drawn again, so a download does not get in the way of typing.
function showNews(n) {
  const was = news.step,
    pill = document.querySelector('#side .news'),
    box = $('upd');
  news = n;
  if (pill) {
    pill.hidden = !newsPill();
    if (pill.textContent !== newsPill()) pill.textContent = newsPill();
  }
  if (!box) return;
  if (was === 'load' && n.step === 'load') {
    const b = box.querySelector('[role=progressbar]');
    b.setAttribute('aria-valuenow', n.done);
    b.querySelector('i').style.width = n.done + '%';
    box.querySelector('.num').textContent = n.done + '%';
    return;
  }
  const had = box.contains(document.activeElement);
  box.innerHTML = newsBox();
  if (had) box.querySelector('button').focus({ preventScroll: true });
}

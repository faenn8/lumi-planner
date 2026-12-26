'use strict';
// What each page looks like. Pure drawing: nothing in here changes data.
/* ---------- small pieces ---------- */
let tab = 'today',
  cur = today(),
  mon = today().slice(0, 7),
  year = false,
  sub = {},
  find = '',
  skip = 0,
  showAll = false,
  yv = YEAR(),
  moneyN = 100,
  mapId = null,
  nodeId = 'r',
  held = false,
  stale = false;
const btn = (a, id, t, c = '', x = '') =>
  `<button type="button" data-a="${a}" data-id="${esc(id)}" class="${c}" ${x}>${esc(t)}</button>`;
const head = (tag, h, s = '', r = '') =>
  `<header class="row sb"><div><p class="tag">${tag}</p><h1>${h}</h1>${s ? `<p>${s}</p>` : ''}</div><div class="row">${r}</div></header>`;
const tabsOf = (v, l) =>
  `<div class="row" role="group" aria-label="${tr('Sections')}">${l.map(([k, t]) => btn('sub', k, t, '', `aria-pressed="${(sub[v] || l[0][0]) === k}"`)).join('')}</div>`;
const tickLi = (t, r = '') =>
  `<li class="${t.done ? 'done' : ''}"><input type="checkbox" data-a="tick" data-id="${t.id}" ${t.done ? 'checked' : ''} aria-label="${tr('Done: {0}', esc(t.text))}">${btn('edit', t.id, (t.star && !t.done ? '★ ' : '') + t.text, 'nm')}${r}</li>`;
const li = (t, r = '') => `<li>${btn('edit', t.id, t.text, 'nm')}${r}</li>`;
// something found: a map opens at the bubble that has the words, everything else opens its form
const hit = (h, f) => {
  const n = h.k === 'map' && !plainer(h.text).includes(f) && h.nodes.find(x => plainer(x.t).includes(f)),
    kind = `<span class="pill">${tr(K[h.k][0])}</span>`;
  return h.k === 'map'
    ? `<li>${btn('bub', h.id + '|' + (n ? n.i : 'r'), h.text, 'nm')}${n ? `<span class="sm">${esc(n.t)}</span>` : ''}${kind}</li>`
    : li(h, kind);
};
const dec = n => (+n).toLocaleString(loc()); // 7,5 in Hungarian and German
const list = (a, f, empty) => (a.length ? `<ul>${a.map(f).join('')}</ul>` : `<p class="dim">${empty}</p>`);
const card = (h, body, b = '', c = '') =>
  `<section class="card ${c}"><div class="row sb"><h2>${h}</h2><div class="row">${b}</div></div>${body}</section>`;
const bar = (a, b) =>
  `<div class="bar"><i style="width:${b > 0 ? Math.min(100, Math.max(0, (a / b) * 100)) : 0}%"></i></div>`;
// What there is to know about a new version. Its buttons are the only way to download or install one.
const newsPill = () =>
  !pref.news || !news.version
    ? ''
    : news.step === 'ready'
      ? tr('Ready to install: {0}', news.version)
      : tr('New version: {0}', news.version);
const newsBox = () => {
  const { version: v, mb, step, done, trouble, fresh } = news,
    why = {
      look: tr('GitHub could not be reached. Check your internet connection and try again.'),
      load: tr('The download broke off. Try again.'),
      damaged: tr('The file arrived damaged, so it was deleted. Try again.'),
      start: tr('The installer did not start. Nothing has changed, try again.'),
    }[trouble];
  return `<p>${tr('Installed version: {0}.', esc(pref.version))}${fresh ? ' ' + tr('This is the newest one.') : ''}</p>
    ${v ? `<p><b>${tr('New version: {0}', esc(v))}</b></p>` : ''}
    ${step === 'ready' ? `<p>${tr('Downloaded. To install it, Lumi closes and opens again by itself in about half a minute. Nothing gets lost.')}</p>` : ''}
    ${why ? `<p>${why}</p>` : ''}
    <div class="row">${
      step === 'load'
        ? `<div class="grow" role="progressbar" aria-label="${tr('Downloading')}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${done}">${bar(done, 100)}</div><span class="num">${done}%</span>${btn('newsStop', '', tr('Cancel'))}`
        : step === 'ready'
          ? btn('newsRun', '', tr('Install now'), 'go')
          : `${v ? btn('newsLoad', '', tr('Download ({0} MB)', mb), 'go') : ''}${btn('newsLook', '', tr('Check for updates'))}`
    }</div>`;
};
const billLi = b =>
  `<li>${btn('edit', b.id, b.text, 'nm')}<span class="sm">${cash(b.amount)}</span><span class="pill ${b.day <= add(today(), 7) ? 'y' : ''}">${esc(near(b.day))}</span>${btn('paid', b.id, tr('Paid'))}</li>`;
const evLi = (e, when) =>
  `<li><span class="pill">${esc(when || e.time || tr('All day'))}</span>${btn('edit', e.id + '|' + (e.on || ''), e.text, 'nm')}</li>`;
const li7 = (h, d) => {
  const M = monday(d);
  return `<span class="sevens" aria-label="${tr('{0} days this week', habWeek(h, d))}">${[0, 1, 2, 3, 4, 5, 6].map(i => `<i class="${dd(add(M, i)).h.includes(h.id) ? 'y' : ''}"></i>`).join('')}</span>`;
};
const sinceLi = x => {
  const n = Math.max(0, diff(x.day, today())),
    b = Math.max(+x.best || 0, n);
  return `<li><span class="num n" style="font-size:36px;min-width:52px">${n}</span><span class="grow">${btn('edit', x.id, x.text, 'nm')}<span class="sm dim" style="display:block">${tr(b === 1 ? 'Best so far: {0} day' : 'Best so far: {0} days', b)}</span></span>${btn('slip', x.id, tr('Start again'))}</li>`;
};
const folders = () => {
  const o = set_().off;
  return `<div class="big">${FOLD.filter(f => !o.includes(f[0]))
    .map(([k]) => `<button data-a="go" data-id="${k}">${foldEl(k)}${esc(fname(k))}</button>`)
    .join('')}</div>`;
};
const habits = d => {
  const D = dd(d);
  return `<div class="hab">${all('habit')
    .map(
      h =>
        `<div><button class="h" data-a="hab" data-id="${h.id}|${d}" aria-pressed="${D.h.includes(h.id)}"><span>${esc(h.text)}</span><span class="sm">${tr('{0} of {1}', habWeek(h, d), h.goal || 7)}</span></button><button class="txt sm e" data-a="edit" data-id="${h.id}">${tr('Edit')}</button></div>`,
    )
    .join('')}</div>`;
};
const water = (d, D) =>
  `<div class="cup" role="group" aria-label="${tr('Glasses of water')}">${Array.from({ length: set_().water }, (_, i) => `<button data-a="water" data-id="${d}|${i + 1}" aria-pressed="${D.water > i}" aria-label="${tr('{0} glasses', i + 1)}">${i + 1}</button>`).join('')}</div>`;

/* ---------- pages ---------- */
const V = {
  today() {
    const st = set_(),
      real = today(),
      D = dd(cur),
      low = D.energy === 'low' && !showAll,
      T = tasks(),
      open = T.filter(t => !t.done && t.day === cur),
      did = T.filter(t => t.done && t.doneDay === cur);
    const q = low ? [...open].sort((a, b) => (a.min || 15) - (b.min || 15)) : open,
      now = q.length ? q[skip % q.length] : null,
      step = now?.steps?.find(s => !s.d);
    const E = dates(),
      ev = on(cur, E),
      d0 = new Date(),
      hr = d0.getHours(),
      nm = hr * 60 + d0.getMinutes(),
      H = all('habit'),
      M = monday(cur);
    const timed = ev.filter(e => e.time), // only these have a box to tick
      total = open.length + did.length + timed.length + H.length,
      got = did.length + timed.filter(e => D.ev.includes(e.id)).length + H.filter(h => D.h.includes(h.id)).length,
      pc = total ? Math.round((got / total) * 100) : 0;
    const old = cur === real ? T.filter(t => !t.done && t.day && t.day < real) : [],
      hi = hr < 5 ? tr('still up') : hr < 12 ? tr('good morning') : hr < 18 ? tr('good afternoon') : tr('good evening'),
      to27 = diff(cur, '2027-01-01');
    const hero = `<section ${skin('banner', 'hero s5')}><div class="card"><div><p class="tag">${cur === real ? hi + (st.name ? ', ' + esc(st.name) : '') : tr('looking around')}</p><h1 class="num big-d">${tr('{0} {1}|day', fmt(cur, { month: 'short' }).replace('.', ''), +cur.slice(8))}</h1><p>${cap1(fmt(cur, { weekday: 'long' }))}${to27 > 0 ? ', ' + tr(to27 === 1 ? '{0} day to 2027' : '{0} days to 2027', to27) : ''}${st.name ? '' : '. ' + btn('go', 'setup', tr('Tell me your name'), 'txt sm')}</p></div><div class="ring" style="--v:${pc}" role="img" aria-label="${tr('{0} percent of today done', pc)}"><span class="num">${pc}%<small>${tr('today')}</small></span></div>
  <div class="row w"><button data-a="wk" data-id="-1" aria-label="${tr('Previous day')}">←</button><button data-a="wk" data-id="1" aria-label="${tr('Next day')}">→</button>${cur !== real ? btn('dayTo', real, tr('Back to today'), 'go') : ''}</div><div class="row w"><span class="sm">${tr('Energy:')}</span>${[
    ['low', tr('Low')],
    ['ok', tr('Okay')],
    ['high', tr('Lots')],
  ]
    .map(([k, t]) => btn('energy', k, t, '', `aria-pressed="${D.energy === k}"`))
    .join('')}</div></div></section>`;
    const clear = card(
      tr('Clear your head'),
      `<textarea id="dump" rows="4" aria-label="${tr('Clear your head, one thought per line')}" placeholder="${tr('dentist tue 4pm&#10;edzés minden hétfő 18:30&#10;buy flowers')}"></textarea><div class="row sb"><span class="sm dim">${tr('One thought per line. Days and times are understood.')}</span>${btn('sortIt', '', tr('Sort it'), 'go')}</div>`,
      '',
      's4',
    );
    const water = card(
      tr('Water'),
      `<div class="row" style="gap:16px;flex-wrap:nowrap"><div class="glass" aria-hidden="true"><i style="height:${Math.min(100, (D.water / st.water) * 100)}%"></i></div><div class="g" style="gap:8px"><span class="num n">${D.water}<small> / ${st.water}</small></span><div class="row"><button data-a="wat" data-id="-1" aria-label="${tr('One glass less')}">−</button><button class="go" data-a="wat" data-id="1" aria-label="${tr('One more glass')}">+</button></div></div></div>`,
      '',
      's3',
    );
    const focus = `<section class="card focus s7"><div class="g" style="gap:6px"><svg id="dial" viewBox="0 0 300 300" role="img" aria-label="${tr('Focus timer dial')}"></svg><div id="left" role="timer"></div></div><div class="g"><p class="tag">${tr('just this one')}</p><h1 style="font-size:34px">${now ? esc(now.text) : did.length ? tr('All done, truly') : tr('What’s one thing?')}</h1>${step ? `<p>${tr('First tiny step: {0}', `<strong>${esc(step.t)}</strong>`)}</p>` : now ? '' : `<p>${did.length ? tr('Stopping here is allowed.') : tr('Type it at the top and press “Today”. One is plenty.')}</p>`}
  <div class="row">${now ? (step ? btn('step', now.id, tr('Step done'), 'go') : '') + btn('tick', now.id, step ? tr('All done') : tr('Done'), step ? '' : 'go') + (q.length > 1 ? btn('skip', '', tr('Not this one')) : '') + btn('edit', now.id, step ? tr('Edit') : tr('Make it smaller')) : T.some(t => !t.done && !t.day) ? btn('pick', '', tr('Pick one for me'), 'go') : ''}</div><div class="row" id="tbtns"></div></div></section>`;
    const part = (n, a, b) => {
      const x = ev.filter(e => e.time && e.time >= a && e.time < b);
      return x.length
        ? `<h3>${n}</h3><ul class="tl">${x
            .map(e => {
              const [h, m] = e.time.split(':').map(Number),
                at = h * 60 + m,
                g = (((at - (+e.prep || 0)) % 1440) + 1440) % 1440,
                s = [
                  +e.prep ? tr('get ready from {0}', pad(Math.floor(g / 60)) + ':' + pad(g % 60)) : '',
                  cur === real && nm < at && !D.ev.includes(e.id) ? tr('in {0}', mins(at - nm)) : '',
                ]
                  .filter(Boolean)
                  .join(', '),
                ok = D.ev.includes(e.id);
              return `<li class="${ok ? 'done' : ''}"><span class="num t">${esc(e.time)}</span><span class="grow">${btn('edit', e.id + '|' + cur, e.text, 'nm')}${s ? `<span class="sm dim" style="display:block">${s}</span>` : ''}</span><input type="checkbox" data-a="evt" data-id="${e.id}" ${ok ? 'checked' : ''} aria-label="${tr('Done: {0}', esc(e.text))}" style="margin-top:6px"></li>`;
            })
            .join('')}</ul>`
        : '';
    };
    const allDay = ev.filter(e => !e.time),
      plan =
        part(tr('Morning'), '00:00', '12:00') +
        part(tr('Afternoon'), '12:00', '17:00') +
        part(tr('Evening'), '17:00', '24:00');
    const planned =
      (allDay.length ? `<ul>${allDay.map(e => evLi(e)).join('')}</ul>` : '') +
      (plan || (allDay.length ? '' : `<p class="dim">${tr('Nothing at a fixed time.')}</p>`));
    if (low)
      return `<div class="bento">${hero}${focus}${water}${card(tr('Low day plan'), `<p>${tr('One small thing, some water, and that’s a real day.')}</p>`, btn('showAll', '', tr('Show everything')), 'pinkc s5')}${ev.length ? card(tr('Today’s plan'), planned, '', 's12') : ''}</div>`;
    const soon = [];
    for (let i = 1; i <= 21 && soon.length < 5; i++)
      for (const e of on(add(cur, i), E)) if (e.rep !== 'd' && e.rep !== 'w') soon.push([e, add(cur, i)]);
    const top = open.slice(0, 3),
      rest = open.slice(3),
      sum = open.reduce((a, t) => a + (+t.min || 15), 0),
      R = all('routine').filter(r => r.when === 'd'),
      bk = all('book').find(b => b.status === 'reading'),
      sn = all('since'),
      sl = Array.from({ length: 7 }, (_, i) => dd(add(cur, i - 6))),
      avg = sl.filter(x => +x.sleep),
      B7 = due();
    return `<div class="bento">${hero}${clear}${water}${
      old.length
        ? card(
            tr('{0} rolled over', old.length),
            `<p>${tr('Not late, just still here. Keep what still matters.')}</p><ul>${old
              .slice(0, 5)
              .map(t =>
                tickLi(t, btn('toDay', t.id + '|' + real, tr('Today')) + btn('drop', t.id, tr('Let go'), 'txt')),
              )
              .join('')}</ul>`,
            btn('oldIn', '', tr('Move all to thoughts')),
            'pinkc s12',
          )
        : ''
    }
  ${focus}${card(tr('Today’s plan'), planned + `<form id="quick" class="row" style="flex-wrap:nowrap"><input id="quickT" aria-label="${tr('Add to this day')}" placeholder="${tr('lunch with Sam 1pm')}" autocomplete="off" maxlength="300"><button>${tr('Add')}</button></form>`, btn('new', 'event|' + cur, tr('More options'), 'txt sm'), 's5 tall')}
  ${card(tr('Top three'), list(top, t => tickLi(t, `<span class="sm dim">${mins(+t.min || 15)}</span>`), tr('Nothing planned. That can be on purpose.')) + (rest.length ? `<details id="xr"><summary>${tr('{0} more, only if there’s fuel left', rest.length)}</summary><ul>${rest.map(t => tickLi(t, btn('toDay', t.id + '|' + add(cur, 1), tr('Next day')))).join('')}</ul></details>` : '') + (sum ? `<p class="sm">${tr('You guessed {0}. Leave about {1}.', mins(sum), mins(Math.ceil((sum * 1.5) / 5) * 5))}</p>` : '') + (did.length ? `<details id="xd"><summary>${tr('{0} done', did.length)}</summary><ul>${did.map(t => tickLi(t)).join('')}</ul></details>` : ''), btn('new', 'task|' + cur, tr('Add')), 's7')}
  ${card(tr('Habits'), H.length ? `<ul>${H.map(h => `<li class="${D.h.includes(h.id) ? 'done' : ''}"><input type="checkbox" data-a="hab" data-id="${h.id}|${cur}" ${D.h.includes(h.id) ? 'checked' : ''} aria-label="${esc(h.text)}">${btn('edit', h.id, h.text, 'nm')}${li7(h, cur)}</li>`).join('')}</ul>` : `<p class="dim">${tr('Start with one. A missed day never resets anything.')}</p>`, btn('new', 'habit', tr('Add')), 's5')}
  ${card(tr('Sleep'), `<div class="row sb"><span class="num n">${+D.sleep ? dec(D.sleep) : '–'}<small> ${tr('h')}</small></span><div class="row"><button data-a="slp" data-id="-0.5" aria-label="${tr('Half an hour less')}">−</button><button class="go" data-a="slp" data-id="0.5" aria-label="${tr('Half an hour more')}">+</button></div></div><div class="slp" role="img" aria-label="${tr('Sleep in the last seven days')}">${sl.map(x => `<div class="${x.day === cur ? 'is' : ''}"><i style="height:${Math.min(50, (+x.sleep || 0) * 4.6)}px"></i>${fmt(x.day, { weekday: 'narrow' })}</div>`).join('')}</div>${avg.length > 1 ? `<p class="sm dim">${tr('Average {0} h', (avg.reduce((a, x) => a + +x.sleep, 0) / avg.length).toLocaleString(loc(), { maximumFractionDigits: 1 }))}</p>` : ''}`)}
  ${card(tr('Move'), `<div class="row" style="flex-wrap:nowrap;gap:14px"><div class="ring" style="--v:${Math.min(100, (D.move / st.move) * 100)}"><span class="num">${D.move}<small>${tr('min')}</small></span></div><div class="row"><button class="go" data-a="mov" data-id="10">+10</button><button data-a="mov" data-id="5">+5</button><button data-a="mov" data-id="-5">−5</button></div></div>`, '', 's3')}
  ${card(tr('Check-in'), `<div class="row" role="group" aria-label="${tr('Mood')}">${MOODS.map(m => btn('mood', m + '|' + cur, tr(m), '', `aria-pressed="${D.mood === m}"`)).join('')}</div><input id="gd" data-f="day-${cur}|good" value="${esc(D.good)}" aria-label="${tr('One line about today')}" placeholder="${tr('One line worth remembering')}" maxlength="300">`, '', 's5 pinkc')}
  ${card(tr('Reading'), bk ? `${btn('edit', bk.id, bk.text, 'nm')}<div class="row sb"><span class="num n">${+bk.at || 0}<small>${+bk.pages ? ' / ' + +bk.pages : ' ' + tr('pages')}</small></span><div class="row"><button data-a="pg" data-id="${bk.id}|1">+1</button><button class="go" data-a="pg" data-id="${bk.id}|5">+5</button></div></div>${+bk.pages ? bar(bk.at || 0, bk.pages) : ''}` : `<p class="dim">${tr('No book on the go.')}</p>`, bk ? '' : btn('new', 'book||reading', tr('Add')), 's7')}
  ${card(tr('Bills'), list(B7.slice(0, 3), billLi, tr('No bills added yet.')), btn('new', 'bill|' + cur, tr('Add')), 's8')}
  ${R.length ? card(tr('Daily routines'), `<ul>${R.map(r => `<li>${btn('go', 'routines', r.text, 'nm')}<span class="pill">${tr('{0} of {1}', rdone(r, cur).length, r.steps.length)}</span></li>`).join('')}</ul>`) : ''}
  ${sn.length ? card(tr('Days since'), `<ul>${sn.map(sinceLi).join('')}</ul>`, btn('new', 'since|' + real, tr('Add')), 's8') : ''}
  ${soon.length ? card(tr('Coming up'), `<ul>${soon.map(([e, d]) => evLi(e, near(d))).join('')}</ul>`) : ''}
  <section class="card raspc s12"><div class="strip">${[0, 1, 2, 3, 4, 5, 6]
    .map(i => {
      const d = add(M, i),
        x = dd(d);
      return `<button data-a="dayTo" data-id="${d}" class="${d === cur ? 'is' : ''}" aria-label="${esc(long(d))}">${fmt(d, { weekday: 'short' })}<br>${+d.slice(8)}<small>${(n => (n ? n + '/' + H.length : ''))(H.filter(h => x.h.includes(h.id)).length)}</small></button>`;
    })
    .join('')}</div></section>
  ${st.off.includes('faith') || !all('verse').length ? '' : `<div class="s12">${verse()}</div>`}<div class="s12">${card(tr('My folders'), folders())}</div></div>`;
  },
  year() {
    const w = doc('wheel', { k: 'wheel', v: {} }).v,
      v = a => w[a] ?? 5,
      lowA = AREAS.reduce((m, a) => (v(a) < v(m) ? a : m)),
      pt2 = (i, r) => {
        const a = (i / 8) * 2 * Math.PI;
        return [200 + r * Math.sin(a), 180 - r * Math.cos(a)];
      },
      poly = r =>
        AREAS.map((a, i) =>
          pt2(i, r(a))
            .map(n => n.toFixed(1))
            .join(),
        ).join(' '),
      o = weekday(yv + '-01-01'),
      done = new Set(
        all('task')
          .filter(t => t.done)
          .map(t => t.doneDay),
      ),
      Y0 = yv + '-01-01',
      left_ = diff(today(), yv + '-12-31'),
      len = diff(Y0, yv + '-12-31') + 1;
    const n = Object.keys(w).length;
    return (
      head(
        today() < Y0 ? tr('almost here') : tr('the whole year'),
        tr('My <i>{0}</i>', yv),
        today() < Y0
          ? tr(
              diff(today(), Y0) === 1
                ? 'Starts in 1 day. No resolutions needed.'
                : 'Starts in {0} days. No resolutions needed.',
              diff(today(), Y0),
            )
          : left_ >= 0
            ? tr(
                left_ === 1
                  ? '1 day left, an optional fresh start.'
                  : '{0} days left, all of them optional fresh starts.',
                left_,
              )
            : '',
        btn('yv', -1, String(yv - 1), '', `aria-label="${tr('Earlier')}: ${yv - 1}"`) +
          btn('yv', 1, String(yv + 1), '', `aria-label="${tr('Later')}: ${yv + 1}"`),
      ) +
      `<div class="cols">${card(tr('Life wheel'), `<p>${tr('How full does each part feel right now, out of ten?')}</p>${AREAS.map(a => `<label class="sl"><span>${tr(a)}</span><input type="range" id="w_${a}" min="1" max="10" value="${v(a)}" data-f="wheel|${a}"><span class="num">${v(a)}</span></label>`).join('')}`)}${card(
        n ? tr('Lowest right now: {0}', `<i>${tr(lowA)}</i>`) : tr('Your shape'),
        `<svg id="wheel" viewBox="0 0 400 360" role="img" aria-label="${esc(AREAS.map(a => tr(a) + ' ' + v(a)).join(', '))}">${[2.5, 5, 7.5, 10].map(k => `<polygon points="${poly(() => k * 14)}" fill="none" stroke="var(--line)"/>`).join('')}<polygon points="${poly(a => v(a) * 14)}" fill="var(--hot)" fill-opacity=".45" stroke="var(--acc)" stroke-width="3" stroke-linejoin="round"/>${AREAS.map(
          (a, i) => {
            const p = pt2(i, 163);
            return `<text x="${p[0]}" y="${p[1]}">${tr(a)}</text>`;
          },
        ).join(
          '',
        )}</svg>${n ? btn('low1', lowA, tr('Put one small thing for {0} on today', tr(lowA))) : `<p class="dim">${tr('Move a slider to start.')}</p>`}`,
      )}</div>
  ${card(
    tr('A year in pixels'),
    `<div class="px">${Array.from({ length: len }, (_, i) => {
      const d = add(Y0, i),
        x = S.get('day-' + d),
        m = MOODS.indexOf(x?.mood);
      return `<button data-a="dayTo" data-id="${d}" class="${m >= 0 ? 'm' + m : x?.h?.length || done.has(d) ? 'm2' : ''} ${d === today() ? 'is' : ''}" ${i ? '' : `style="grid-row:${o + 1}"`} aria-label="${esc(long(d) + (x?.mood ? ', ' + tr(x.mood) : ''))}" title="${esc(long(d))}"></button>`;
    }).join(
      '',
    )}</div><div class="lg"><span style="--c:var(--butter)">${tr('Great')}</span><span style="--c:var(--m1)">${tr('Good')}</span><span style="--c:var(--m2)">${tr('Meh, or something got done')}</span><span style="--c:var(--m3)">${tr('Rough')}</span><span style="--c:var(--blush)">${tr('Blank, which is fine')}</span></div>`,
  )}`
    );
  },
  maps() {
    const L = all('map');
    if (!S.has(mapId)) {
      mapId = null;
      nodeId = 'r';
    }
    if (!mapId)
      return (
        head(
          tr('follow the thread'),
          tr('My <i>maps</i>'),
          tr('For when a thought has too many arms for a list.'),
          btn('new', 'map', tr('Start a map'), 'go'),
        ) +
        (L.length
          ? `<div class="tiles">${L.map(m => `<button class="tile" data-a="map" data-id="${m.id}">${esc(m.text)}<strong class="num">${(m.nodes || []).length}</strong><span class="sm">${(m.nodes || []).length === 1 ? tr('idea') : tr('ideas')}</span></button>`).join('')}</div>`
          : card(
              tr('Put one big thing in the middle'),
              `<p>${tr('Try “2027”, “moving house” or “why am I so tired”. Then add bubbles around it.')}</p>`,
              '',
              'pinkc',
            ))
      );
    const m = S.get(mapId),
      N = m.nodes || [],
      me = nodeId === 'r' ? { i: 'r', t: m.text } : N.find(x => x.i === nodeId);
    if (!me) {
      nodeId = 'r';
      return V.maps();
    }
    const kids = N.filter(x => x.p === nodeId),
      pos = i => {
        const a = ((i + 0.5 * (kids.length === 2)) / kids.length) * 2 * Math.PI;
        return [50 + (kids.length > 7 && i % 2 ? 26 : 36) * Math.sin(a), 50 - 35 * Math.cos(a)];
      },
      path = [];
    let c = me;
    while (c.i !== 'r') {
      c = c.p === 'r' ? { i: 'r', t: m.text } : N.find(x => x.i === c.p);
      path.unshift(c);
    }
    return (
      head(
        tr('follow the thread'),
        `${esc(m.text)}`,
        tr('Click a bubble to go inside it.'),
        btn('maps', '', tr('All maps')) + btn('edit', mapId, tr('Rename map')),
      ) +
      `<div class="row">${path.map(x => btn('node', x.i, '← ' + x.t)).join('')}</div><div class="map ${kids.length > 7 ? 'many' : ''}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${kids
        .map((k, i) => {
          const p = pos(i);
          return `<line x1="50" y1="50" x2="${p[0]}" y2="${p[1]}" vector-effect="non-scaling-stroke"/>`;
        })
        .join('')}</svg>${kids
        .map((k, i) => {
          const p = pos(i),
            n = N.filter(x => x.p === k.i).length;
          return `<button class="bub" data-a="node" data-id="${k.i}" style="left:${p[0]}%;top:${p[1]}%">${esc(k.t)}${n ? `<small>${tr('{0} inside', n)}</small>` : ''}</button>`;
        })
        .join('')}<div class="bub c" style="left:50%;top:50%">${esc(me.t)}</div></div>
  <form id="branch" class="row" style="flex-wrap:nowrap"><input id="branchT" aria-label="${tr('Add a bubble')}" placeholder="${kids.length < 12 ? tr('Add a bubble here') : tr('Twelve is full. Go inside a bubble to add more.')}" maxlength="80" autocomplete="off" ${kids.length < 12 ? '' : 'disabled'}><button class="go">${tr('Add')}</button></form>${me.i === 'r' ? '' : `<div class="row">${btn('nodeDo', me.i, tr('Put this on today'))}${btn('nodeDel', me.i, tr('Remove this bubble'), 'txt')}</div>`}`
    );
  },
  week() {
    const M = monday(cur),
      E = dates(),
      T = tasks(),
      B = due(),
      w = doc('week-' + M, { k: 'week', win: '' });
    return (
      head(
        tr('one day at a time'),
        tr('{0} to {1}', esc(short(M)), `<i>${esc(short(add(M, 6)))}</i>`),
        tr('One thing a day is plenty.'),
        btn('wk', -7, tr('Earlier')) + btn('dayW', today(), tr('This week')) + btn('wk', 7, tr('Later')),
      ) +
      `<div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr))">${[
        0, 1, 2, 3, 4, 5, 6,
      ]
        .map(i => {
          const d = add(M, i),
            a =
              on(d, E)
                .map(e => evLi(e))
                .join('') +
              B.filter(b => occurs(b, d))
                .map(b => (b.day === d ? billLi(b) : li(b, `<span class="sm">${cash(b.amount)}</span>`)))
                .join('') +
              T.filter(t => t.day === d)
                .map(t => tickLi(t))
                .join('');
          return card(
            btn('dayTo', d, cap1(fmt(d, { weekday: 'long' })) + ' ' + +d.slice(8), 'nm'),
            a ? `<ul>${a}</ul>` : `<p class="dim">${tr('Free')}</p>`,
            btn('new', 'task|' + d, tr('Add')),
            d === today() ? 'pinkc' : '',
          );
        })
        .join('')}
  ${card(tr('One thing that went right'), `<textarea id="win" rows="4" data-f="week-${M}|win" aria-label="${tr('One thing that went right')}">${esc(w.win)}</textarea>`, '', 'raspc')}</div>`
    );
  },
  calendar() {
    const E = dates(),
      T = all('task').filter(t => t.day && !t.done),
      B = due(),
      [y, m] = mon.split('-').map(Number),
      wd = [0, 1, 2, 3, 4, 5, 6]
        .map(wd1)
        .map(x => `<span>${x}</span>`)
        .join('');
    const cells = (yy, mm, small) => {
      const p = yy + '-' + pad(mm),
        n = new Date(yy, mm, 0).getDate(),
        o = (dt(p + '-01').getDay() + 6) % 7;
      return (
        wd +
        Array.from({ length: n }, (_, i) => {
          const d = p + '-' + pad(i + 1),
            x = [
              ...on(d, E).map(e => ['', e.text]),
              ...B.filter(b => occurs(b, d)).map(b => ['b', b.text]),
              ...T.filter(t => t.day === d).map(t => ['', t.text]),
            ];
          return `<button data-a="dayTo" data-id="${d}" class="${d === today() ? 'is ' : ''}${small && x.length ? 'ev' : ''}" ${i ? '' : `style="grid-column:${o + 1}"`} aria-label="${esc(long(d) + (x.length ? ': ' + x.map(z => z[1]).join(', ') : ''))}">${i + 1}${
            small
              ? ''
              : x
                  .slice(0, 3)
                  .map(z => `<em class="${z[0]}">${esc(z[1])}</em>`)
                  .join('') + (x.length > 3 ? `<span class="sm">${tr('{0} more', x.length - 3)}</span>` : '')
          }</button>`;
        }).join('')
      );
    };
    const tog =
      btn('yr', '', tr('Month'), '', `aria-pressed="${!year}"`) +
      btn('yr', '1', tr('Year'), '', `aria-pressed="${year}"`);
    if (year)
      return (
        head(
          tr('the whole picture'),
          tr('All of {0}', `<i>${y}</i>`),
          tr('Pink days have something on them. Tap one to open it.'),
          btn('mo', -12, tr('Earlier')) + btn('mo', 12, tr('Later')) + tog,
        ) +
        `<div class="yr">${Array.from({ length: 12 }, (_, i) => `<section class="g"><h2>${btn('moTo', y + '-' + pad(i + 1), cap1(new Date(y, i, 1).toLocaleDateString(loc(), { month: 'long' })), 'nm')}</h2><div class="cal">${cells(y, i + 1, true)}</div></section>`).join('')}</div>`
      );
    const D = doc('month-' + mon, { k: 'month', goals: '', refl: '' }),
      name = fmt(mon + '-01', { month: 'long' });
    return (
      head(
        tr('the whole picture'),
        tr('{0} {1}|month', name, y).replace(name, `<i>${name}</i>`),
        tr('Tap a day to open it.'),
        btn('mo', -1, tr('Earlier')) +
          btn('mo', 1, tr('Later')) +
          tog +
          btn('new', 'event|' + (mon === today().slice(0, 7) ? today() : mon + '-01'), tr('Add a date'), 'go'),
      ) +
      `<div class="cal">${cells(y, m)}</div><div class="cols">${card(cap1(tr('{0} goals', name)), `<textarea id="mg" rows="4" data-f="month-${mon}|goals" aria-label="${tr('Month goals')}" placeholder="${tr('What would make this month feel good?')}">${esc(D.goals)}</textarea>`, '', 'pinkc')}${card(tr('Looking back'), `<textarea id="mr" rows="4" data-f="month-${mon}|refl" aria-label="${tr('Month reflection')}" placeholder="${tr('What helped? What can go?')}">${esc(D.refl)}</textarea>`)}</div>`
    );
  },
  thoughts() {
    const T = all('task').filter(t => !t.done && !t.day),
      inb = T.filter(t => !t.someday),
      some = T.filter(t => t.someday),
      one = inb[0],
      r = today(),
      f = plainer(find);
    const hits = f
      ? [...S]
          .filter(
            ([, d]) =>
              K[d.k] &&
              [
                d.text,
                d.note,
                d.author,
                d.ref,
                d.cat,
                ...(d.steps || []).map(s => s.t),
                ...(d.nodes || []).map(n => n.t),
              ].some(x => plainer(x).includes(f)),
          )
          .slice(0, 50)
          .map(([id, d]) => ({ id, ...d }))
      : null;
    return (
      head(
        tr('out of your head'),
        tr('Thoughts to <i>sort</i>'),
        '',
        `<form id="findF" class="row"><input id="find" type="search" value="${esc(find)}" placeholder="${tr('Search everything')}" aria-label="${tr('Search everything')}" style="width:220px"><button>${tr('Search')}</button></form>`,
      ) +
      (hits
        ? card(
            hits.length ? tr(hits.length === 1 ? '{0} match' : '{0} matches', hits.length) : tr('No matches'),
            list(hits, h => hit(h, f), tr('Try fewer letters.')),
            btn('unfind', '', tr('Clear search')),
          )
        : (one
            ? `<section ${skin('banner', 'banner')}><div class="card"><p>${tr('{0} to sort. Only look at this one.', inb.length)}</p><h1>${esc(one.text)}</h1><div class="row">${btn('toDay', one.id + '|' + r, tr('Today'), 'go')}${btn('toDay', one.id + '|' + add(r, 1), tr('Tomorrow'))}${btn('edit', one.id, tr('Pick a day'))}${btn('some', one.id, tr('Someday'))}${btn('drop', one.id, tr('Let it go'), 'txt')}</div></div></section>`
            : card(
                tr('Head’s empty. Nice.'),
                `<p>${tr('Whatever pops up goes in the bar at the top. You can decide about it later.')}</p>`,
                '',
                'pinkc',
              )) +
          `<div class="cols">${card(
            tr('Waiting'),
            list(inb.slice(1), t => tickLi(t, btn('toDay', t.id + '|' + r, tr('Today'))), tr('Nothing else.')),
          )}${card(
            tr('Someday'),
            list(
              some,
              t => tickLi(t, btn('toDay', t.id + '|' + r, tr('Today'))),
              tr('Ideas without a deadline live here.'),
            ),
          )}</div>`)
    );
  },
  vision() {
    const t = sub.vision || 'b',
      v = all('vision'),
      g = all('goal'),
      k = all('bucket');
    return (
      head(
        tr('dream it, then do it'),
        tr('Vision <i>board</i>'),
        '',
        btn('new', { b: 'vision', g: 'goal', l: 'bucket' }[t], tr('Add'), 'go'),
      ) +
      tabsOf('vision', [
        ['b', tr('Board')],
        ['g', tr('Goals')],
        ['l', tr('Bucket list')],
      ]) +
      (t === 'b'
        ? v.length
          ? `<div class="pols">${v.map(x => `<div class="pol">${/^[0-9a-f-]{36}$/.test(x.photo || '') ? `<img class="ph" src="photo/${x.photo}" alt="${esc(x.text)}">` : `<span class="ph p${[...x.id].reduce((a, c) => a + c.charCodeAt(0), 0) % 10}"></span>`}<div class="row"><input type="checkbox" data-a="tick" data-id="${x.id}" ${x.done ? 'checked' : ''} aria-label="${tr('It happened: {0}', esc(x.text))}">${btn('edit', x.id, x.text, 'nm')}</div></div>`).join('')}</div>`
          : card(
              tr('What do you want {0} to look like?', YEAR()),
              `<p>${tr('Add a photo or just a few words. Tick it when it happens.')}</p>`,
              '',
              'pinkc',
            )
        : t === 'g'
          ? `<div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr))">${
              g
                .map(x => {
                  const s = x.steps || [],
                    n = s.find(y => !y.d);
                  return card(
                    btn('edit', x.id, x.text, 'nm'),
                    s.length
                      ? `${bar(s.filter(y => y.d).length, s.length)}<ul>${s.map((y, i) => `<li><label><input type="checkbox" data-a="gstep" data-id="${x.id}|${i}" ${y.d ? 'checked' : ''}>${esc(y.t)}</label></li>`).join('')}</ul>${n ? btn('gtoday', x.id, tr('Put next step on today')) : `<p>${tr('Every step done.')}</p>`}`
                      : `<p class="dim">${tr('Open it to add steps.')}</p>`,
                  );
                })
                .join('') ||
              card(
                tr('Pick one to three goals'),
                `<p>${tr('More than three and none of them get your attention.')}</p>`,
                '',
                'pinkc',
              )
            }</div>`
          : card(
              tr('Bucket list'),
              list(k, x => tickLi(x), tr('Big, small or silly, all welcome.')),
            ))
    );
  },
  library() {
    const b = all('book'),
      C = ['#8c1045', '#c23a70', '#a8482f', '#6d3b63', '#b0356b', '#7a4a12'],
      r = b.filter(x => x.status === 'reading'),
      fin = b.filter(x => x.status === 'done');
    const sh = a =>
      a.length
        ? `<div class="shelf">${a.map(x => `<button data-a="edit" data-id="${x.id}" title="${esc(x.text)}" style="background:${C[[...x.id].reduce((q, c) => q + c.charCodeAt(0), 0) % 6]}">${esc(x.text)}</button>`).join('')}</div>`
        : `<p class="dim">${tr('An empty shelf, for now.')}</p>`;
    return (
      head(
        tr('one more chapter'),
        tr('My <i>library</i>'),
        tr('{0} finished. Abandoning a book is allowed.', fin.length),
        btn('new', 'book', tr('Add a book'), 'go'),
      ) +
      (r.length
        ? `<div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(min(250px,100%),1fr))">${r.map(x => card(btn('edit', x.id, x.text, 'nm'), `<p>${esc(x.author)}</p>${+x.pages ? bar(x.at || 0, x.pages) + `<p class="sm">${tr('Page {0} of {1}', +x.at || 0, +x.pages)}</p>` : ''}<div class="row">${btn('pg', x.id + '|10', tr('10 more pages'))}${btn('bdone', x.id, tr('Finished'))}</div>`)).join('')}</div>`
        : '') +
      card(tr('Up next'), sh(b.filter(x => x.status === 'next'))) +
      card(tr('Finished'), sh(fin))
    );
  },
  habits() {
    const H = all('habit'),
      M = monday(today());
    return (
      head(
        tr('small counts'),
        tr('My <i>habits</i>'),
        tr('Missing a day never resets a habit.'),
        btn('new', 'since|' + today(), tr('Add a day counter')) + btn('new', 'habit', tr('Add a habit'), 'go'),
      ) +
      (H.length
        ? card(tr('Today'), habits(today())) +
          card(
            tr('This week'),
            `<ul>${H.map(
              h =>
                `<li style="flex-wrap:wrap"><span style="flex:1 1 100%;overflow-wrap:anywhere">${esc(h.text)}</span>${[
                  0, 1, 2, 3, 4, 5, 6,
                ]
                  .map(i => {
                    const d = add(M, i);
                    return `<label class="sm" style="flex:none;display:grid;justify-items:center;gap:2px">${wd1(i)}<input type="checkbox" data-a="hab" data-id="${h.id}|${d}" ${dd(d).h.includes(h.id) ? 'checked' : ''} aria-label="${esc(h.text + ', ' + long(d))}"></label>`;
                  })
                  .join('')}</li>`,
            ).join('')}</ul>`,
          )
        : card(
            tr('Start with one'),
            `<p>${tr('Pick something so small it feels silly, like “floss one tooth”.')}</p>`,
            '',
            'pinkc',
          )) +
      (all('since').length
        ? card(
            tr('Days since'),
            `<ul>${all('since').map(sinceLi).join('')}</ul><p class="sm dim">${tr('Starting again keeps your best number.')}</p>`,
          )
        : '')
    );
  },
  routines() {
    const R = all('routine');
    return (
      head(
        tr('one little step'),
        tr('My <i>routines</i>'),
        tr('These checklists clear themselves, so every day starts fresh.'),
        btn('new', 'routine', tr('Add a routine'), 'go'),
      ) +
      (R.length
        ? `<div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(min(260px,100%),1fr))">${R.map(r => {
            const d = rdone(r, today()),
              ks = skeys(r);
            return card(
              btn('edit', r.id, r.text, 'nm'),
              `${bar(d.length, r.steps.length)}<ul>${r.steps.map((s, i) => `<li class="${d.includes(ks[i]) ? 'done' : ''}"><label><input type="checkbox" data-a="rstep" data-id="${r.id}|${i}" ${d.includes(ks[i]) ? 'checked' : ''}>${esc(s.t)}</label></li>`).join('')}</ul>`,
              `<span class="pill">${tr({ d: 'Daily', w: 'Weekly', m: 'Monthly' }[r.when] || 'Daily')}</span>`,
            );
          }).join('')}</div>`
        : card(
            tr('Need a starting point?'),
            `<p>${tr('Add a ready-made morning and evening routine, then change whatever doesn’t fit.')}</p>`,
            btn('starter', '', tr('Add both')),
            'pinkc',
          ))
    );
  },
  money() {
    const t = sub.money || 'o',
      m = today().slice(0, 7),
      X = all('money').sort((a, b) => b.day.localeCompare(a.day)),
      sum = (p, d, c) =>
        X.filter(
          x => x.day.startsWith(p) && x.dir === d && (!c || (x.cat || '').toLowerCase() === c.toLowerCase()),
        ).reduce((a, x) => a + (+x.amount || 0), 0),
      i = sum(m, 'in'),
      o = sum(m, 'out');
    const ms = [5, 4, 3, 2, 1, 0].map(n => {
        const d = new Date();
        d.setDate(1);
        d.setMonth(d.getMonth() - n);
        return iso(d).slice(0, 7);
      }),
      mx = Math.max(1, ...ms.flatMap(p => [sum(p, 'in'), sum(p, 'out')]));
    return (
      head(
        tr('no shame, just numbers'),
        tr('My <i>money</i>'),
        '',
        btn('new', { o: 'money', x: 'money', b: 'bill', s: 'saving' }[t] + '|' + today(), tr('Add'), 'go'),
      ) +
      tabsOf('money', [
        ['o', tr('Overview')],
        ['x', tr('In and out')],
        ['b', tr('Bills')],
        ['s', tr('Savings')],
      ]) +
      (t === 'o'
        ? `<div class="tiles"><div class="tile">${tr('Came in')}<strong>${cash(i)}</strong><span class="sm">${tr('this month')}</span></div><div class="tile">${tr('Spent')}<strong>${cash(o)}</strong><span class="sm">${tr('this month')}</span></div><div class="tile raspc">${tr('Left')}<strong>${cash(i - o)}</strong><span class="sm">${tr('so far')}</span></div></div><div class="cols">${card(
            tr('Last six months'),
            X.length
              ? `<div class="mo">${ms
                  .map(
                    p =>
                      `<span>${fmt(p + '-01', { month: 'short' })}</span><div class="bar">${[
                        ['in', tr('in')],
                        ['out', tr('out')],
                      ]
                        .map(
                          ([d, l]) =>
                            `<div><i class="${d}" style="width:${(sum(p, d) / mx) * 60}%"></i>${cash(sum(p, d))} ${l}</div>`,
                        )
                        .join('')}</div>`,
                  )
                  .join('')}</div>`
              : `<p class="dim">${tr('Add what comes in and goes out, and it shows here.')}</p>`,
          )}${card(
            tr('Monthly budgets'),
            all('budget')
              .map(b => {
                const s = sum(m, 'out', b.text);
                return `<div>${btn('edit', b.id, b.text, 'nm')}${bar(s, b.amount)}<p class="sm">${tr('{0} of {1}', cash(s), cash(b.amount))}</p></div>`;
              })
              .join('') ||
              `<p class="dim">${tr('Set a limit for a category. Entries with the same category count towards it.')}</p>`,
            btn('new', 'budget', tr('Add')),
          )}</div>`
        : t === 'x'
          ? card(
              tr('In and out'),
              list(
                X.slice(0, moneyN),
                x =>
                  li(
                    x,
                    `<span class="sm">${esc(short(x.day))}</span><span class="pill ${x.dir === 'in' ? 'y' : ''}">${x.dir === 'in' ? '+' : '−'}${cash(x.amount)}</span>`,
                  ),
                tr('Nothing yet.'),
              ) + (X.length > moneyN ? btn('moneyMore', '', tr('Show more ({0} left)', X.length - moneyN)) : ''),
            )
          : t === 'b'
            ? card(
                tr('Bills'),
                list(due(), billLi, tr('Add rent, phone, internet. “Paid” moves each one to its next date.')),
              ) +
              (P =>
                P.length
                  ? card(
                      tr('Already paid'),
                      `<ul>${P.map(b => li(b, `<span class="sm">${cash(b.amount)}</span>${b.doneDay ? `<span class="pill">${esc(short(b.doneDay))}</span>` : ''}`)).join('')}</ul>`,
                    )
                  : '')(
                all('bill')
                  .filter(b => b.done)
                  .sort((a, b) => (b.doneDay || '').localeCompare(a.doneDay || '')),
              )
            : `<div class="tiles">${
                all('saving')
                  .map(s =>
                    card(
                      btn('edit', s.id, s.text, 'nm'),
                      `${bar(s.saved, s.amount)}<p>${tr('{0} of {1}', cash(s.saved), cash(s.amount))}</p>`,
                    ),
                  )
                  .join('') ||
                card(tr('Saving for something?'), `<p>${tr('Add it and watch the bar fill.')}</p>`, '', 'pinkc')
              }</div>`)
    );
  },
  health() {
    const d = today(),
      D = dd(d),
      M = monday(d);
    return (
      head(tr('be nice to your body'), tr('My <i>health</i>'), esc(long(d))) +
      `<div class="cols">${card(tr('Water'), water(d, D))}${card(tr('Mood'), `<div class="row">${MOODS.map(m => btn('mood', m + '|' + d, tr(m), '', `aria-pressed="${D.mood === m}"`)).join('')}</div>`, '', 'pinkc')}${card(
        tr('Sleep last night'),
        `<select id="slp" data-f="day-${d}|sleep" aria-label="${tr('Hours of sleep')}"><option value="">${tr('Not noted')}</option>${Array.from(
          { length: SLEEP * 2 },
          (_, i) => (i + 1) / 2,
        )
          .map(
            n =>
              `<option value="${n}" ${+D.sleep === n ? 'selected' : ''}>${tr('{0} hours', n.toLocaleString(loc()))}</option>`,
          )
          .join('')}</select>`,
      )}${card(tr('One good thing today'), `<input id="gd" data-f="day-${d}|good" value="${esc(D.good)}" aria-label="${tr('One good thing today')}" placeholder="${tr('Tiny counts')}">`)}</div>${card(
        tr('This week'),
        `<ul>${[0, 1, 2, 3, 4, 5, 6]
          .map(i => {
            const x = dd(add(M, i));
            return `<li><strong style="width:46px">${fmt(x.day, { weekday: 'short' })}</strong><span class="grow">${esc(x.good || '')}</span><span class="sm">${[x.mood && tr(x.mood), x.sleep ? tr('{0} h sleep', dec(x.sleep)) : '', x.water ? tr('{0} glasses', x.water) : '', x.move ? tr('{0} min moving', x.move) : ''].filter(Boolean).join(', ')}</span></li>`;
          })
          .join('')}</ul>`,
      )}`
    );
  },
  personal() {
    const t = sub.personal || 'p',
      k = { p: 'person', t: 'trip', j: 'journal' }[t],
      a = all(k).sort((x, y) => (t === 'j' ? y.day.localeCompare(x.day) : 0));
    return (
      head(
        tr('the good stuff'),
        tr('Personal <i>life</i>'),
        '',
        btn('new', k + (t === 'j' ? '|' + today() : ''), tr('Add'), 'go'),
      ) +
      tabsOf('personal', [
        ['p', tr('People')],
        ['t', tr('Trips')],
        ['j', tr('Journal')],
      ]) +
      (a.length
        ? `<div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(min(240px,100%),1fr))">${a.map(x => card(btn('edit', x.id, x.text, 'nm'), `${x.day ? `<span class="pill" style="justify-self:start">${t === 'p' ? tr('Birthday') + ' ' : ''}${esc(short(x.day))}</span>` : ''}${x.note ? `<p style="white-space:pre-wrap">${esc(x.note)}</p>` : ''}`)).join('')}</div>`
        : card(
            {
              p: tr('People you never want to forget'),
              t: tr('Anywhere you’d like to go?'),
              j: tr('A page for today'),
            }[t],
            {
              p: `<p>${tr('Birthdays you add here show up on your calendar.')}</p>`,
              t: `<p>${tr('Trips with a date show up on your calendar.')}</p>`,
              j: `<p>${tr('One sentence is a whole entry.')}</p>`,
            }[t],
            '',
            'pinkc',
          ))
    );
  },
  buys() {
    const t = sub.buys || 'sub',
      B = due().filter(b => b.type === t),
      mo = B.reduce((a, b) => a + (+b.amount || 0) * ({ w: 52 / 12, b: 26 / 12, m: 1, y: 1 / 12 }[b.rep] || 0), 0);
    return (
      head(
        tr('my regulars'),
        tr('Things I <i>buy</i>'),
        t !== 'wish' && B.length ? tr('About {0} a month.', cash(Math.round(mo))) : '',
        btn('new', t === 'wish' ? 'wish' : 'bill|' + today() + '|' + t, tr('Add'), 'go'),
      ) +
      tabsOf('buys', [
        ['sub', tr('Subscriptions')],
        ['buy', tr('Things I rebuy')],
        ['wish', tr('Wish list')],
      ]) +
      (t === 'wish'
        ? card(
            tr('Wish list'),
            list(
              all('wish'),
              x =>
                tickLi(
                  x,
                  `${+x.amount ? `<span class="sm">${cash(x.amount)}</span>` : ''}${x.at0 && Date.now() - x.at0 > 6048e5 && !x.done ? `<span class="pill y">${tr('Still want it?')}</span>` : ''}`,
                ),
              tr('Park it here for a week before buying. The urge often passes.'),
            ),
          )
        : B.length
          ? `<div class="buy">${B.map((b, i) => `<div class="card"><div class="sq p${i % 10}"><b>${esc([...b.text][0]?.toUpperCase())}</b></div>${btn('edit', b.id, b.text, 'nm')}<p>${cash(b.amount)}</p><span class="pill y" style="justify-self:start">${esc(near(b.day))}</span>${btn('paid', b.id, tr('Paid'))}</div>`).join('')}</div>`
          : card(
              t === 'sub' ? tr('Which subscriptions are you paying for?') : tr('What do you keep running out of?'),
              `<p>${tr('Add each one with its next date and it will show up before it’s due.')}</p>`,
              '',
              'pinkc',
            ))
    );
  },
  content() {
    const P = all('post');
    return (
      head(tr('make it cute'), tr('Content and <i>social</i>'), '', btn('new', 'post', tr('Add an idea'), 'go')) +
      `<div class="kan">${STAGES.map((s, i) =>
        card(
          tr(s),
          P.filter(p => p.stage === s)
            .map(
              p =>
                `<div class="g" style="gap:4px">${btn('edit', p.id, p.text, 'nm')}<div class="row">${p.day ? `<span class="pill">${esc(short(p.day))}</span>` : ''}${i < 4 ? btn('stage', p.id, tr('Move to {0}', tr(STAGES[i + 1]))) : ''}</div></div>`,
            )
            .join('') || `<p class="dim">${tr('Empty')}</p>`,
          '',
          i % 2 ? 'pinkc' : '',
        ),
      ).join('')}</div>`
    );
  },
  faith() {
    const t = sub.faith || 'v';
    return (
      head(tr('be still'), tr('My <i>faith</i>'), '', btn('new', t === 'v' ? 'verse' : 'prayer', tr('Add'), 'go')) +
      tabsOf('faith', [
        ['v', tr('Verses')],
        ['p', tr('Prayers')],
      ]) +
      (t === 'v'
        ? (all('verse').length ? verse() : '') +
          card(
            tr('My verses'),
            list(
              all('verse'),
              v => li(v, `<span class="sm">${esc(v.ref)}</span>`),
              tr('Add the ones you love. One shows on Today, and it changes daily.'),
            ),
          )
        : card(
            tr('Prayers'),
            list(all('prayer'), p => tickLi(p), tr('Tick one when it’s answered.')),
          ))
    );
  },
  setup() {
    const s = set_(),
      f = (k, l, x = '') =>
        `<label class="f">${l}<input id="s_${k}" data-f="settings|${k}" value="${esc(s[k])}" ${x}></label>`,
      c = (a, on_, l, h) =>
        `<li><label><input type="checkbox" data-a="${a}" ${on_ ? 'checked' : ''}><span>${l}<span class="sm dim" style="display:block">${h}</span></span></label></li>`;
    return (
      head(tr('make it yours'), tr('My <i>settings</i>')) +
      `<div class="cols"><div class="g" style="gap:20px">${card(`<span lang="en">${tr('Language')}</span>`, `<div class="row" role="group" aria-label="${tr('Language')}">${lang.NAMES.map(([k, t]) => btn('lang', k, t, '', `aria-pressed="${lang.now() === k}"`)).join('')}</div>`)}${card(tr('Look'), `<div class="sws" role="group" aria-label="${tr('Look')}">${[...THEMES, ['mine', 'My own colours', isHex(s.mbg) ? s.mbg : '#101a33', isHex(s.mhot) ? s.mhot : '#ff9f6b']].map(([k, t, b, h]) => `<button class="sw" data-a="look" data-id="${k}" aria-pressed="${s.look === k}"><i style="background:${b}"><i style="background:${h}"></i></i>${tr(t)}</button>`).join('')}</div>${s.look === 'mine' ? `<div class="ff">${f('mbg', tr('Background'), 'type="color"')}${f('mhot', tr('Accent'), 'type="color"')}</div><p class="sm dim">${tr('Text colours adjust by themselves, so everything stays readable.')}</p>` : ''}`)}${card(tr('Size of everything'), `<div class="row">${btn('zoom', (pref.zoom || 1) - 0.1, '−', '', `aria-label="${tr('Smaller')}"`)}<strong>${Math.round((pref.zoom || 1) * 100)}%</strong>${btn('zoom', (pref.zoom || 1) + 0.1, '+', '', `aria-label="${tr('Bigger')}"`)}${btn('zoom', 1, '100%')}</div><p class="sm dim">${tr('Ctrl and + or −, or Ctrl and the mouse wheel, works on every page.')}</p>`)}${card(tr('Names and numbers'), f('name', tr('What should I call you?'), 'maxlength="40"') + f('title', tr('Planner name'), 'maxlength="40"') + f('sign', tr('Money sign'), 'maxlength="5"') + f('water', tr('Glasses of water a day'), 'type="number" min="1" max="16"') + f('move', tr('Minutes of moving a day'), 'type="number" min="5" max="300"'))}
  ${card(tr('Reminders and Windows'), `<ul>${c('ring', s.ring, tr('Remind me about fixed times'), tr('Ten minutes before, and when it’s time to get ready. Bills on the day they’re due.'))}${c('ptray', pref.tray, tr('Keep running when I close the window'), tr('Needed for reminders. It sits by the clock.'))}${c('pauto', pref.autostart, tr('Start with Windows'), tr('Opens quietly in the background.'))}</ul><p class="sm">${pref.hotkey ? tr('Press Ctrl + Shift + Space anywhere and a small window opens for your thought.') : tr('Another program is using Ctrl + Shift + Space. Right-click the Lumi icon by the clock to catch a thought instead.')}</p>${btn('ping', '', tr('Send a test reminder'))}`)}
  ${card(
    tr('Phone'),
    `<ul>${c('phone', pref.phone, tr('Send reminders to my phone too'), tr('Uses ntfy, a free app. They arrive even when this computer is off, up to three days ahead.'))}${pref.phone ? c('phoneHide', pref.phoneHide, tr('Keep the details private'), tr('Your phone only says that something is coming up, not what.')) : ''}</ul>
    ${pref.phone ? `<ol class="steps"><li>${tr('Install <b>ntfy</b> from the App Store and allow notifications.')}</li><li>${tr('Tap <b>+</b> and type this code as the topic:')}<div class="row"><code id="topic">${esc(pref.phoneTopic)}</code>${btn('phoneCopy', '', tr('Copy'))}${btn('phoneNew', '', tr('New code'), 'txt')}</div></li><li>${btn('phoneTest', '', tr('Send a test to my phone'), 'go')}</li></ol><p class="sm dim">${tr('Treat the code like a password: anyone who has it can read these reminders. They pass through the ntfy.sh server.')}</p>${phoneErr ? `<p class="sm" role="status">${tr('Not every reminder reached ntfy. Lumi keeps trying.')}</p>` : ''}` : ''}`,
  )}
  ${card(tr('Your data'), `<p>${tr(pref.phone ? 'Everything stays in one file on this computer, except the reminders sent to your phone.' : 'Everything stays in one file on this computer.')} ${tr('A copy is made each day you open the app, and the last 14 are kept. “Save a backup” makes one file with your photos in it, too.')}</p><div class="row">${btn('expo', '', tr('Save a backup'))}${btn('impo', '', tr('Open a backup'))}${btn('fold_', '', tr('Open data folder'))}</div>`)}
  ${card(tr('Updates'), `<div id="upd" class="g" aria-live="polite">${newsBox()}</div><ul>${c('pnews', pref.news, tr('Tell me when there is a new version'), tr('Looks at GitHub twice a day. Nothing from your planner is sent, and nothing is downloaded until you press the button.'))}</ul>`)}</div>
  ${card(
    tr('Folders'),
    `<p>${tr('Click a folder’s picture to change its name, pattern, colours, emoji or photo. Untick folders you don’t need; nothing inside is deleted.')}</p><div class="row" role="group" aria-label="${tr('Shape')}"><span class="sm">${tr('Shape:')}</span>${[
      ['folder', 'Folder'],
      ['round', 'Circle'],
      ['square', 'Square'],
      ['heart', 'Heart'],
    ]
      .map(([k, t]) => btn('shape', k, tr(t), '', `aria-pressed="${s.shape === k}"`))
      .join(
        '',
      )}</div><ul id="folds"><li><span class="grow">${tr('Today banner')}</span><button data-a="pat" data-id="banner" class="fbtn" aria-label="${tr('Change the banner')}">${foldEl('banner')}</button></li>${FOLD.map(([k]) => `<li><label><input type="checkbox" data-a="fold" data-id="${k}" ${s.off.includes(k) ? '' : 'checked'}>${esc(fname(k))}</label><button data-a="pat" data-id="${k}" class="fbtn" aria-label="${tr('Change the look of {0}', esc(fname(k)))}">${foldEl(k)}</button></li>`).join('')}</ul>`,
  )}</div>`
    );
  },
};
function verse() {
  const v = all('verse'),
    x = v[Math.abs(diff('2027-01-01', today())) % v.length];
  return `<section class="card raspc"><p class="tag" style="color:#ffd3e2">${tr('verse of the day')}</p><h2><i>${esc(x.text)}</i></h2><p>${esc(x.ref)}</p></section>`;
}

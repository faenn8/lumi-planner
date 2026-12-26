'use strict';
// What every other part uses: dates in words, the kinds of entries, the saved data and questions about it.
/* ---------- helpers ---------- */
const $ = i => document.getElementById(i),
  esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
// for searching: "kave" finds "Kávé"
const plainer = s =>
  String(s ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
const { tr, loc } = lang,
  { THEMES, isHex } = themes;
const { pad, iso, dt, add, diff, monday, weekday, occurs, nextDue, parse, reminders, upcoming } = lib,
  today = () => iso(new Date());
const fmt = (s, o) => dt(s).toLocaleDateString(loc(), o),
  short = s => fmt(s, { day: 'numeric', month: 'short' }),
  long = s => fmt(s, { weekday: 'long', day: 'numeric', month: 'long' });
const near = s => {
  const n = diff(today(), s);
  return n === 0
    ? tr('Today')
    : n === 1
      ? tr('Tomorrow')
      : n === -1
        ? tr('Yesterday')
        : fmt(s, { weekday: 'short', day: 'numeric', month: 'short' });
};
const mins = m =>
    m < 60 ? tr('{0} min', m) : tr('{0} h', Math.floor(m / 60)) + (m % 60 ? ' ' + tr('{0} min', m % 60) : ''),
  cap1 = t => t && t[0].toLocaleUpperCase(loc()) + t.slice(1);
const wd1 = i => fmt(add('2027-01-04', i), { weekday: 'narrow' }); // the first letter of Monday and so on
const ls = {
  get(k) {
    try {
      return JSON.parse(localStorage.getItem(k));
    } catch {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
      return true;
    } catch {
      return false;
    }
  },
  del(k) {
    try {
      localStorage.removeItem(k);
    } catch {}
  },
};
const SLEEP = 24; // the most hours a night can have, the same everywhere
const TK = 'pinknight-timer';
const REP = [
  ['', 'Never'],
  ['d', 'Every day'],
  ['w', 'Every week'],
  ['b', 'Every two weeks'],
  ['m', 'Every month'],
  ['y', 'Every year'],
];
const STAGES = ['Idea', 'Scripting', 'Editing', 'Scheduled', 'Posted'];

/* what can be saved, and the form for each: [key,label,type,options] */
const K = {
  task: [
    'to-do',
    [
      ['text', 'What is it?', 'text'],
      ['day', 'Day', 'date'],
      [
        'min',
        'Your time guess',
        'sel',
        [
          [5, '5 min'],
          [15, '15 min'],
          [30, '30 min'],
          [60, '1 hour'],
          [120, '2 hours'],
        ],
      ],
      ['star', 'This one matters most', 'check'],
      ['steps', 'Tiny steps, one per line', 'lines'],
    ],
  ],
  event: [
    'date',
    [
      ['text', 'What is it?', 'text'],
      ['day', 'Day', 'date!'],
      ['time', 'Time, if any', 'time'],
      [
        'prep',
        'Getting ready and travel',
        'sel',
        [
          [0, 'None'],
          [15, '15 min'],
          [30, '30 min'],
          [45, '45 min'],
          [60, '1 hour'],
          [90, '1.5 hours'],
          [120, '2 hours'],
        ],
      ],
      ['rep', 'Repeats', 'sel', REP],
      ['wd', 'On these days', 'days'],
    ],
  ],
  bill: [
    'bill or subscription',
    [
      ['text', 'Name', 'text'],
      ['amount', 'Amount', 'num'],
      ['day', 'Next due', 'date!'],
      ['rep', 'Repeats', 'sel', REP.filter(r => r[0] !== 'd')],
      [
        'type',
        'Type',
        'sel',
        [
          ['bill', 'Bill'],
          ['sub', 'Subscription'],
          ['buy', 'Something I rebuy'],
        ],
      ],
    ],
  ],
  money: [
    'money entry',
    [
      ['text', 'What for?', 'text'],
      ['amount', 'Amount', 'num'],
      [
        'dir',
        'Direction',
        'sel',
        [
          ['out', 'Spent'],
          ['in', 'Came in'],
        ],
      ],
      ['day', 'Day', 'date!'],
      ['cat', 'Category', 'text?'],
    ],
  ],
  budget: [
    'budget',
    [
      ['text', 'Category', 'text'],
      ['amount', 'Limit each month', 'num'],
    ],
  ],
  saving: [
    'savings goal',
    [
      ['text', 'Saving for', 'text'],
      ['saved', 'Saved so far', 'num'],
      ['amount', 'Goal', 'num'],
    ],
  ],
  habit: [
    'habit',
    [
      ['text', 'Habit', 'text'],
      ['goal', 'Times a week', 'sel', [1, 2, 3, 4, 5, 6, 7].map(n => [n, n + ''])],
    ],
  ],
  routine: [
    'routine',
    [
      ['text', 'Name', 'text'],
      [
        'when',
        'Clears itself',
        'sel',
        [
          ['d', 'Every day'],
          ['w', 'Every week'],
          ['m', 'Every month'],
        ],
      ],
      ['steps', 'Steps, one per line', 'lines'],
    ],
  ],
  since: [
    'day counter',
    [
      ['text', 'Days since…', 'text'],
      ['day', 'Counting from', 'date!'],
      ['best', 'Longest so far, in days', 'num'],
    ],
  ],
  map: ['map', [['text', 'What is this map about?', 'text']]],
  book: [
    'book',
    [
      ['text', 'Title', 'text'],
      ['author', 'Author', 'text?'],
      [
        'status',
        'Where is it?',
        'sel',
        [
          ['next', 'Up next'],
          ['reading', 'Reading now'],
          ['done', 'Finished'],
        ],
      ],
      ['at', 'Page you are on', 'num'],
      ['pages', 'Pages in total', 'num'],
    ],
  ],
  vision: [
    'dream',
    [
      ['text', 'Caption', 'text'],
      ['photo', 'Photo', 'photo'],
    ],
  ],
  goal: [
    'goal',
    [
      ['text', 'Goal', 'text'],
      ['steps', 'Steps, one per line', 'lines'],
    ],
  ],
  bucket: ['bucket list idea', [['text', 'I want to…', 'text']]],
  person: [
    'person',
    [
      ['text', 'Name', 'text'],
      ['day', 'Birthday', 'date'],
      ['note', 'Gift ideas, things to remember', 'area'],
    ],
  ],
  trip: [
    'trip',
    [
      ['text', 'Where to?', 'text'],
      ['day', 'Leaving', 'date'],
      ['note', 'Packing and notes', 'area'],
    ],
  ],
  journal: [
    'journal page',
    [
      ['text', 'Title', 'text'],
      ['day', 'Day', 'date!'],
      ['note', 'Write', 'area'],
    ],
  ],
  wish: [
    'wish',
    [
      ['text', 'What is it?', 'text'],
      ['amount', 'Price', 'num'],
    ],
  ],
  post: [
    'post',
    [
      ['text', 'Idea', 'text'],
      ['stage', 'Stage', 'sel', STAGES.map(s => [s, s])],
      ['day', 'Posting day', 'date'],
      ['note', 'Notes', 'area'],
    ],
  ],
  verse: [
    'verse',
    [
      ['text', 'Verse', 'area!'],
      ['ref', 'Where it is from', 'text?'],
    ],
  ],
  prayer: [
    'prayer',
    [
      ['text', 'Prayer', 'text'],
      ['note', 'Notes', 'area'],
    ],
  ],
};
const FOLD = [
  ['year', 'My 2027'],
  ['maps', 'Maps'],
  ['vision', 'Vision board'],
  ['library', 'Library'],
  ['habits', 'Habits'],
  ['routines', 'Routines'],
  ['money', 'Money'],
  ['health', 'Health'],
  ['personal', 'Personal life'],
  ['buys', 'Things I buy'],
  ['content', 'Content and social'],
  ['faith', 'Faith'],
];
const YEAR = () => Math.max(2027, +today().slice(0, 4)); // the planner starts with 2027 and moves on with the calendar
const PAGES = ['today', 'week', 'calendar', 'thoughts', 'setup', ...FOLD.map(f => f[0])];
const AREAS = ['Body', 'Mind', 'Money', 'Work', 'Love', 'Family', 'Fun', 'Growth'],
  MOODS = ['Great', 'Good', 'Meh', 'Rough'];
const ICON = {
  today: 'M3 11l9-8 9 8v10h-6v-6H9v6H3z',
  week: 'M4 6h16M4 12h16M4 18h10',
  calendar: 'M4 5h16v16H4zM4 10h16M9 2v5M15 2v5',
  thoughts: 'M4 4h16v12h-9l-5 5v-5H4z',
  folders: 'M3 6h7l2 3h9v11H3z',
  setup: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6',
};
const ico = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;

/* ---------- data: one small document per item ---------- */
const S = new Map(),
  api = window.planner;
let ready = false,
  undo = null,
  pref = {},
  news = {}, // what is known about a newer version
  saving = false,
  again = false,
  failed = false;
const all = k =>
  [...S]
    .filter(([, d]) => d.k === k)
    .map(([id, d]) => ({ id, ...d }))
    .sort((a, b) => (a.at0 || 0) - (b.at0 || 0));
const doc = (id, b) => structuredClone(S.get(id) || b);
const set_ = () => ({
  name: '',
  title: 'Lumi',
  look: 'night',
  sign: 'Ft',
  water: 8,
  move: 30,
  ring: true,
  off: ['content', 'faith'],
  pat: {},
  fold: {},
  shape: 'folder',
  mbg: '#101a33',
  mhot: '#ff9f6b',
  ...S.get('settings'),
});
function say(t, b) {
  $('note').hidden = !t;
  $('note').textContent = t || '';
  if (b) {
    const e = document.createElement('button');
    e.textContent = b[1];
    e.dataset.a = b[0];
    $('note').append(e);
  }
}
let retryT;
async function save() {
  // one write at a time; the newest state always wins
  if (saving) {
    again = true;
    return;
  }
  saving = true;
  do {
    again = false;
    try {
      await api.save(Object.fromEntries(S));
      if (failed) {
        failed = false;
        say('');
      }
    } catch {
      failed = true;
      say(tr('Your last changes could not be saved to disk.'), ['retry', tr('Try again')]);
      clearTimeout(retryT);
      retryT = setTimeout(() => failed && save(), 5000); // also by itself, in case nobody is looking
    }
  } while (again);
  saving = false;
}
function put(ch, msg) {
  const prev = ch.map(([id]) => [id, S.get(id) || null]);
  for (const [id, d] of ch) d ? S.set(id, d) : S.delete(id);
  save();
  if (msg) {
    undo = prev;
    toast(msg, true);
  } else if (Array.isArray(undo) && undo.some(([i]) => ch.some(([j]) => i === j))) {
    undo = null;
    $('toast').lastChild.hidden = true;
  }
  render();
  phoneSoon();
}
let tt;
function toast(m, u) {
  $('toast').firstChild.textContent = m;
  $('toast').lastChild.hidden = !u;
  $('toast').hidden = false;
  clearTimeout(tt);
  tt = setTimeout(() => ($('toast').hidden = true), 7000);
}
let n0 = 0;
const newId = k => k + '-' + Date.now().toString(36) + (n0++).toString(36) + Math.random().toString(36).slice(2, 5);
const mended = c =>
  [
    c.fixed && tr('{0} damaged entries were repaired.', c.fixed),
    c.lost && tr('{0} could not be read and were left out.', c.lost),
  ]
    .filter(Boolean)
    .join(' ');
const patch = (id, o) => [id, { ...doc(id), ...o }];

/* ---------- queries ---------- */
const dates = () => [
  ...all('event'),
  ...all('person')
    .filter(p => p.day)
    .map(p => ({ ...p, text: tr('{0}’s birthday', p.text), rep: 'y', time: '' })),
  ...all('trip').filter(t => t.day),
];
const on = (d, E = dates()) =>
  E.filter(e => occurs(e, d))
    .map(e => ({ ...e, on: d }))
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''));
const tasks = () => all('task').sort((a, b) => (b.star || 0) - (a.star || 0));
const dd = d => ({
  ...{ k: 'day', day: d, energy: 'ok', mood: '', water: 0, sleep: '', move: 0, h: [], ev: [], good: '' },
  ...structuredClone(S.get('day-' + d) || {}),
});
const cash = n => {
  const s = set_().sign,
    x = Math.round((+n || 0) * 100) / 100,
    minus = x < 0 ? '-' : '',
    v = Math.abs(x).toLocaleString(loc(), { minimumFractionDigits: Number.isInteger(x) ? 0 : 2 });
  return minus + (lang.now() === 'en' && /^[$£€¥]$/.test(s) ? s + v : v + '\u00a0' + s); // 4990 Ft never breaks in two
};
const due = () =>
  all('bill')
    .filter(b => !b.done)
    .sort((a, b) => a.day.localeCompare(b.day));
const rkey = (r, d) => (r.when === 'w' ? 'rt-w' + monday(d) : r.when === 'm' ? 'rt-m' + d.slice(0, 7) : 'rt-d' + d);
// what a routine step is called in the ticks: its text, and for the second "Drink water" its text and a number
const skeys = r => {
  const c = new Map();
  return r.steps.map(s => {
    const n = (c.get(s.t) || 0) + 1;
    c.set(s.t, n);
    return n > 1 ? s.t + '\n' + n : s.t;
  });
};
const rdone = (r, d) => {
  const k = skeys(r);
  return (S.get(rkey(r, d))?.d?.[r.id] || []).filter(t => k.includes(t));
};
const habWeek = (h, d) => {
  const m = monday(d);
  return [0, 1, 2, 3, 4, 5, 6].filter(i => S.get('day-' + add(m, i))?.h?.includes(h.id)).length;
};
const pat = id => 'p' + (set_().pat[id] ?? Math.max(0, ['banner', ...FOLD.map(f => f[0])].indexOf(id)) % 10);

const FN = Object.fromEntries(FOLD),
  fbase = k => (k === 'year' ? tr('My {0}', YEAR()) : tr(FN[k])),
  fname = k => set_().fold[k]?.name || fbase(k);
// how a folder looks: one of the ten patterns, someone's own two colours, or a photo
const skin = (id, c = '', f = set_().fold[id] || {}, p = pat(id)) => {
  const h = x => (isHex(x) ? x : '#ee6a9f');
  if (f.t === 'photo' && /^[0-9a-f-]{36}$/.test(f.photo || ''))
    return `class="${c}" style="background:center/cover url(photo/${f.photo})"`;
  return [0, 1, 2, 3].includes(f.t) ? `class="${c} t${f.t}" style="--a:${h(f.a)};--b:${h(f.b)}"` : `class="${c} ${p}"`;
};
const foldEl = (k, f = set_().fold[k] || {}, p = pat(k)) =>
  `<span ${skin(k, 'fold' + (k === 'banner' ? ' flat' : ''), f, p)}>${f.icon ? `<i>${esc(f.icon)}</i>` : ''}</span>`;

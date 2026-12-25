/* Looks at every field before the planner uses it. A file that was edited by hand, cut short, or made by another version
   must never leave an empty screen: what can be saved is repaired, what cannot is left out, and both are counted. */
(function (root) {
  const pad = n => String(n).padStart(2, '0');
  const real = s => {
    if (!/^\d{4}-\d\d-\d\d$/.test(s)) return false;
    const [y, m, d] = s.split('-').map(Number),
      x = new Date(y, m - 1, d);
    return y > 1800 && x.getMonth() === m - 1 && x.getDate() === d;
  };
  const ID = /^[\w-]{1,80}$/,
    UUID = /^[0-9a-f-]{36}$/,
    HEX = /^#[0-9a-f]{6}$/i,
    obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const str =
    (max = 20000) =>
    x =>
      typeof x === 'string' ? x.slice(0, max) : typeof x === 'number' ? String(x) : '';
  const date = x => (real(x) ? x : ''),
    must = (x, today) => (real(x) ? x : today);
  const time = x => (/^([01]\d|2[0-3]):[0-5]\d$/.test(x) ? x : '');
  const num = x => (x === '' || x == null || typeof x === 'boolean' || !Number.isFinite(+x) ? '' : +x);
  const of =
      (...l) =>
      x =>
        l.includes(x) ? x : l[0],
    bool = x => !!x;
  const steps = x =>
    (Array.isArray(x) ? x : [])
      .filter(s => obj(s) && (typeof s.t === 'string' || typeof s.t === 'number'))
      .map(s => ({ t: String(s.t), d: !!s.d }));
  const wdays = x =>
    x === undefined
      ? undefined
      : [...new Set((Array.isArray(x) ? x : []).filter(n => Number.isInteger(n) && n >= 0 && n < 7))].sort();
  const skips = x => (x === undefined ? undefined : (Array.isArray(x) ? x : []).filter(real));
  const list = x => (Array.isArray(x) ? x : []).filter(s => typeof s === 'string');
  const near = (a, b, d) => x => {
    const n = num(x);
    return n === '' ? d : Math.min(b, Math.max(a, n));
  };
  function nodes(x) {
    const L = (Array.isArray(x) ? x : [])
        .filter(n => obj(n) && ID.test(n.i) && n.i !== 'r' && typeof n.t === 'string')
        .map(n => ({ i: n.i, p: String(n.p), t: n.t })),
      by = new Map(L.map(n => [n.i, n]));
    for (const n of by.values()) {
      const seen = new Set([n.i]);
      let c = n;
      while (c.p !== 'r') {
        const up = by.get(c.p);
        if (!up || seen.has(up.i)) {
          c.p = 'r';
          break;
        }
        seen.add(up.i);
        c = up;
      }
    } // no lost bubbles, no circles
    return [...by.values()];
  }
  const REP = ['', 'd', 'w', 'b', 'm', 'y'],
    T = str(),
    OK = {
      task: { day: date, min: near(1, 1440, 15), star: x => (x ? 1 : 0), steps, someday: bool, doneDay: date },
      event: { day: must, time, prep: near(0, 1440, 0), rep: of(...REP), wd: wdays, ex: skips },
      bill: { amount: num, day: must, rep: of(...REP), type: of('bill', 'sub', 'buy'), doneDay: date },
      money: { amount: num, dir: of('out', 'in'), day: must, cat: T },
      budget: { amount: num },
      saving: { saved: num, amount: num },
      habit: { goal: near(1, 7, 7) },
      routine: { when: of('d', 'w', 'm'), steps },
      since: { day: must, best: num },
      map: { nodes },
      book: { author: T, status: of('next', 'reading', 'done'), at: num, pages: num },
      vision: { photo: x => (UUID.test(x) ? x : '') },
      goal: { steps },
      bucket: {},
      person: { day: date, note: T },
      trip: { day: date, note: T },
      journal: { day: must, note: T },
      wish: { amount: num },
      post: { stage: of('Idea', 'Scripting', 'Editing', 'Scheduled', 'Posted'), day: date, note: T },
      verse: { ref: T },
      prayer: { note: T },
    };
  const FOLDS = [
    'banner',
    'year',
    'maps',
    'vision',
    'library',
    'habits',
    'routines',
    'money',
    'health',
    'personal',
    'buys',
    'content',
    'faith',
  ];
  const look = x =>
    Object.fromEntries(
      Object.entries(obj(x) ? x : {})
        .filter(([k, f]) => FOLDS.includes(k) && obj(f))
        .map(([k, f]) => {
          const o = { name: str(30)(f.name), icon: str(16)(f.icon) };
          if (HEX.test(f.a)) o.a = f.a;
          if (HEX.test(f.b)) o.b = f.b;
          if (UUID.test(f.photo)) o.photo = f.photo;
          if ([0, 1, 2, 3].includes(f.t) || (f.t === 'photo' && o.photo)) o.t = f.t;
          return [k, o];
        }),
    );
  const SPECIAL = {
    settings: {
      name: str(40),
      title: str(40),
      look: str(20),
      sign: str(5),
      water: x => Math.round(near(1, 16, 8)(x)),
      move: x => Math.round(near(5, 300, 30)(x)),
      ring: x => x !== false,
      off: list,
      pat: x =>
        Object.fromEntries(
          Object.entries(obj(x) ? x : {}).filter(
            ([k, v]) => FOLDS.includes(k) && Number.isInteger(v) && v >= 0 && v < 10,
          ),
        ),
      fold: look,
      shape: of('folder', 'round', 'square', 'heart'),
      mbg: x => (HEX.test(x) ? x : '#101a33'),
      mhot: x => (HEX.test(x) ? x : '#ff9f6b'),
    },
    day: {
      energy: of('ok', 'low', 'high'),
      mood: of('', 'Great', 'Good', 'Meh', 'Rough'),
      water: near(0, 99, 0),
      sleep: x => {
        const n = num(x);
        return n > 0 ? Math.min(24, n) : '';
      },
      move: near(0, 1440, 0),
      h: list,
      ev: list,
      good: T,
    },
    week: { win: T },
    month: { goals: T, refl: T },
    wheel: {
      v: x =>
        Object.fromEntries(
          Object.entries(obj(x) ? x : {})
            .filter(([, v]) => num(v) !== '')
            .map(([k, v]) => [k, Math.min(10, Math.max(1, +v))]),
        ),
    },
    rt: { d: x => Object.fromEntries(Object.entries(obj(x) ? x : {}).map(([k, v]) => [k, list(v)])) },
  };
  const HOME = {
    settings: /^settings$/,
    wheel: /^wheel$/,
    day: /^day-\d{4}-\d\d-\d\d$/,
    week: /^week-\d{4}-\d\d-\d\d$/,
    month: /^month-\d{4}-\d\d$/,
    rt: /^rt-[dwm]\d{4}-\d\d(-\d\d)?$/,
  };

  // { data, fixed, lost }: fixed had a field put right, lost could not be read at all
  function check(all, now = new Date()) {
    const today = now.getFullYear() + '-' + pad(now.getMonth() + 1) + '-' + pad(now.getDate()),
      data = {};
    let fixed = 0,
      lost = 0,
      n = 0;
    for (const [id, d] of Object.entries(obj(all) ? all : {})) {
      if (!obj(d) || typeof d.k !== 'string') {
        lost++;
        continue;
      }
      const sp = Object.hasOwn(SPECIAL, d.k) && SPECIAL[d.k],
        spec = sp || (Object.hasOwn(OK, d.k) && OK[d.k]);
      if (!spec) {
        if (ID.test(id)) data[id] = d;
        else lost++;
        continue;
      } // a kind from a newer version: kept, not shown
      if (sp && !HOME[d.k].test(id)) {
        lost++;
        continue;
      }
      const text = str(20000)(d.text).trim();
      if (!sp && !text) {
        lost++;
        continue;
      }
      const o = { ...d };
      if (!sp) {
        o.text = text;
        o.at0 = Number.isFinite(d.at0) ? d.at0 : 0;
        o.done = !!d.done;
      }
      // a field nobody filled in is fine as long as the planner can do without it
      for (const k in spec) {
        const need = spec[k] === must || spec[k] === steps || spec[k] === nodes || Array.isArray(spec[k](undefined));
        if (d[k] !== undefined || need) o[k] = spec[k](d[k], today);
      }
      if (d.k === 'day') o.day = id.slice(4);
      if (d.k === 'bill' && o.dom !== undefined && !(o.dom >= 1 && o.dom <= 31)) delete o.dom;
      const plain = x => (typeof x === 'string' || typeof x === 'number' ? String(x) : JSON.stringify(x)); // the forms store "15", which is as good as 15
      const same = Object.keys(o).every(
        k =>
          plain(o[k]) === plain(d[k]) ||
          (d[k] === undefined &&
            ['at0', 'done', 'steps', 'nodes', 'h', 'ev', 'off', 'day'].includes(k) &&
            !(k === 'day' && spec.day === must)),
      );
      if (!same) fixed++;
      data[ID.test(id) ? id : `${d.k}-fixed${++n}`] = o;
    }
    return { data, fixed, lost };
  }
  const out = { check, KINDS: Object.keys(OK), uses: (k, f) => f in OK[k] };
  if (typeof module !== 'undefined') module.exports = out;
  else root.checker = out;
})(typeof window === 'undefined' ? globalThis : window);

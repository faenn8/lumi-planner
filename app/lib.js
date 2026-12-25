/* Pure date and text logic. No screen, no storage, so it can be tested with `npm test`. */
(function (root) {
const pad = n => String(n).padStart(2, '0');
const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const dt = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const add = (s, n) => { const d = dt(s); d.setDate(d.getDate() + n); return iso(d); };
const diff = (a, b) => Math.round((dt(b) - dt(a)) / 864e5);
const lastDay = (y, m) => new Date(y, m + 1, 0).getDate();
const weekday = s => (dt(s).getDay() + 6) % 7; // 0 = Monday
const monday = s => add(s, -weekday(s));

/* Does a dated thing fall on this day? rep: '' never, d daily, w weekly, m monthly, y yearly. */
function occurs(e, day) {
  if (!e.day || day < e.day) return false;
  if (day === e.day || e.rep === 'd') return true;
  if (!e.rep) return false;
  if (e.rep === 'w') return diff(e.day, day) % 7 === 0;
  const a = dt(e.day), b = dt(day);
  return (e.rep === 'm' || a.getMonth() === b.getMonth()) && b.getDate() === Math.min(a.getDate(), lastDay(b.getFullYear(), b.getMonth()));
}

/* Next date of a bill. dom remembers "the 31st" through short months. */
function nextDue(b) {
  if (b.rep === 'w') return add(b.day, 7);
  const d = dt(b.day), t = new Date(d.getFullYear(), d.getMonth() + (b.rep === 'y' ? 12 : 1), 1);
  t.setDate(Math.min(b.dom || d.getDate(), lastDay(t.getFullYear(), t.getMonth())));
  return iso(t);
}

const WD = [['mon', 'monday', 'hétfő', 'hétfőn'], ['tue', 'tues', 'tuesday', 'kedd', 'kedden'], ['wed', 'wednesday', 'szerda', 'szerdán'], ['thu', 'thur', 'thurs', 'thursday', 'csütörtök', 'csütörtökön'], ['fri', 'friday', 'péntek', 'pénteken'], ['sat', 'saturday', 'szombat', 'szombaton'], ['sun', 'sunday', 'vasárnap']];
const MO = [['jan', 'january', 'január'], ['feb', 'february', 'február', 'febr'], ['mar', 'march', 'március', 'márc'], ['apr', 'april', 'április', 'ápr'], ['may', 'május', 'máj'], ['jun', 'june', 'június', 'jún'], ['jul', 'july', 'július', 'júl'], ['aug', 'august', 'augusztus'], ['sep', 'sept', 'september', 'szeptember', 'szept'], ['oct', 'october', 'október', 'okt'], ['nov', 'november'], ['dec', 'december']];
const alt = a => a.flat().sort((x, y) => y.length - x.length).join('|');
const B = '(?<![\\p{L}\\d])', Z = '(?![\\p{L}\\d])';
const idx = (T, w) => T.findIndex(l => l.includes(w.toLowerCase()));

/* "dentist tue 4pm", "gym every mon wed fri 7am", "fogorvos kedden 16:00", "buy flowers" */
function parse(line, base) {
  let s = ' ' + line.trim() + ' ', day = '', time = '', rep = '', days = [], m;
  const cut = re => { const x = s.match(re); if (x) s = s.slice(0, x.index) + ' ' + s.slice(x.index + x[0].length); return x; };
  const hm = (h, mi) => { if (h < 24 && mi < 60) time = pad(h) + ':' + pad(mi); };
  if ((m = cut(new RegExp(B + '(?:at |@)?(1[0-2]|0?[1-9])(?::([0-5]\\d))?\\s?(am|pm)' + Z, 'iu')))) hm(+m[1] % 12 + (/pm/i.test(m[3]) ? 12 : 0), +(m[2] || 0));
  else if ((m = cut(new RegExp(B + '(?:(délután|du\\.?|este|reggel|délelőtt|de\\.?) )?(?:at |@)?([01]?\\d|2[0-3])(?::([0-5]\\d)(?:-?kor|-r[ae])?|-?kor|-r[ae](?! ?\\p{L}+ (?:db|fő)))' + Z, 'iu')))) hm(+m[2] + (/^(délután|du|este)/i.test(m[1] || '') && +m[2] < 12 ? 12 : 0), +(m[3] || 0));
  if (cut(new RegExp(B + '(?:every ?day|daily|minden ?nap|naponta)' + Z, 'iu'))) rep = 'd';
  if (cut(new RegExp(B + '(?:day after tomorrow|holnapután)' + Z, 'iu'))) day = add(base, 2);
  else if (cut(new RegExp(B + '(?:tomorrow|holnap)' + Z, 'iu'))) day = add(base, 1);
  else if (cut(new RegExp(B + '(?:today|tonight|ma)' + Z, 'iu'))) day = base;
  if ((m = cut(/(?<!\d)(20\d\d)-(\d\d)-(\d\d)(?!\d)/)) && iso(dt(m[0])) === m[0]) day = m[0];
  const mo = alt(MO);
  let a = cut(new RegExp(B + '(?:on )?(' + mo + ')\\.? (\\d{1,2})(?:st|nd|rd|th|-?[aáeé]n|\\.)?' + Z, 'iu')), mi, dn;
  if (a) { mi = idx(MO, a[1]); dn = +a[2]; } else if ((a = cut(new RegExp(B + '(?:on )?(\\d{1,2})(?:st|nd|rd|th)? (' + mo + ')' + Z, 'iu')))) { mi = idx(MO, a[2]); dn = +a[1]; }
  if (a) { let y = dt(base).getFullYear(); if (dn && dn <= lastDay(y, mi)) { day = iso(new Date(y, mi, dn)); if (day < base) day = iso(new Date(y + 1, mi, dn)); } else s += a[0]; }
  const every = new RegExp(B + '(?:every|minden)' + Z, 'iu').test(s);
  const list = alt(WD), run = new RegExp(B + '(?:(?:every|minden|on|next) )?((?:' + list + ')(?:(?:,| and| és)? (?:' + list + '))*)(?=\\s*$)', 'iu');
  const full = new RegExp(B + '(?:(?:every|minden|on|next) )?((?:' + alt(WD.map(l => l.filter(w => w.length > 5 || /[^a-z]/.test(w) || w === 'kedd' || w === 'szerda'))) + ')(?:(?:,| and| és)? (?:' + list + '))*)' + Z, 'iu');
  s = ' ' + s.replace(/\s+/g, ' ').trim() + ' ';
  // Short names (sun, sat) only count at the end of the line or after "every", so "buy sun cream" stays a to-do.
  const w = cut(run) || cut(full) || (every && cut(new RegExp(B + '(?:every|minden) ((?:' + list + ')(?:(?:,| and| és)? (?:' + list + '))*)' + Z, 'iu')));
  if (w) { days = [...new Set(w[1].match(new RegExp(list, 'giu')).map(x => idx(WD, x)))]; if (every) rep = 'w'; }
  if (days.length && !day) { const next = days.map(d => add(base, (d - weekday(base) + 7) % 7)); day = next.sort()[0]; days = next; } else days = day ? [day] : [];
  if ((time || rep) && !day) { day = base; days = [base]; }
  const text = s.replace(/\s+/g, ' ').replace(/^[\s,–-]+|[\s,–-]+$/g, '').replace(/ (?:at|on|every|minden)$/i, '') || line.trim();
  return { text, day, time, rep, days };
}

/* Reminders that should ring now: when to start getting ready, and ten minutes before. */
function reminders(events, now) {
  const out = [], t0 = iso(now);
  for (const day of [t0, add(t0, 1)]) for (const e of events) {
    if (!e.time || !occurs(e, day)) continue;
    const [h, m] = e.time.split(':').map(Number), at = dt(day); at.setHours(h, m);
    const L = [['soon', 10, `At ${e.time}. Ten minutes to go.`]];
    if (+e.prep > 10) L.push(['ready', +e.prep, `Start getting ready now. It is at ${e.time}.`]);
    for (const [kind, before, body] of L) { const late = now - (at - before * 6e4); if (late >= 0 && late < Math.min(before, 10) * 6e4) out.push({ key: [e.id, day, e.time, kind].join('|'), title: e.text, body: kind === 'soon' && late > 9e4 ? `At ${e.time}. Starting soon.` : body, at: at - before * 6e4 }); }
  }
  return out;
}
// everything that should reach the phone in the next `hours`, with the moment it is due.
// Something added at the last minute has its moment behind it already; reminders() still lists it, so it goes out at once.
function upcoming(events, now, hours) {
  const out = reminders(events, now), t0 = iso(now), end = +now + hours * 36e5;
  for (let day = t0; +dt(day) < end + 864e5; day = add(day, 1)) for (const e of events) {
    if (!e.time || !occurs(e, day)) continue;
    const [h, m] = e.time.split(':').map(Number), at = dt(day); at.setHours(h, m);
    for (const [kind, before, body] of [['soon', 10, `At ${e.time}. Ten minutes to go.`], ...(+e.prep > 10 ? [['ready', +e.prep, `Start getting ready now. It is at ${e.time}.`]] : [])]) {
      const due = at - before * 6e4; if (due > +now && due < end) out.push({ key: [e.id, day, e.time, kind].join('|'), title: e.text, body, at: due });
    }
  }
  return out;
}
const lib = { pad, iso, dt, add, diff, monday, weekday, occurs, nextDue, parse, reminders, upcoming };
if (typeof module !== 'undefined') module.exports = lib; else root.lib = lib;
})(typeof window === 'undefined' ? globalThis : window);

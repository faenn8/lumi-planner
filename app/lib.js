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

const WD = [['mon', 'montag', 'monday', 'hétfő', 'hétfőn'], ['tue', 'dienstag', 'tues', 'tuesday', 'kedd', 'kedden'], ['wed', 'mittwoch', 'wednesday', 'szerda', 'szerdán'], ['thu', 'donnerstag', 'thur', 'thurs', 'thursday', 'csütörtök', 'csütörtökön'], ['fri', 'freitag', 'friday', 'péntek', 'pénteken'], ['sat', 'samstag', 'saturday', 'szombat', 'szombaton'], ['sun', 'sonntag', 'sunday', 'vasárnap']];
const MO = [['jan', 'januar', 'january', 'január'], ['feb', 'februar', 'february', 'február', 'febr'], ['mar', 'märz', 'march', 'március', 'márc'], ['apr', 'april', 'április', 'ápr'], ['may', 'mai', 'május', 'máj'], ['jun', 'juni', 'june', 'június', 'jún'], ['jul', 'juli', 'july', 'július', 'júl'], ['aug', 'august', 'augusztus'], ['sep', 'sept', 'september', 'szeptember', 'szept'], ['oct', 'oktober', 'october', 'október', 'okt'], ['nov', 'november'], ['dec', 'dezember', 'december']];
const alt = a => a.flat().sort((x, y) => y.length - x.length).join('|');
const B = '(?<![\\p{L}\\d])', Z = '(?![\\p{L}\\d])';
const idx = (T, w) => T.findIndex(l => l.includes(w.toLowerCase()));

/* "3 perc múlva", "másfél óra múlva", "in 20 minutes", "in einer halben Stunde", "két nap múlva": counted from now. */
const NUM = { egy: 1, két: 2, kettő: 2, három: 3, négy: 4, öt: 5, hat: 6, hét: 7, nyolc: 8, kilenc: 9, tíz: 10, tizenöt: 15, húsz: 20, harminc: 30, negyven: 40, ötven: 50, fél: .5, másfél: 1.5, negyed: .25, háromnegyed: .75,
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30, 'half an': .5, 'half a': .5,
  ein: 1, eine: 1, einer: 1, einem: 1, zwei: 2, drei: 3, vier: 4, fünf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, zwanzig: 20, dreißig: 30, 'einer halben': .5, 'einer viertel': .25, anderthalb: 1.5 };
const UNIT = { perc: 1, percen: 1, p: 1, minutes: 1, minute: 1, mins: 1, min: 1, minuten: 1, óra: 60, ora: 60, hours: 60, hour: 60, hrs: 60, hr: 60, h: 60, stunden: 60, stunde: 60, nap: 1440, days: 1440, day: 1440, tagen: 1440, tag: 1440, hét: 10080, het: 10080, weeks: 10080, week: 10080, wochen: 10080, woche: 10080 };
const AMT = '(\\d+(?:[.,]\\d+)?|' + alt(Object.keys(NUM)) + ') ?(' + alt(Object.keys(UNIT)) + ')', TWO = AMT + '(?:,? (?:(?:és|and|und) )?' + AMT + ')?';
const REL = [new RegExp(B + TWO + ' (?:múlva|mulva)' + Z, 'iu'), new RegExp(B + 'in ' + TWO + Z, 'iu')];

/* "dentist tue 4pm", "gym every mon wed fri 7am", "fogorvos kedden 16:00", "buy flowers" */
function parse(line, base, now = new Date()) {
  let s = ' ' + line.trim() + ' ', day = '', time = '', rep = '', days = [], rel = false, m;
  const cut = re => { const x = s.match(re); if (x) s = s.slice(0, x.index) + ' ' + s.slice(x.index + x[0].length); return x; };
  const hm = (h, mi) => { if (h < 24 && mi < 60) time = pad(h) + ':' + pad(mi); };
  if ((m = cut(REL[0]) || cut(REL[1]))) {
    const n = x => NUM[x.toLowerCase()] ?? parseFloat(x.replace(',', '.')), u = x => UNIT[x.toLowerCase()], us = [u(m[2]), ...(m[4] ? [u(m[4])] : [])], total = n(m[1]) * us[0] + (m[4] ? n(m[3]) * us[1] : 0);
    if (total > 0 && total < 5e6) {
      if (us.every(x => x >= 1440)) day = add(iso(now), Math.round(total / 1440));
      else { const t = new Date(Math.ceil((+now + total * 6e4) / 6e4) * 6e4); day = iso(t); time = pad(t.getHours()) + ':' + pad(t.getMinutes()); rel = true; }
    }
  }
  if (rel);
  else if ((m = cut(new RegExp(B + '(?:at |@)?(1[0-2]|0?[1-9])(?::([0-5]\\d))?\\s?(am|pm)' + Z, 'iu')))) hm(+m[1] % 12 + (/pm/i.test(m[3]) ? 12 : 0), +(m[2] || 0));
  else if ((m = cut(new RegExp(B + '(?:(délután|du\\.?|este|reggel|délelőtt|de\\.?) )?(?:at |um |@)?([01]?\\d|2[0-3])(?::([0-5]\\d)(?:-?kor|-r[ae]| uhr)?|-?kor| uhr|-r[ae](?! ?\\p{L}+ (?:db|fő)))' + Z, 'iu')))) hm(+m[2] + (/^(délután|du|este)/i.test(m[1] || '') && +m[2] < 12 ? 12 : 0), +(m[3] || 0));
  if (cut(new RegExp(B + '(?:every ?day|daily|minden ?nap|naponta|jeden tag|täglich)' + Z, 'iu'))) rep = 'd';
  if (day);
  else if (cut(new RegExp(B + '(?:day after tomorrow|holnapután|übermorgen)' + Z, 'iu'))) day = add(base, 2);
  else if (cut(new RegExp(B + '(?:tomorrow|holnap|morgen)' + Z, 'iu'))) day = add(base, 1);
  else if (cut(new RegExp(B + '(?:today|tonight|ma|heute)' + Z, 'iu'))) day = base;
  if ((m = cut(/(?<!\d)(20\d\d)-(\d\d)-(\d\d)(?!\d)/)) && iso(dt(m[0])) === m[0]) day = m[0];
  const mo = alt(MO);
  let a = cut(new RegExp(B + '(?:on |am )?(' + mo + ')\\.? (\\d{1,2})(?:st|nd|rd|th|-?[aáeé]n|\\.)?' + Z, 'iu')), mi, dn;
  if (a) { mi = idx(MO, a[1]); dn = +a[2]; } else if ((a = cut(new RegExp(B + '(?:on |am )?(\\d{1,2})(?:st|nd|rd|th|\\.)? (' + mo + ')' + Z, 'iu')))) { mi = idx(MO, a[2]); dn = +a[1]; }
  if (a) { let y = dt(base).getFullYear(); if (dn && dn <= lastDay(y, mi)) { day = iso(new Date(y, mi, dn)); if (day < base) day = iso(new Date(y + 1, mi, dn)); } else s += a[0]; }
  const every = new RegExp(B + '(?:every|minden|jeden)' + Z, 'iu').test(s);
  const list = alt(WD), run = new RegExp(B + '(?:(?:every|minden|jeden|on|am|next) )?((?:' + list + ')(?:(?:,| and| és)? (?:' + list + '))*)(?=\\s*$)', 'iu');
  const full = new RegExp(B + '(?:(?:every|minden|jeden|on|am|next) )?((?:' + alt(WD.map(l => l.filter(w => w.length > 5 || /[^a-z]/.test(w) || w === 'kedd' || w === 'szerda'))) + ')(?:(?:,| and| és)? (?:' + list + '))*)' + Z, 'iu');
  s = ' ' + s.replace(/\s+/g, ' ').trim() + ' ';
  // Short names (sun, sat) only count at the end of the line or after "every", so "buy sun cream" stays a to-do.
  const w = cut(run) || cut(full) || (every && cut(new RegExp(B + '(?:every|minden|jeden) ((?:' + list + ')(?:(?:,| and| és)? (?:' + list + '))*)' + Z, 'iu')));
  if (w) { days = [...new Set(w[1].match(new RegExp(list, 'giu')).map(x => idx(WD, x)))]; if (every) rep = 'w'; }
  if (days.length && !day) { const next = days.map(d => add(base, (d - weekday(base) + 7) % 7)); day = next.sort()[0]; days = next; } else days = day ? [day] : [];
  if ((time || rep) && !day) { day = base; days = [base]; }
  const text = s.replace(/\s+/g, ' ').replace(/^[\s,–-]+|[\s,–-]+$/g, '').replace(/ (?:at|on|every|minden|jeden|um|am)$/i, '') || line.trim();
  return { text, day, time, rep, days, rel };
}

const plainText = (s, ...a) => s.replace(/\{(\d)\}/g, (_, i) => a[i]); // the page passes its translator instead
/* Reminders that should ring now: when to start getting ready, and ten minutes before. */
function reminders(events, now, tr = plainText) {
  const out = [], t0 = iso(now);
  for (const day of [t0, add(t0, 1)]) for (const e of events) {
    if (!e.time || !occurs(e, day)) continue;
    const [h, m] = e.time.split(':').map(Number), at = dt(day); at.setHours(h, m);
    const L = [['soon', 10, tr('At {0}. Ten minutes to go.', e.time)]];
    if (+e.prep > 10) L.push(['ready', +e.prep, tr('Start getting ready now. It is at {0}.', e.time)]);
    for (const [kind, before, body] of L) { const late = now - (at - before * 6e4); if (late >= 0 && late < Math.min(before, 10) * 6e4) out.push({ key: [e.id, day, e.time, kind].join('|'), title: e.text, body: kind === 'soon' && late > 9e4 ? tr('At {0}. Starting soon.', e.time) : body, at: at - before * 6e4 }); }
  }
  return out;
}
// everything that should reach the phone in the next `hours`, with the moment it is due.
// Something added at the last minute has its moment behind it already; reminders() still lists it, so it goes out at once.
function upcoming(events, now, hours, tr = plainText) {
  const out = reminders(events, now, tr), t0 = iso(now), end = +now + hours * 36e5;
  for (let day = t0; +dt(day) < end + 864e5; day = add(day, 1)) for (const e of events) {
    if (!e.time || !occurs(e, day)) continue;
    const [h, m] = e.time.split(':').map(Number), at = dt(day); at.setHours(h, m);
    for (const [kind, before, body] of [['soon', 10, tr('At {0}. Ten minutes to go.', e.time)], ...(+e.prep > 10 ? [['ready', +e.prep, tr('Start getting ready now. It is at {0}.', e.time)]] : [])]) {
      const due = at - before * 6e4; if (due > +now && due < end) out.push({ key: [e.id, day, e.time, kind].join('|'), title: e.text, body, at: due });
    }
  }
  return out;
}
const lib = { pad, iso, dt, add, diff, monday, weekday, occurs, nextDue, parse, reminders, upcoming };
if (typeof module !== 'undefined') module.exports = lib; else root.lib = lib;
})(typeof window === 'undefined' ? globalThis : window);

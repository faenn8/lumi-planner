const test = require('node:test'),
  assert = require('node:assert/strict'),
  { parse, occurs, nextDue, add, diff, iso, reminders } = require('../app/lib.js');
const base = '2026-12-25'; // a Friday
const noon = new Date(2026, 11, 25, 12, 0),
  p = (s, o, b = base, now = noon, dm) => {
    const r = parse(s, b, now, dm);
    for (const k in o) assert.deepEqual(r[k], o[k], `${s} -> ${k}: ${JSON.stringify(r)}`);
  };
test('English sorting', () => {
  p('dentist tue 4pm', { text: 'dentist', day: '2026-12-29', time: '16:00', rep: '' });
  p('gym every mon wed fri 7am', {
    text: 'gym',
    time: '07:00',
    rep: 'w',
    days: ['2026-12-25', '2026-12-28', '2026-12-30'],
  });
  p('buy flowers', { text: 'buy flowers', day: '', time: '' });
  p('walk every day 6pm', { text: 'walk', rep: 'd', time: '18:00', day: base });
  p('lunch with Sam 1pm', { text: 'lunch with Sam', day: base, time: '13:00' });
  p('call Mum on Saturday at 10:30', { text: 'call Mum', day: '2026-12-26', time: '10:30' });
  p('renew passport jan 12', { text: 'renew passport', day: '2027-01-12', time: '' });
  p('party 31 dec 12am', { text: 'party', day: '2026-12-31', time: '00:00' });
});
test('Hungarian sorting', () => {
  p('fogorvos kedden 16:00', { text: 'fogorvos', day: '2026-12-29', time: '16:00' });
  p('edzés minden hétfő 18:30', { text: 'edzés', day: '2026-12-28', rep: 'w', time: '18:30' });
  p('holnap délután 4-kor kávé Annával', { text: 'kávé Annával', day: '2026-12-26', time: '16:00' });
  p('vitamin minden nap 8:00', { text: 'vitamin', rep: 'd', time: '08:00' });
  p('számla január 5', { text: 'számla', day: '2027-01-05' });
  p('mama felhívása', { text: 'mama felhívása', day: '' });
});
test('ordinary words are left alone', () => {
  p('buy sun cream', { text: 'buy sun cream', day: '' });
  p('buy 2 monitors', { text: 'buy 2 monitors', day: '' });
  p('read chapter 7', { text: 'read chapter 7', time: '' });
  p('february 31 thing', { text: 'february 31 thing', day: '', unsure: true });
  p('a mai 3 feladat', { text: 'a mai 3 feladat', day: '' });
  p('minden papírt vinni', { text: 'minden papírt vinni', rep: '' });
  p('hívni az 5 embert', { day: '', time: '' });
  p('tej 1.5 liter', { text: 'tej 1.5 liter', day: '', time: '' });
});
test('repeats and month ends', () => {
  assert.ok(occurs({ day: '2027-01-31', rep: 'm' }, '2027-02-28'));
  assert.ok(!occurs({ day: '2027-01-31', rep: 'm' }, '2027-03-30'));
  assert.ok(occurs({ day: '2024-02-29', rep: 'y' }, '2027-02-28'));
  assert.ok(!occurs({ day: '2027-01-02', rep: 'd' }, '2027-01-01'));
  assert.equal(nextDue({ day: '2027-01-31', rep: 'm', dom: 31 }), '2027-02-28');
  assert.equal(nextDue({ day: '2027-02-28', rep: 'm', dom: 31 }), '2027-03-31');
  assert.equal(diff('2027-03-27', '2027-03-29'), 2); // clocks change on the 28th
  assert.equal(add('2027-12-31', 1), '2028-01-01');
});
test('reminders', () => {
  const e = [{ id: 'a', text: 'Dentist', day: '2027-01-05', time: '16:00', prep: 45, rep: '' }],
    at = (h, m) => reminders(e, new Date(2027, 0, 5, h, m)).map(r => r.key.split('|')[3]);
  assert.deepEqual(at(15, 14), []);
  assert.deepEqual(at(15, 15), ['ready']);
  assert.deepEqual(at(15, 24), ['ready']);
  assert.deepEqual(at(15, 26), []);
  assert.deepEqual(at(15, 50), ['soon']);
  assert.deepEqual(at(16, 0), []);
  assert.equal(
    reminders([{ id: 'b', text: 'Late', day: '2027-01-06', time: '00:20', prep: 60 }], new Date(2027, 0, 5, 23, 21))
      .length,
    1,
  );
});
test('what the phone gets in advance', () => {
  const e = [
    { id: 'a', text: 'Dentist', day: '2027-01-05', time: '16:00', prep: 45, rep: '' },
    { id: 'b', text: 'Pills', day: '2027-01-01', time: '08:00', rep: 'd' },
    { id: 'c', text: 'All day', day: '2027-01-05', time: '' },
  ];
  const L = require('../app/lib.js').upcoming(e, new Date(2027, 0, 5, 9, 0), 71);
  assert.deepEqual(
    L.filter(r => r.title === 'Dentist')
      .map(r => r.at)
      .sort(),
    [+new Date(2027, 0, 5, 15, 15), +new Date(2027, 0, 5, 15, 50)],
  );
  assert.deepEqual(
    L.filter(r => r.title === 'Pills').map(r => new Date(r.at).getDate()),
    [6, 7, 8],
  );
  assert.equal(L.length, 5);
});
test('an event two minutes away still reaches the phone', () => {
  const now = new Date(2027, 0, 5, 21, 25),
    L = require('../app/lib.js').upcoming(
      [{ id: 'a', text: 'Test', day: '2027-01-05', time: '21:27', prep: 0, rep: '' }],
      now,
      71,
    );
  assert.equal(L.length, 1);
  assert.ok(L[0].at <= now);
  assert.match(L[0].body, /Starting soon/);
});

test('dates in numbers', () => {
  for (const d of [
    '2027.01.12',
    '2027. 01. 12.',
    '2027-01-12',
    '2027/01/12',
    '12.01.2027',
    '2027. január 12.',
    'January 12, 2027',
    '12. Januar 2027',
    '01.12.',
  ])
    p(d + ' 10:00 fogorvos', { text: 'fogorvos', day: '2027-01-12', time: '10:00' });
  p('fogorvos 2027.01.12 10:00', { text: 'fogorvos', day: '2027-01-12', time: '10:00' });
  p('Zahnarzt 12.01. 10:00', { day: '2027-01-12' }, base, noon, true);
  p('2027.13.40 10:00 valami', { unsure: true, text: '2027.13.40 10:00 valami' });
  p('5-én számla', { text: 'számla', day: '2027-01-05' });
  p('jövő hónap 28-án szerelő', { text: 'szerelő', day: '2027-01-28' });
});
test('next week, this week, every other week', () => {
  p('dinner next friday 7pm', { text: 'dinner', day: '2027-01-01', time: '19:00' });
  p('jövő kedden 10:00 fogorvos', { text: 'fogorvos', day: '2026-12-29' });
  p('jövő kedden 10:00 fogorvos', { text: 'fogorvos', day: '2027-01-05' }, '2026-12-28', new Date(2026, 11, 28, 12));
  p('jövő héten csütörtökön edzés', { text: 'edzés', day: '2026-12-31' });
  p('kedden 10:00 fogorvos', { day: '2026-12-29' }, '2026-12-28', new Date(2026, 11, 28, 12));
  p('edzés minden második hétfő 18:30', { text: 'edzés', day: '2026-12-28', rep: 'b', time: '18:30' });
  p('gym every other monday 7am', { text: 'gym', rep: 'b', day: '2026-12-28' });
  p('Müll jeden zweiten Montag', { text: 'Müll', rep: 'b' });
  p('kéthetente takarítás', { text: 'takarítás', rep: 'b', day: base });
  assert.ok(occurs({ day: '2026-12-28', rep: 'b' }, '2027-01-11'));
  assert.ok(!occurs({ day: '2026-12-28', rep: 'b' }, '2027-01-04'));
  assert.equal(nextDue({ day: '2026-12-28', rep: 'b' }), '2027-01-11');
  p('friday 10:00 call', { day: '2027-01-01' });
  p('friday 14:00 call', { day: base }); // it is noon on a Friday
  p('holnap 10:00 posta', { day: '2026-12-26' }, '2027-01-05');
  p('fri 8am standup', { text: 'standup', time: '08:00' });
});
test('repeats that can be said', () => {
  p('lakbér minden hónap 5-én', { text: 'lakbér', rep: 'm', day: '2027-01-05' });
  p('rent every month on the 5th', { text: 'rent', rep: 'm', day: '2027-01-05' });
  p('minden este 8-kor gyógyszer', { text: 'gyógyszer', rep: 'd', time: '20:00' });
  p('minden reggel 7:00 torna', { text: 'torna', rep: 'd', time: '07:00' });
  p('hétköznap 8:00 suli', {
    text: 'suli',
    rep: 'w',
    days: ['2026-12-25', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31'],
    day: '2026-12-25',
  });
  p('szemét péntekre', { text: 'szemét', day: base });
});
test('what cannot be expressed is never guessed', () => {
  for (const l of [
    'minden második nap 8:00 séta',
    'every third monday 9am',
    'minden hónap első hétfő 10:00',
    'last friday 5pm',
    'múlt kedden 10:00',
  ])
    p(l, { text: l, day: '', time: '', rep: '', unsure: true });
});
test('Hungarian clock words', () => {
  p('fogorvos fél 5-kor', { text: 'fogorvos', time: '16:30' });
  p('reggel fél 8-kor futás', { text: 'futás', time: '07:30' });
  p('este háromnegyed 8-kor mozi', { text: 'mozi', time: '19:45' });
  p('indulás negyed 9', { time: '08:15' }, base, new Date(2026, 11, 25, 7, 0));
  p('fogorvos 3-kor', { time: '15:00' });
  p('hajnali 3-kor repülő', { text: 'repülő', time: '03:00' });
  p('vonat 16.30-kor', { text: 'vonat', time: '16:30' });
  p('ma este 8', { time: '20:00', day: base });
  p('ebéd délben', { text: 'ebéd', time: '12:00' });
  p('buli éjfélkor', { text: 'buli', time: '00:00', day: '2026-12-26' });
  p('Tee um halb 5', { text: 'Tee', time: '16:30' });
  p('call at half past 4', { text: 'call', time: '16:30' });
  p('lunch quarter to 1pm', { time: '12:45' });
  p('Zug um 5 Uhr', { time: '05:00' });
});
test('a fraction right before an hour is not guessed', () => {
  for (const l of [
    'kedden 1/2 5-kor fodrász',
    'holnap 3/4 8-kor busz',
    'holnap 1/4 9-re orvos',
    'kedden ½ 5-kor fodrász',
    'kedden ¾ ötkor fodrász',
    'fodrász holnap 1/2 5',
    'minden nap 1/2 8-kor és 20:00-kor gyógyszer',
  ])
    p(l, { text: l, day: '', time: '', rep: '', unsure: true });
  p('1/2 kg liszt holnap 5-kor', { text: '1/2 kg liszt', day: '2026-12-26', time: '17:00' });
  p('gyógyszer 1/2 szem holnap 8:00', { text: 'gyógyszer 1/2 szem', time: '08:00' });
});
test('half of a longer wait is not the whole wait', () => {
  for (const l of [
    '1/2 óra múlva tea',
    'egy vagy két óra múlva séta',
    'egy és negyed óra múlva tea',
    '5-10-15 perc múlva tea',
    '2-3 nap múlva hívni anyát',
    'két és fél nap múlva hívni anyát',
  ])
    p(l, { text: l, day: '', time: '', rep: '', rel: false, unsure: true });
  p('fél óra múlva tea', { text: 'tea', rel: true });
  p('2 óra és 10 perc múlva tea', { text: 'tea', rel: true });
  p('Anna és Peti 10 perc múlva', { text: 'Anna és Peti', rel: true });
});
test('two and a half hours are counted whole', () => {
  p('két és fél óra múlva hívni anyát', { text: 'hívni anyát', day: base, time: '14:30', rel: true, unsure: false });
  p('hívni anyát 2 és fél óra múlva', { text: 'hívni anyát', time: '14:30', rel: true });
  p('Három és fél óra múlva mosás', { text: 'mosás', time: '15:30', rel: true });
  p('két és fél óra séta', { text: 'két és fél óra séta', time: '' });
});
test('of two waits the earlier one counts, so it is never late', () => {
  p('10-15 perc múlva tea', { text: 'tea', day: base, time: '12:10', rel: true, unsure: false });
  p('tea 5–10 perc múlva', { text: 'tea', time: '12:05', rel: true });
  p('1-2 óra múlva hívni anyát', { text: 'hívni anyát', time: '13:00', rel: true });
  p('tíz-tizenöt perc múlva tea', { text: 'tea', time: '12:10', rel: true });
  p('1,5-2 óra múlva mosás', { text: 'mosás', time: '13:30', rel: true });
  p('fél-egy óra múlva mosás', { text: 'mosás', time: '12:30', rel: true });
  p('2-2 és fél óra múlva mosás', { text: 'mosás', time: '14:00', rel: true });
  p('10-15 perc séta', { text: '10-15 perc séta', time: '' });
});
test('one time or another is not guessed', () => {
  for (const l of ['fogorvos holnap 5 vagy 6-kor', 'holnap 5-6-kor fogorvos', 'dentist tomorrow 5 or 6pm'])
    p(l, { text: l, day: '', time: '', rep: '', unsure: true });
  p('2 vagy 3 embert hívni holnap 6-kor', { text: '2 vagy 3 embert hívni', time: '06:00' });
});
test('"every" only counts right before the day', () => {
  p('minden számlát pénteken befizetni', { text: 'minden számlát befizetni', day: base, rep: '' });
  p('pay every bill on friday', { rep: '', day: base });
  p('edzés minden pénteken', { text: 'edzés', rep: 'w' });
  p('gym every mon wed fri 7am', { rep: 'w' });
});
test('hétfőnként and the like repeat', () => {
  p('hétfőnként 18:00 edzés', { text: 'edzés', time: '18:00', rep: 'w', day: '2026-12-28' });
  p('edzés keddenként és csütörtökönként 7:00', { text: 'edzés', rep: 'w', days: ['2026-12-29', '2026-12-31'] });
  p('esténként 8-kor gyógyszer', { text: 'gyógyszer', rep: 'd', time: '20:00' });
  p('mondays 9am standup', { text: 'standup', rep: 'w', day: '2026-12-28' });
  p('Müll montags', { text: 'Müll', rep: 'w' });
  p('hetenként takarítás', { rep: 'w' });
  p('naponként séta', { rep: 'd' });
});
test('how long something takes is not when it starts', () => {
  for (const l of ['film 2:15 hosszú', 'film 2:15 long', 'videó 1:30 hosszúságú', 'Film 2:15 lang'])
    p(l, { text: l, day: '', time: '' });
  p('film 2:15', { unsure: true, time: '' });
  p('film 02:15', { time: '02:15' });
  p('film 2:15-kor', { text: 'film', time: '14:15' });
  p('film éjjel 2:15', { time: '02:15' });
  p('call at 2:15', { text: 'call', time: '14:15' });
  p('film 20:15', { time: '20:15' });
  p('call 2:15pm', { time: '14:15' });
});
test('órakor', () => {
  p('vonat 4 órakor', { text: 'vonat', time: '16:00' });
  p('reggel 8 órakor vonat', { text: 'vonat', time: '08:00' });
  p('vonat holnap 16 órára', { text: 'vonat', time: '16:00', day: '2026-12-26' });
  p('vonat 16 óra 20 perckor', { text: 'vonat', time: '16:20' });
  p('8 óra alvás', { text: '8 óra alvás', time: '' });
});
test('one repeating event with several days, and days taken out', () => {
  const e = { day: '2026-12-28', rep: 'w', wd: [0, 2, 4], ex: ['2027-01-04'] },
    L = [];
  for (let i = 0; i < 14; i++) if (occurs(e, add('2026-12-28', i))) L.push(add('2026-12-28', i));
  assert.deepEqual(L, ['2026-12-28', '2026-12-30', '2027-01-01', '2027-01-06', '2027-01-08']);
  const b = { day: '2026-12-30', rep: 'b', wd: [0, 2] };
  assert.deepEqual(
    ['2026-12-30', '2027-01-04', '2027-01-06', '2027-01-11', '2027-01-13'].map(d => occurs(b, d)),
    [true, false, false, true, true],
  );
  assert.ok(!occurs({ day: '2026-12-25', rep: 'd', ex: ['2026-12-26'] }, '2026-12-26'));
  assert.equal(
    reminders([{ id: 'x', text: 'a', time: '10:00', ...e, ex: ['2026-12-28'] }], new Date(2026, 11, 28, 9, 52)).length,
    0,
  );
  assert.ok(occurs({ day: '2027-02-28', dom: 31, rep: 'm' }, '2027-03-31'));
  assert.ok(!occurs({ day: '2027-02-28', dom: 31, rep: 'm' }, '2027-03-28'));
  assert.equal(nextDue({ day: '2026-12-31', rep: 'd' }), '2027-01-01');
});

/* ---- found on the night of 26 December 2026 ---- */
const sat = '2026-12-26', // a Saturday, half past two in the afternoon
  half = new Date(2026, 11, 26, 14, 30),
  q = (s, o, now = half, dm) => p(s, o, iso(now), now, dm),
  same = s => q(s, { text: s, day: '', time: '', rep: '', unsure: true });
test('weeks ahead together with a weekday', () => {
  const mon = new Date(2026, 11, 28, 9, 0);
  q('két hét múlva szerda 10:00 orvos', { text: 'orvos', day: '2027-01-13', time: '10:00' }, mon);
  q('in two weeks on monday 10:00 doctor', { text: 'doctor', day: '2027-01-11' }, mon);
  same('két hét múlva szerda 10:00 orvos'); // on a Saturday this could be the 6th or the 13th
  same('3 nap múlva hétfőn buli'); // three days from now is a Tuesday
});
test('a date and a weekday that do not match are not guessed', () => {
  q('csütörtök december 31 buli', { text: 'buli', day: '2026-12-31' });
  same('szerda december 31 buli');
  same('friday jan 5 10:00 dentist');
});
test('a repeat that starts on a date falls on its own weekdays', () => {
  q('január 5-től minden kedden 18:00 edzés', { text: 'edzés', day: '2027-01-05', time: '18:00', rep: 'w' });
  q('január 5-től minden hétfőn 18:00 edzés', { text: 'edzés', day: '2027-01-11', time: '18:00', rep: 'w' });
  q('gym every mon wed 6pm jan 5', { text: 'gym', rep: 'w', day: '2027-01-06', days: ['2027-01-06', '2027-01-11'] });
});
test('endings on dates do not stay behind', () => {
  q('január 4-ig leadni a dolgozatot', { text: 'leadni a dolgozatot', day: '2027-01-04' });
  q('január 3án ebéd', { text: 'ebéd', day: '2027-01-03' });
  q('31én buli', { text: 'buli', day: '2026-12-31' });
  q('2027.01.12-ig befizetni', { text: 'befizetni', day: '2027-01-12' });
  same('január 5-től szabadság');
  same('január 5-től 10-ig szabadság');
});
test('the first of the month in words', () => {
  q('minden hónap elsején lakbér', { text: 'lakbér', day: '2027-01-01', rep: 'm' });
  q('május elseje majális', { text: 'majális', day: '2027-05-01' });
  q('május elsején majális', { text: 'majális', day: '2027-05-01' });
  same('minden hónap első hétfőjén 18:00 gyűlés');
  same('minden hónap utolsó napján zárás');
});
test('from one time to another', () => {
  q('kedd 16:30-17:30 edzés', { text: 'edzés (16:30–17:30)', day: '2026-12-29', time: '16:30' });
  q('meeting holnap 10:00 - 12:00', { text: 'meeting (10:00–12:00)', day: '2026-12-27', time: '10:00' });
  q('hétfő 9:00-tól 17:00-ig munka', { text: 'munka (9:00–17:00)', day: '2026-12-28', time: '09:00' });
  q('hétfőn 9-től 17-ig munka', { text: 'munka (9–17)', day: '2026-12-28', time: '09:00' });
  q('kedden 8-tól 4-ig meló', { text: 'meló (8–4)', time: '08:00' });
  q('holnap délután 2-től 4-ig tanulás', { text: 'tanulás (2–4)', time: '14:00' });
  q('call 3pm-4pm tomorrow', { text: 'call (3pm–4pm)', day: '2026-12-27', time: '15:00' });
  q('call 3-4pm tomorrow', { text: 'call (3–4pm)', time: '15:00' });
  q('lunch 11-1pm tomorrow', { text: 'lunch (11–1pm)', time: '11:00' });
  q('Arbeit montag 14-16 uhr', { text: 'Arbeit (14–16)', time: '14:00' });
  q('montag von 9 bis 17 uhr Arbeit', { text: 'Arbeit (9–17)', time: '09:00' });
  q('monday from 9:00 to 17:00 work', { text: 'work (9:00–17:00)', time: '09:00' });
  q('10-12 meeting holnap', { text: '10-12 meeting', time: '' });
  q('számolj 1-től 10-ig', { text: 'számolj 1-től 10-ig', day: '', time: '' });
  same('film 2:15-4:15');
});
test('from one weekday to another is not one day', () => {
  for (const l of [
    'hétfőtől péntekig 8:00 suli',
    'mon-fri 9:00 work',
    'monday to friday 9:00 work',
    'Montag bis Freitag 8:00 Schule',
  ])
    same(l);
});
test('"at 5" is a time', () => {
  q('call mom tomorrow at 5', { text: 'call mom', day: '2026-12-27', time: '17:00' });
  q('call mom at 5 tomorrow', { text: 'call mom', day: '2026-12-27', time: '17:00' });
  q('dentist jan 5 at 10', { text: 'dentist', day: '2027-01-05', time: '10:00' });
  q('dinner tomorrow evening at 8', { text: 'dinner', time: '20:00' });
  q('meet at 10 downing street', { text: 'meet at 10 downing street', day: '', time: '' });
});
test('parts of the day in English and German', () => {
  q('movie tonight at 8', { text: 'movie', day: sat, time: '20:00' });
  q('run tomorrow morning at 6', { text: 'run', day: '2026-12-27', time: '06:00' });
  q('call tomorrow at 8 in the evening', { text: 'call', day: '2026-12-27', time: '20:00' });
  q('heute abend um 8 uhr Kino', { text: 'Kino', day: sat, time: '20:00' });
  q('morgen 8 uhr abends Kino', { text: 'Kino', day: '2026-12-27', time: '20:00' });
  q('morgen nachmittag 3 uhr Kaffee', { text: 'Kaffee', day: '2026-12-27', time: '15:00' });
  q('every evening at 8:00 pills', { text: 'pills', rep: 'd', time: '20:00' });
  q('jeden abend 8 uhr Tablette', { text: 'Tablette', rep: 'd', time: '20:00' });
  q('buy evening dress tomorrow', { text: 'buy evening dress', time: '' });
});
test('an hour that is over today means the evening', () => {
  q('vacsora 7-kor', { text: 'vacsora', day: sat, time: '19:00' });
  q('buli ma 9-kor', { text: 'buli', day: sat, time: '21:00' });
  q('ma fél 8-kor vacsora', { time: '19:30' });
  q('vacsora 7-kor', { time: '07:00' }, new Date(2026, 11, 26, 6, 0));
  q('ma reggel 7-kor futás', { time: '07:00' });
  q('hétfőn 7-kor futás', { time: '07:00' });
  q('szombaton 10-kor piac', { day: '2027-01-02', time: '10:00' });
  q('minden nap 7-kor torna', { time: '07:00' });
  q('gyógyszer 08:00', { time: '08:00' });
  q('gyógyszer 08:00-kor', { time: '08:00' }); // written like a digital clock: morning
  q('december 26-án 7-kor vacsora', { time: '19:00', day: sat });
  q('ma 9-kor hívás', { time: '09:00' }, new Date(2026, 11, 26, 22, 0)); // both are over
  q('hívás 9-kor', { time: '09:00' }, new Date(2026, 11, 26, 9, 0)); // right now is not over yet
  q('hívás 9-kor', { time: '21:00' }, new Date(2026, 11, 26, 9, 1));
  q('hívás 9-kor', { time: '21:00' }, new Date(2026, 11, 26, 21, 0));
  q('ma 9-től 5-ig munka', { text: 'munka (9–5)', time: '09:00' });
  p('vacsora 7-kor', { time: '07:00', day: '2026-12-30' }, '2026-12-30', half); // another day is on screen
});
test('the small hours still to come', () => {
  q('éjjel 2-kor vonat', { text: 'vonat', day: '2026-12-27', time: '02:00' });
  q('ma éjjel 2-kor vonat', { text: 'vonat', day: '2026-12-27', time: '02:00' });
  q('hajnali 4-kor repülő', { text: 'repülő', day: '2026-12-27', time: '04:00' });
  q('hajnali 4-kor repülő', { day: sat }, new Date(2026, 11, 26, 1, 0));
  q('holnap hajnali 4-kor repülő', { day: '2026-12-27' });
});
test('more ways to say how often', () => {
  q('minden év március 12 Anna szülinapja', { text: 'Anna szülinapja', day: '2027-03-12', rep: 'y' });
  q('minden hétvégén 10:00 futás', { text: 'futás', rep: 'w', days: ['2026-12-26', '2026-12-27'] });
  q('hétvégente takarítás', { text: 'takarítás', rep: 'w' });
  q('brunch every weekend 11:00', { text: 'brunch', rep: 'w', days: ['2026-12-26', '2026-12-27'] });
  q('hétvégén takarítás', { text: 'hétvégén takarítás', day: '', rep: '' });
});
test('a number at the end of a line is not the hour of a repeat', () => {
  q('minden este read chapter 7', { text: 'read chapter 7', rep: 'd', time: '' });
  q('minden este 8', { rep: 'd', time: '20:00' });
  q('minden este gyógyszer 8-kor', { text: 'gyógyszer', rep: 'd', time: '20:00' });
  q('minden este mozi fél 9-kor', { text: 'mozi', rep: 'd', time: '20:30' });
  q('jeden morgen Kapitel 7 8:00', { text: 'Kapitel 7', rep: 'd', time: '08:00' }, half, true);
});
test('small slips', () => {
  q('15:30ra fodrász', { text: 'fodrász', time: '15:30' });
  same('tegnap 10:00 fogorvos');
  q('amit tegnap olvastam', { text: 'amit tegnap olvastam', unsure: false });
});
test('hours written as words', () => {
  q('nyolckor vacsora', { text: 'vacsora', time: '20:00' });
  q('délután háromkor edzés', { text: 'edzés', time: '15:00' });
  q('holnap fél tízkor kávé', { text: 'kávé', day: '2026-12-27', time: '09:30' });
  q('pénteken ötkor sör', { text: 'sör', day: '2027-01-01', time: '17:00' });
  q('holnap tizenegy órakor fodrász', { text: 'fodrász', time: '11:00' });
  q('holnap délután egykor ebéd', { text: 'ebéd', time: '13:00' });
  q('minden este tízkor lefekvés', { text: 'lefekvés', rep: 'd', time: '22:00' });
  q('ahol egykor laktunk', { text: 'ahol egykor laktunk', time: '' });
});
test('working days, "minden hó" and "holnapig"', () => {
  q('minden munkanap 9:00 standup', {
    text: 'standup',
    rep: 'w',
    days: ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01'],
  });
  q('munkanapokon 9:00 standup', { text: 'standup', rep: 'w' });
  q('hétköznaponként 9:00 standup', { text: 'standup', rep: 'w' });
  q('minden hó 10-én internet', { text: 'internet', day: '2027-01-10', rep: 'm' });
  q('holnapig leadni', { text: 'leadni', day: '2026-12-27' });
  q('munkanapló', { text: 'munkanapló', rep: '' });
});
test('several times in one line are several times', () => {
  q('minden nap 8:00 és 20:00 gyógyszer', { text: 'gyógyszer', rep: 'd', time: '08:00', times: ['08:00', '20:00'] });
  q('holnap 10-kor és 14-kor hívás', { text: 'hívás', day: '2026-12-27', times: ['10:00', '14:00'] });
  q('vitamin 8:00, 14:00, 20:00', { text: 'vitamin', times: ['08:00', '14:00', '20:00'] });
  q('minden nap reggel 8-kor és este 8-kor gyógyszer', { text: 'gyógyszer', rep: 'd', times: ['08:00', '20:00'] });
  q('gyógyszer nyolckor és tízkor', { text: 'gyógyszer', times: ['08:00', '10:00'] });
  q('pills every day 8am and 8pm', { text: 'pills', rep: 'd', times: ['08:00', '20:00'] });
  q('Tablette jeden tag 8 uhr und 20 uhr', { text: 'Tablette', rep: 'd', times: ['08:00', '20:00'] });
  q('edzés minden kedd és csütörtök 7:00 és 19:00', {
    text: 'edzés',
    rep: 'w',
    times: ['07:00', '19:00'],
    days: ['2026-12-29', '2026-12-31'],
  });
  q('edzés holnap 18:00', { times: ['18:00'] });
  q('edzés holnap', { times: [''] });
  same('sör holnap 5-kor vagy 6-kor');
});
test('short names of the days', () => {
  q('csüt 18:00 edzés', { text: 'edzés', day: '2026-12-31', time: '18:00' });
  q('csüt. 18:00 edzés', { text: 'edzés', day: '2026-12-31' });
  q('sze 18:00 edzés', { text: 'edzés', day: '2026-12-30' });
  q('edzés 18:00 pén.', { text: 'edzés', day: '2027-01-01' });
  q('szo 10:00 piac', { text: 'piac', day: '2027-01-02' });
  q('minden szo 10:00 piac', { text: 'piac', rep: 'w' });
  q('gyógyszer vas', { text: 'gyógyszer vas', day: '' }); // iron
});
test('more endings and hours', () => {
  q('holnap két órakor fodrász', { text: 'fodrász', time: '14:00' });
  q('holnap tizenkét órakor ebéd', { text: 'ebéd', time: '12:00' });
  q('holnap két órakor és tizenkét órakor gyógyszer', { text: 'gyógyszer', times: ['12:00', '14:00'] });
  q('március 5-e Kata szülinapja', { text: 'Kata szülinapja', day: '2027-03-05' });
  q('január 1-je pihenés', { text: 'pihenés', day: '2027-01-01' });
  same('január elsejétől diéta');
  q('január elsejétől minden nap diéta', { text: 'diéta', day: '2027-01-01', rep: 'd' });
});
test('between two times is one stretch, not two times', () => {
  q('holnap 8:00 és 10:00 között szerelő', {
    text: 'szerelő (8:00–10:00)',
    day: '2026-12-27',
    time: '08:00',
    times: ['08:00'],
  });
  q('holnap 8 és 10 között szerelő', { text: 'szerelő (8–10)', day: '2026-12-27', time: '08:00' });
  q('holnap este 6 és 7 között hívni apát', { text: 'hívni apát (6–7)', time: '18:00' });
  q('plumber tomorrow between 8:00 and 10:00', { text: 'plumber (8:00–10:00)', time: '08:00', times: ['08:00'] });
  q('Handwerker morgen zwischen 8 und 10 uhr', { text: 'Handwerker (8–10)', time: '08:00' });
  q('választani 5 és 10 között', { text: 'választani 5 és 10 között', day: '', time: '' });
});
test('a line with its own time keeps its other numbers and words', () => {
  q('holnap 8:00 5 és 10 között választani', { text: '5 és 10 között választani', time: '08:00' });
  q('holnap délben 5-től 10-ig számolni', { text: '5-től 10-ig számolni', time: '12:00' });
  q('hatkor keltem, holnap 18:00 edzés', { text: 'hatkor keltem, edzés', day: '2026-12-27', time: '18:00' });
  q('holnap 18:00 edzés, két órakor keltem', { text: 'edzés, két órakor keltem', time: '18:00' });
  q('20 perc múlva hívni apát, tizenkét órakor ebéd', { text: 'hívni apát, tizenkét órakor ebéd', rel: true });
});

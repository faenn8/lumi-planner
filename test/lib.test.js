const test = require('node:test'),
  assert = require('node:assert/strict'),
  { parse, occurs, nextDue, add, diff, reminders } = require('../app/lib.js');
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
  p('vacsora negyed 9', { time: '08:15' });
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

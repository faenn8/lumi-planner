const test = require('node:test'), assert = require('node:assert/strict'), { parse, occurs, nextDue, add, diff, reminders } = require('../app/lib.js');
const base = '2026-12-25'; // a Friday
const p = (s, o) => { const r = parse(s, base); for (const k in o) assert.deepEqual(r[k], o[k], `${s} -> ${k}: ${JSON.stringify(r)}`); };
test('English sorting', () => {
  p('dentist tue 4pm', { text: 'dentist', day: '2026-12-29', time: '16:00', rep: '' });
  p('gym every mon wed fri 7am', { text: 'gym', time: '07:00', rep: 'w', days: ['2026-12-25', '2026-12-28', '2026-12-30'] });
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
  p('february 31 thing', { day: '' });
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
  const e = [{ id: 'a', text: 'Dentist', day: '2027-01-05', time: '16:00', prep: 45, rep: '' }], at = (h, m) => reminders(e, new Date(2027, 0, 5, h, m)).map(r => r.key.split('|')[3]);
  assert.deepEqual(at(15, 14), []); assert.deepEqual(at(15, 15), ['ready']); assert.deepEqual(at(15, 24), ['ready']); assert.deepEqual(at(15, 26), []);
  assert.deepEqual(at(15, 50), ['soon']); assert.deepEqual(at(16, 0), []);
  assert.equal(reminders([{ id: 'b', text: 'Late', day: '2027-01-06', time: '00:20', prep: 60 }], new Date(2027, 0, 5, 23, 21)).length, 1);
});
test('what the phone gets in advance', () => {
  const e = [{ id: 'a', text: 'Dentist', day: '2027-01-05', time: '16:00', prep: 45, rep: '' }, { id: 'b', text: 'Pills', day: '2027-01-01', time: '08:00', rep: 'd' }, { id: 'c', text: 'All day', day: '2027-01-05', time: '' }];
  const L = require('../app/lib.js').upcoming(e, new Date(2027, 0, 5, 9, 0), 71);
  assert.deepEqual(L.filter(r => r.title === 'Dentist').map(r => r.at).sort(), [+new Date(2027, 0, 5, 15, 15), +new Date(2027, 0, 5, 15, 50)]);
  assert.deepEqual(L.filter(r => r.title === 'Pills').map(r => new Date(r.at).getDate()), [6, 7, 8]);
  assert.equal(L.length, 5);
});
test('an event two minutes away still reaches the phone', () => {
  const now = new Date(2027, 0, 5, 21, 25), L = require('../app/lib.js').upcoming([{ id: 'a', text: 'Test', day: '2027-01-05', time: '21:27', prep: 0, rep: '' }], now, 71);
  assert.equal(L.length, 1); assert.ok(L[0].at <= now); assert.match(L[0].body, /Starting soon/);
});

const test = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  path = require('node:path'),
  lang = require('../app/lang.js'),
  { parse } = require('../app/lib.js');
const now = new Date(2026, 11, 25, 23, 23, 50),
  p = (s, o) => {
    const r = parse(s, '2026-12-25', now);
    for (const k in o) assert.deepEqual(r[k], o[k], `${s} -> ${k}: ${JSON.stringify(r)}`);
  };
test('every text has both translations, with the same blanks', () => {
  const seen = new Set();
  for (const r of lang.T) {
    assert.equal(r.length, 3, r[0]);
    assert.ok(r[1] && r[2], r[0]);
    assert.ok(!seen.has(r[0]), 'twice: ' + r[0]);
    seen.add(r[0]);
    for (const t of r)
      assert.deepEqual([...new Set(t.match(/\{\d\}/g))].sort(), [...new Set(r[0].match(/\{\d\}/g))].sort(), r[0]);
  }
  for (const f of [
    ...fs
      .readdirSync(path.join(__dirname, '../app'))
      .filter(f => f.endsWith('.js') && f !== 'lang.js')
      .map(f => 'app/' + f),
    'main.js',
    'phone.js',
  ])
    for (const m of fs.readFileSync(path.join(__dirname, '..', f), 'utf8').matchAll(/\btr\(\s*'([^']+)'/g))
      assert.ok(seen.has(m[1]), `${f}: ${m[1]}`);
  for (const m of fs.readFileSync(path.join(__dirname, '../app/index.html'), 'utf8').matchAll(/data-[tl]="([^"]+)"/g))
    assert.ok(seen.has(m[1]), m[1]);
});
test('Hungarian is the default, unknown languages fall back to it', () => {
  assert.equal(lang.now(), 'hu');
  lang.set('xx');
  assert.equal(lang.tr('Save'), 'Mentés');
  lang.set('en');
  assert.equal(lang.tr('{0} {1}|month', 'May', 2027), 'May 2027');
  lang.set('hu');
});
test('"3 perc múlva" and friends count from now', () => {
  p('teszt 3 perc múlva', { text: 'teszt', day: '2026-12-25', time: '23:27', rel: true });
  p('3 perc mulva teszt', { text: 'teszt', time: '23:27' });
  p('másfél óra múlva hívd fel Annát', { text: 'hívd fel Annát', day: '2026-12-26', time: '00:54' });
  p('2 óra 15 perc múlva indulás', { time: '01:39', day: '2026-12-26' });
  p('egy hét múlva fodrász', { text: 'fodrász', day: '2027-01-01', time: '' });
  p('két nap múlva 16:00 fogorvos', { day: '2026-12-27', time: '16:00' });
  p('tea in 3 minutes', { text: 'tea', time: '23:27' });
  p('in half an hour call mum', { text: 'call mum', time: '23:54' });
  p('in einer halben Stunde Wäsche', { text: 'Wäsche', time: '23:54' });
  for (const s of ['3 perc séta', 'egy óra séta', 'put milk in 2 bowls', '2 napos kirándulás'])
    p(s, { text: s, day: '', time: '' });
});
test('German sorting', () => {
  p('Zahnarzt morgen um 16 Uhr', { text: 'Zahnarzt', day: '2026-12-26', time: '16:00' });
  p('Sport jeden Montag 18:30', { text: 'Sport', day: '2026-12-28', rep: 'w' });
  p('Rechnung am 5. Januar', { text: 'Rechnung', day: '2027-01-05' });
});

const test = require('node:test'),
  assert = require('node:assert/strict'),
  { check, KINDS, uses } = require('../app/check.js');
const now = new Date(2026, 11, 26, 9);
test('good data passes through untouched', () => {
  const d = {
    settings: {
      k: 'settings',
      name: 'Sam',
      title: 'Lumi',
      look: 'sky',
      sign: 'Ft',
      water: 8,
      move: 30,
      ring: false,
      off: ['faith'],
      pat: { money: 3 },
      fold: { money: { name: 'Persely', icon: '🐷', a: '#112233', b: '#44ff88', t: 2 } },
      shape: 'heart',
      mbg: '#fff3c4',
      mhot: '#0055ff',
    },
    'task-1': { k: 'task', text: 'A', day: '', min: 15, star: 0, steps: [{ t: 'x', d: true }], done: false, at0: 5 },
    'event-1': { k: 'event', text: 'B', day: '2026-12-28', time: '18:30', prep: 0, rep: 'b', at0: 5, done: false },
    'day-2026-12-26': {
      k: 'day',
      day: '2026-12-26',
      energy: 'ok',
      mood: 'Good',
      water: 3,
      sleep: 7.5,
      move: 10,
      h: ['habit-1'],
      ev: [],
      good: 'ok',
    },
    'rt-d2026-12-26': { k: 'rt', d: { 'routine-1': ['x'] } },
    'map-1': {
      k: 'map',
      text: 'M',
      nodes: [
        { i: 'n1', p: 'r', t: 'a' },
        { i: 'n2', p: 'n1', t: 'b' },
      ],
      done: false,
      at0: 1,
    },
    wheel: { k: 'wheel', v: { Body: 5 } },
    'future-1': { k: 'future', anything: [1] },
  };
  assert.deepEqual(check(d, now), { data: d, fixed: 0, lost: 0 });
});
test('broken entries are repaired or left out, and counted', () => {
  const r = check(
    {
      'bill-1': { k: 'bill', text: 'Rent', amount: 'abc' },
      'event-1': { k: 'event', text: 'X', day: '2026-02-31', time: '99:99', rep: 'q' },
      'task-1': { k: 'task', text: 'T', steps: 'no' },
      'a"><b': { k: 'wish', text: 'W' },
      'task-2': null,
      'task-3': { k: 'task' },
      'day-x': { k: 'day' },
      'day-2026-12-26': { k: 'day', h: 'x', mood: 7 },
      'map-1': {
        k: 'map',
        text: 'M',
        nodes: [{ i: 'a', p: 'b', t: '1' }, { i: 'b', p: 'a', t: '2' }, { i: 'c', p: 'gone', t: '3' }, 4],
      },
      settings: { k: 'settings', off: null, pat: { money: '"><i>' }, water: -4 },
    },
    now,
  );
  assert.equal(r.lost, 3);
  assert.deepEqual([r.data['bill-1'].day, r.data['bill-1'].amount], ['2026-12-26', '']);
  assert.deepEqual([r.data['event-1'].day, r.data['event-1'].time, r.data['event-1'].rep], ['2026-12-26', '', '']);
  assert.deepEqual(r.data['task-1'].steps, []);
  assert.ok(Object.keys(r.data).every(k => /^[\w-]+$/.test(k)));
  assert.deepEqual([r.data.settings.off, r.data.settings.pat, r.data.settings.water], [[], {}, 1]);
  assert.deepEqual(r.data['day-2026-12-26'].h, []);
  const N = new Map(r.data['map-1'].nodes.map(n => [n.i, n]));
  for (const n of N.values()) {
    let c = n,
      i = 0;
    while (c.p !== 'r') {
      c = N.get(c.p);
      assert.ok(++i < 9);
    }
  }
});
test('no junk value in any field can get through', () => {
  const junk = [null, 5, -1, NaN, '', 'x', '"><img src=x>', [], [null], {}, { a: 1 }, true],
    keys = [
      'text',
      'day',
      'time',
      'rep',
      'steps',
      'nodes',
      'amount',
      'dir',
      'type',
      'when',
      'goal',
      'status',
      'stage',
      'photo',
      'cat',
      'at0',
      'done',
      'min',
      'prep',
      'best',
      'saved',
      'pages',
      'at',
      'note',
      'ref',
      'author',
    ];
  for (const k of KINDS)
    for (const f of keys)
      for (const v of junk) {
        const once = check({ 'a-1': { k, text: 'ok', [f]: v } }, now),
          d = once.data['a-1'];
        if (!d) continue;
        assert.equal(typeof d.text, 'string');
        if (uses(k, 'day') && 'day' in d) assert.match(d.day, /^(\d{4}-\d\d-\d\d)?$/);
        if (uses(k, 'steps')) assert.ok(Array.isArray(d.steps));
        assert.equal(check(once.data, now).fixed, 0, `${k}.${f}`);
      }
  for (const x of [null, [], 'x', 5]) assert.deepEqual(check(x, now).data, {});
});
test('weekdays and skipped days are checked, and nothing is added to older events', () => {
  const r = check(
    {
      'event-1': {
        k: 'event',
        text: 'a',
        day: '2026-12-28',
        rep: 'w',
        wd: [4, 0, 9, 'x', 0],
        ex: ['2027-01-04', 'x', 5],
      },
      'event-2': { k: 'event', text: 'b', day: '2026-12-28', done: false, at0: 1 },
    },
    now,
  );
  assert.deepEqual([r.data['event-1'].wd, r.data['event-1'].ex], [[0, 4], ['2027-01-04']]);
  assert.ok(!('wd' in r.data['event-2']));
  assert.equal(r.fixed, 1);
});

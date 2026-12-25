const test = require('node:test'), assert = require('node:assert/strict'), { create, newTopic } = require('../phone.js');
function setup() {
  const log = [], o = { t: 1e12, fail: false, disk: {} };
  o.make = () => create({ base: 'http://x', now: () => o.t, load: () => structuredClone(o.disk), save: d => { o.disk = structuredClone(d); }, fetch: async (url, q) => { if (o.fail) throw new Error('offline'); log.push(q.method === 'DELETE' ? { del: url.split('/').pop() } : JSON.parse(q.body)); return { ok: true }; } });
  return Object.assign(o, { log, p: o.make(), job: (list, hide = false) => ({ topic: 'lumi-a', hide, list }) });
}
const H = 36e5, item = (key, at, title = 'Dentist') => ({ key, title, body: 'At 16:00.', at });
test('sends ahead once, updates, and takes back', async () => {
  const s = setup(), a = item('a', s.t + H);
  await s.p.sync(s.job([a])); await s.p.sync(s.job([a]));
  assert.equal(s.log.length, 1); assert.equal(s.log[0].delay, String((s.t + H) / 1000));
  s.p = s.make(); await s.p.sync(s.job([a])); assert.equal(s.log.length, 1, 'a restart must not send it again');
  await s.p.sync(s.job([{ ...a, title: 'Dentist, room 2' }])); assert.equal(s.log[1].sequence_id, s.log[0].sequence_id);
  await s.p.sync(s.job([])); assert.deepEqual(s.log[2], { del: s.log[0].sequence_id });
});
test('leaves out what is past or more than three days away', async () => {
  const s = setup(); await s.p.sync(s.job([item('old', s.t - 30 * H), item('far', s.t + 80 * H)])); assert.equal(s.log.length, 0);
  const b = item('b', s.t + H); await s.p.sync(s.job([b])); s.t += 2 * H; await s.p.sync(s.job([])); assert.equal(s.log.length, 1, 'a delivered one is not taken back');
});
test('tries again after being offline', async () => {
  const s = setup(), a = item('a', s.t + H); s.fail = true; assert.match(await s.p.sync(s.job([a])), /offline/);
  s.fail = false; assert.equal(await s.p.sync(s.job([a])), ''); assert.equal(s.log.length, 1);
});
test('private mode leaks nothing', async () => {
  const s = setup(); await s.p.sync(s.job([item('a|secret', s.t + H)], true)); assert.ok(!/Dentist|16:00|secret/.test(JSON.stringify(s.log)));
});
test('codes are hard to guess and easy to type', () => { assert.match(newTopic(), /^lumi(-[a-z2-9]{4}){3}$/); assert.notEqual(newTopic(), newTopic()); });
test('something added at the last minute goes out at once, and only once', async () => {
  const s = setup(), a = item('a', s.t - 8 * 6e4); await s.p.sync(s.job([a])); assert.equal(s.log.length, 1); assert.equal(s.log[0].delay, undefined);
  s.t += 6e4; await s.p.sync(s.job([{ ...a, body: 'Starting soon.' }])); await s.p.sync(s.job([])); assert.equal(s.log.length, 1);
});

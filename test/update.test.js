const test = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  { spawn } = require('node:child_process'),
  { once } = require('node:events'),
  { create } = require('../update.js'),
  { hub } = require('./hub.js');
const FILE = Buffer.alloc(3 * 1024 * 1024, 'Lumi installer '),
  SETUP = 'Lumi-Setup-1.6.0.exe';
async function setup(t, { current = '1.5.0', before = {}, prepare = () => {}, patience } = {}) {
  const h = await hub('1.6.0', FILE),
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-upd-')),
    told = [];
  t.after(() => {
    h.close();
    fs.rmSync(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
  });
  for (const f in before) fs.writeFileSync(path.join(dir, f), before[f]);
  await prepare(dir);
  const u = create({ latest: h.latest, files: h.files, current, dir, fetch, patience, tell: s => told.push(s) });
  return { h, u, dir, told, here: () => fs.readdirSync(dir).sort() };
}
const until = async f => {
  for (const end = Date.now() + 5000; !f(); await new Promise(r => setTimeout(r, 5)))
    if (Date.now() > end) throw new Error('Waited too long: ' + f);
};

test('a newer release is offered with its size, and nothing is downloaded yet', async t => {
  const { u, h, here } = await setup(t);
  assert.equal(await u.look(), true);
  assert.deepEqual(u.state(), { version: '1.6.0', mb: 3, step: '', done: 0, trouble: '', fresh: false });
  assert.deepEqual(h.hits, ['/repos/faenn8/lumi-planner/releases/latest']);
  assert.deepEqual(here(), []);
});
test('versions are compared as numbers, and only a newer one is offered', async t => {
  for (const [mine, theirs, offer] of [
    ['1.5.0', '1.5.0', ''],
    ['1.5.0', '1.4.9', ''],
    ['2.0.0', '1.9.9', ''],
    ['1.10.0', '1.9.0', ''],
    ['1.9.0', '1.10.0', '1.10.0'],
    ['1.5.9', '2.0.0', '2.0.0'],
    ['1.5.0', '1.5.1', '1.5.1'],
  ]) {
    const { u, h } = await setup(t, { current: mine });
    h.version = theirs;
    assert.equal(await u.look(), true);
    assert.deepEqual([u.state().version, u.state().fresh], [offer, !offer], `${mine} here, ${theirs} there`);
  }
});
test('an answer that is not a finished release is trouble, never an offer', async t => {
  const { u, h } = await setup(t),
    bad = {
      'a name that is no version': r => (r.tag_name = 'nightly'),
      draft: r => (r.draft = true),
      prerelease: r => (r.prerelease = true),
      'no file': r => (r.assets = []),
      'no list of files': r => delete r.assets,
      'another file': r => (r.assets[0].name = 'Other-Setup-1.6.0.exe'),
      'still uploading': r => (r.assets[0].state = 'starter'),
      'no fingerprint': r => delete r.assets[0].digest,
      'a weak fingerprint': r => (r.assets[0].digest = 'md5:d41d8cd98f00b204e9800998ecf8427e'),
      'an empty file': r => (r.assets[0].size = 0),
    };
  const offered = async why => {
    const good = await u.look();
    assert.equal(u.state().fresh, false, why + ': nobody knows whether this is the newest');
    return [why, good, u.state().version, u.state().trouble];
  };
  for (const why in bad) {
    h.edit = bad[why];
    assert.deepEqual(await offered(why), [why, false, '', 'look']);
  }
  h.edit = () => {};
  for (const [why, code, body] of [
    ['too many questions', 403, '{"message":"API rate limit exceeded"}'],
    ['their server is down', 503, 'down'],
    ['a sign-in page of a public network', 200, '<html>Please sign in</html>'],
    ['nothing in it', 200, 'null'],
  ]) {
    h.answer = (q, r) => {
      r.writeHead(code);
      r.end(body);
    };
    assert.deepEqual(await offered(why), [why, false, '', 'look']);
  }
  h.close();
  assert.deepEqual(await offered('offline'), ['offline', false, '', 'look']);
});
test('a look that never gets an answer is given up', async t => {
  const { u, h } = await setup(t, { patience: 150 });
  h.answer = () => {};
  assert.equal(await u.look(), false);
  h.answer = (q, r) => r.write('{"tag_name":'); // and one that stops in the middle
  assert.equal(await u.look(), false);
  assert.equal(u.state().trouble, 'look');
});
test('a withdrawn release is not offered any longer', async t => {
  const { u, h } = await setup(t);
  await u.look();
  h.version = '1.5.0';
  await u.look(true);
  assert.deepEqual([u.state().version, u.state().fresh], ['', true]);
});
test('a failed look by itself says nothing, and keeps what was found before', async t => {
  const { u, h, told } = await setup(t);
  await u.look();
  told.length = 0;
  h.answer = (q, r) => q.socket.destroy();
  assert.equal(await u.look(true), false);
  assert.deepEqual([u.state().version, u.state().trouble, told.length], ['1.6.0', '', 0]);
});
test('the file arrives whole, with the progress told on the way', async t => {
  const { u, h, dir, told, here } = await setup(t);
  await u.look();
  told.length = 0;
  h.half = true;
  const loading = u.load();
  await until(() => u.state().done === 50);
  h.go();
  await loading;
  assert.deepEqual(u.state(), { version: '1.6.0', mb: 3, step: 'ready', done: 100, trouble: '', fresh: false });
  assert.deepEqual(here(), [SETUP]);
  assert.ok(fs.readFileSync(path.join(dir, SETUP)).equals(FILE));
  const p = told.filter(s => s.step === 'load').map(s => s.done);
  assert.equal(p[0], 0);
  assert.ok(p.includes(50));
  assert.ok(
    p.every((x, i) => !i || x > p[i - 1]),
    'each step is told once, and it only grows: ' + p,
  );
  assert.equal(told.at(-1).step, 'ready');
});
test('a file that is not the promised one is thrown away', async t => {
  const { u, h, here } = await setup(t);
  await u.look();
  const other = Buffer.from(FILE);
  other[1000] ^= 1;
  for (const sent of [other, FILE.subarray(0, 1000), Buffer.concat([FILE, FILE])]) {
    h.sent = sent;
    await u.load();
    assert.deepEqual([u.state().step, u.state().trouble, here()], ['', 'damaged', []], sent.length + ' bytes sent');
  }
});
test('more than what was promised is cut off', { timeout: 5000 }, async t => {
  const { u, h, here } = await setup(t);
  await u.look();
  h.endless = true;
  await u.load();
  assert.deepEqual([u.state().step, u.state().trouble, here()], ['', 'damaged', []]);
});
test('a file that is missing at GitHub is no damaged file', async t => {
  const { u, h, here } = await setup(t);
  await u.look();
  h.version = '1.7.0'; // the old one is gone by the time the button is pressed
  await u.load();
  assert.deepEqual([u.state().step, u.state().trouble, here()], ['', 'load', []]);
});
test('nothing is told when nothing has changed', async t => {
  const { u, told } = await setup(t);
  await u.look();
  await u.look(true);
  assert.deepEqual(
    told.map(s => s.version),
    ['1.6.0'],
  );
});
test('a broken connection leaves nothing behind, and trying again works', async t => {
  const { u, h, here } = await setup(t);
  await u.look();
  h.half = true;
  const loading = u.load();
  await until(() => u.state().done === 50);
  h.cut();
  await loading;
  assert.deepEqual([u.state().step, u.state().done, u.state().trouble, here()], ['', 0, 'load', []]);
  h.half = false;
  await u.load();
  assert.deepEqual([u.state().step, u.state().trouble], ['ready', '']);
});
test('a download that goes silent is given up', async t => {
  const { u, h, here } = await setup(t, { patience: 150 });
  await u.look();
  h.half = true;
  await u.load();
  assert.deepEqual([u.state().step, u.state().trouble, here()], ['', 'load', []]);
});
test('stopping goes back to the offer', async t => {
  const { u, h, here } = await setup(t);
  await u.look();
  h.half = true;
  const loading = u.load();
  await until(() => u.state().done === 50);
  u.stop();
  await loading;
  assert.deepEqual(u.state(), { version: '1.6.0', mb: 3, step: '', done: 0, trouble: '', fresh: false });
  assert.deepEqual(here(), []);
});
test('two presses download it once', async t => {
  const { u, h } = await setup(t);
  await u.look();
  await Promise.all([u.load(), u.load()]);
  assert.equal(h.downloads(), 1);
  assert.equal(u.state().step, 'ready');
});
test('without an offer there is nothing to download', async t => {
  const { u, h } = await setup(t, { current: '1.6.0' });
  await u.look();
  await u.load();
  assert.deepEqual([u.state().step, h.downloads()], ['', 0]);
});
test('a file from last time is used if it is intact, and fetched again if not', async t => {
  const { u, h } = await setup(t, { before: { [SETUP]: FILE } });
  await u.look();
  await u.load();
  assert.deepEqual([u.state().step, h.downloads()], ['ready', 0]);
  const b = await setup(t, { before: { [SETUP]: 'something else' } });
  await b.u.look();
  await b.u.load();
  assert.deepEqual([b.u.state().step, b.h.downloads()], ['ready', 1]);
  assert.ok(fs.readFileSync(path.join(b.dir, SETUP)).equals(FILE));
});
test('only an intact file is handed over for installing', async t => {
  const { u, dir, here } = await setup(t);
  await u.look();
  assert.equal(await u.file(), '', 'nothing downloaded yet');
  await u.load();
  assert.equal(await u.file(), path.join(dir, SETUP));
  fs.appendFileSync(path.join(dir, SETUP), 'x');
  assert.equal(await u.file(), '');
  assert.deepEqual([u.state().step, u.state().trouble, here()], ['', 'damaged', []]);
});
test('looking again leaves a download alone, and only a newer release replaces a finished one', async t => {
  const { u, h } = await setup(t);
  await u.look();
  h.half = true;
  const loading = u.load();
  await until(() => u.state().done === 50);
  h.version = '1.7.0';
  assert.equal(await u.look(true), true);
  assert.deepEqual([u.state().version, u.state().step, u.state().done], ['1.6.0', 'load', 50]);
  h.go();
  await loading;
  h.version = '1.6.0';
  await u.look(true);
  assert.deepEqual([u.state().version, u.state().step], ['1.6.0', 'ready']);
  h.version = '1.7.0';
  await u.look(true);
  assert.deepEqual(u.state(), { version: '1.7.0', mb: 3, step: '', done: 0, trouble: '', fresh: false });
});
test('installers of old versions and half files are cleared away at the start', async t => {
  const { here } = await setup(t, {
    before: {
      'Lumi-Setup-1.4.0.exe': 'a',
      'Lumi-Setup-1.5.0.exe': 'b',
      'Lumi-Setup-1.6.0.exe': 'c',
      'Lumi-Setup-1.6.0.exe.part': 'd',
      'Lumi-Setup-1.10.0.exe': 'e',
    },
  });
  assert.deepEqual(here(), ['Lumi-Setup-1.10.0.exe', 'Lumi-Setup-1.6.0.exe']);
});
test('an installer that is still running is cleared by a later look, and does not keep the others', async t => {
  let running;
  t.after(() => running.kill());
  const { u, here } = await setup(t, {
    before: { 'Lumi-Setup-1.4.9.exe': 'an older one' },
    prepare: async dir => {
      const f = path.join(dir, 'Lumi-Setup-1.4.0.exe'); // as right after an update, when it has just started Lumi
      fs.copyFileSync(path.join(process.env.WINDIR, 'System32', 'ping.exe'), f);
      running = spawn(f, ['-n', '60', '127.0.0.1'], { stdio: 'ignore' });
      await once(running, 'spawn');
    },
  });
  assert.deepEqual(here(), ['Lumi-Setup-1.4.0.exe']);
  running.kill();
  await once(running, 'exit');
  await u.look(true);
  assert.deepEqual(here(), []);
});
test('a look does not take the half file away from a running download', async t => {
  const { u, h, here } = await setup(t);
  await u.look();
  h.half = true;
  const loading = u.load();
  await until(() => u.state().done === 50);
  await u.look(true);
  assert.deepEqual(here(), [SETUP + '.part']);
  h.go();
  await loading;
  assert.equal(u.state().step, 'ready');
});

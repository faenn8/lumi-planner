const test = require('node:test'),
  assert = require('node:assert/strict'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path'),
  { spawn } = require('node:child_process'),
  { readJson, writeJson, writeSafely, replace } = require('../files.js');
const folder = t => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-files-'));
  t.after(() => fs.rmSync(d, { recursive: true, force: true, maxRetries: 8, retryDelay: 100 }));
  return path.join(d, 'planner.json');
};
// what a virus scanner or a backup program does: keeps the file open so nobody can replace it
const hold = (f, ms) =>
  new Promise((ok, no) => {
    const p = spawn('powershell.exe', [
      '-NoProfile',
      '-Command',
      `$h = [IO.File]::Open('${f}', 'Open', 'Read', 'Read'); 'held'; Start-Sleep -Milliseconds ${ms}; $h.Close()`,
    ]);
    p.once('error', no);
    p.stdout.once('data', () => ok(p));
  });
test('a saved file reads back, and nothing is left next to it', t => {
  const f = folder(t);
  writeJson(f, { a: 'ő' });
  writeJson(f, { a: 'ű' });
  assert.deepEqual(readJson(f), { a: 'ű' });
  assert.deepEqual(fs.readdirSync(path.dirname(f)), ['planner.json']);
});
test('a file that is held for a moment is still saved', { skip: process.platform !== 'win32' }, async t => {
  const f = folder(t);
  writeJson(f, { n: 1 });
  await hold(f, 400);
  writeJson(f, { n: 2 });
  assert.deepEqual(readJson(f), { n: 2 });
});
test(
  'a file that stays held says so, soon, and keeps the old content',
  { skip: process.platform !== 'win32' },
  async t => {
    const f = folder(t);
    writeJson(f, { n: 1 });
    const p = await hold(f, 8000);
    const t0 = Date.now();
    assert.throws(() => writeJson(f, { n: 2 }));
    assert.ok(Date.now() - t0 < 4000);
    assert.deepEqual(readJson(f), { n: 1 });
    assert.deepEqual(fs.readdirSync(path.dirname(f)), ['planner.json']); // no .tmp left behind
    p.kill();
    await new Promise(r => p.once('exit', r));
  },
);
test('a file saved by Notepad with a mark at its start still opens', t => {
  const f = folder(t);
  fs.writeFileSync(f, '\uFEFF{"a":1}');
  assert.deepEqual(readJson(f), { a: 1 });
});
test("bytes are written the same careful way, and a finished file can take another one's place", t => {
  const f = folder(t);
  writeSafely(f, Buffer.from([1, 2, 3]));
  assert.deepEqual([...fs.readFileSync(f)], [1, 2, 3]);
  fs.writeFileSync(f + '.part', 'new');
  replace(f + '.part', f);
  assert.equal(fs.readFileSync(f, 'utf8'), 'new');
  assert.deepEqual(fs.readdirSync(path.dirname(f)), ['planner.json']);
  assert.throws(() => writeSafely(path.join(f, 'x', 'y'), 'z'));
});

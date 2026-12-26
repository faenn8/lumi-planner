const test = require('node:test'),
  assert = require('node:assert/strict'),
  { pack, unpack } = require('../zip.js'),
  { execFileSync } = require('node:child_process'),
  fs = require('node:fs'),
  os = require('node:os'),
  path = require('node:path');
const json = Buffer.from(JSON.stringify({ a: 'árvíztűrő tükörfúrógép'.repeat(50) })),
  jpg = Buffer.from([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9]);
test('what goes in comes out', () => {
  const z = unpack(
    pack([
      ['planner.json', json],
      ['photos/x.jpg', jpg],
    ]),
  );
  assert.deepEqual([...z.keys()], ['planner.json', 'photos/x.jpg']);
  assert.ok(z.get('planner.json').equals(json));
  assert.ok(z.get('photos/x.jpg').equals(jpg));
});
test('a damaged or foreign file is refused, not half read', () => {
  const b = pack([['photos/x.jpg', jpg]]);
  b[45] ^= 1;
  assert.throws(() => unpack(b));
  assert.throws(() => unpack(Buffer.from('hello')));
  assert.throws(() => unpack(pack([['planner.json', json]]).subarray(40)));
});
test('Windows can open it, and we can open a zip made by Windows', { skip: process.platform !== 'win32' }, () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'lumi-zip-')),
    // started from PowerShell 7, the older one would pick up the newer one's modules and fail
    env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^psmodulepath$/i.test(k))),
    ps = c =>
      execFileSync('powershell', ['-NoProfile', '-Command', "$ProgressPreference='SilentlyContinue'; " + c], {
        cwd: d,
        env,
      });
  try {
    fs.writeFileSync(
      path.join(d, 'a.zip'),
      pack([
        ['planner.json', json],
        ['photos/x.jpg', jpg],
      ]),
    );
    ps('Expand-Archive a.zip out; Compress-Archive out/planner.json,out/photos b.zip');
    assert.ok(fs.readFileSync(path.join(d, 'out/planner.json')).equals(json));
    assert.ok(fs.readFileSync(path.join(d, 'out/photos/x.jpg')).equals(jpg));
    const b = unpack(fs.readFileSync(path.join(d, 'b.zip'))); // Windows writes photos\\x.jpg here
    assert.ok(b.get('planner.json').equals(json));
    assert.ok(b.get('photos/x.jpg').equals(jpg));
  } finally {
    fs.rmSync(d, { recursive: true, force: true });
  }
});

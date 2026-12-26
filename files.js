// Reading and writing the small JSON files. A half-written one is never left behind.
const fs = require('node:fs');
const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));
function writeJson(f, data) {
  const t = f + '.tmp',
    h = fs.openSync(t, 'w');
  try {
    fs.writeFileSync(h, JSON.stringify(data));
    fs.fsyncSync(h);
  } finally {
    fs.closeSync(h);
  }
  // A virus scanner or a backup program may hold the old file for a moment; Windows refuses to replace it until then.
  for (let wait = 30; ; wait *= 2)
    try {
      return fs.renameSync(t, f);
    } catch (e) {
      if (wait > 1000 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) {
        fs.rmSync(t, { force: true });
        throw e;
      }
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, wait);
    }
}
module.exports = { readJson, writeJson };

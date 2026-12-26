// Reading and writing files. A half-written one is never left behind.
const fs = require('node:fs');
const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''));
// A virus scanner or a backup program may hold a file for a moment; Windows refuses to replace it until then.
function replace(from, to) {
  for (let wait = 30; ; wait *= 2)
    try {
      return fs.renameSync(from, to);
    } catch (e) {
      if (wait > 1000 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, wait);
    }
}
function writeSafely(f, data) {
  const t = f + '.tmp',
    h = fs.openSync(t, 'w');
  try {
    try {
      fs.writeFileSync(h, data);
      fs.fsyncSync(h);
    } finally {
      fs.closeSync(h);
    }
    replace(t, f);
  } catch (e) {
    fs.rmSync(t, { force: true });
    throw e;
  }
}
const writeJson = (f, data) => writeSafely(f, JSON.stringify(data));
module.exports = { readJson, writeJson, writeSafely, replace };

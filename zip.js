// Just enough ZIP for the backup file: planner.json and the photos next to it. Opens in Windows like any other zip.
const zlib = require('node:zlib');
const MAX = 512e6; // a backup that claims to be bigger than this is not ours

function pack(files) {
  // [[name, Buffer], …]
  const parts = [],
    dir = [];
  let at = 0;
  for (const [name, data] of files) {
    const n = Buffer.from(name),
      small = /\.json$/.test(name),
      body = small ? zlib.deflateRawSync(data) : data,
      h = Buffer.alloc(30),
      c = Buffer.alloc(46);
    h.writeUInt32LE(0x04034b50, 0);
    h.writeUInt16LE(20, 4);
    h.writeUInt16LE(0x800, 6);
    h.writeUInt16LE(small ? 8 : 0, 8);
    h.writeUInt16LE(0x21, 12); // 1 January 1980
    h.writeUInt32LE(zlib.crc32(data), 14);
    h.writeUInt32LE(body.length, 18);
    h.writeUInt32LE(data.length, 22);
    h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0);
    c.writeUInt16LE(20, 4);
    h.copy(c, 6, 4, 30);
    c.writeUInt32LE(at, 42);
    parts.push(h, n, body);
    dir.push(c, n);
    at += 30 + n.length + body.length;
    if (at > MAX) throw new Error('Too big');
  }
  const d = Buffer.concat(dir),
    e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0);
  e.writeUInt16LE(files.length, 8);
  e.writeUInt16LE(files.length, 10);
  e.writeUInt32LE(d.length, 12);
  e.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, d, e]);
}
function unpack(b) {
  // Map of name → Buffer; throws when anything does not add up
  let e = b.length - 22;
  while (e >= 0 && b.readUInt32LE(e) !== 0x06054b50) e--;
  if (e < 0) throw new Error('Not a zip');
  const out = new Map();
  let p = b.readUInt32LE(e + 16),
    total = 0;
  for (let i = b.readUInt16LE(e + 10); i > 0; i--) {
    if (b.readUInt32LE(p) !== 0x02014b50) throw new Error('Damaged zip');
    const how = b.readUInt16LE(p + 10),
      crc = b.readUInt32LE(p + 16),
      size = b.readUInt32LE(p + 20),
      full = b.readUInt32LE(p + 24),
      n = b.readUInt16LE(p + 28),
      at = b.readUInt32LE(p + 42),
      name = b.toString('utf8', p + 46, p + 46 + n).replace(/\\/g, '/');
    p += 46 + n + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
    if (name.endsWith('/')) continue;
    if ((total += full) > MAX) throw new Error('Too big');
    if (b.readUInt32LE(at) !== 0x04034b50) throw new Error('Damaged zip');
    const from = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28),
      raw = b.subarray(from, from + size);
    const data = how === 0 ? raw : how === 8 ? zlib.inflateRawSync(raw, { maxOutputLength: Math.max(1, full) }) : null;
    if (!data || data.length !== full || zlib.crc32(data) !== crc) throw new Error('Damaged zip');
    out.set(name, data);
  }
  return out;
}
module.exports = { pack, unpack };

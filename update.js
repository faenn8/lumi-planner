// Tells when a newer Lumi is out. Looking may happen by itself; downloading and installing only when a button is pressed.
const { createHash } = require('node:crypto'),
  fs = require('node:fs'),
  path = require('node:path'),
  { replace } = require('./files'),
  { Readable } = require('node:stream'),
  { pipeline } = require('node:stream/promises');
const setupName = v => `Lumi-Setup-${v}.exe`;
const newer = (a, b) => {
  const [x, y] = [a, b].map(v => v.split('.').map(Number)),
    i = x.findIndex((n, j) => n !== y[j]);
  return i >= 0 && x[i] > y[i];
};
const fingerprint = async f => {
  try {
    const h = createHash('sha256');
    for await (const b of fs.createReadStream(f)) h.update(b);
    return h.digest('hex');
  } catch {
    return ''; // not there
  }
};
// Anything that is not a finished release with its own fingerprint is an error, so it can never be offered.
function read(r) {
  const version = /^v(\d+\.\d+\.\d+)$/.exec(r.tag_name)?.[1],
    a = r.assets?.find(x => x.name === setupName(version)),
    sha = /^sha256:([0-9a-f]{64})$/.exec(a?.digest)?.[1];
  if (!sha || a.state !== 'uploaded' || !(a.size > 0) || r.draft || r.prerelease)
    throw new Error('Not a finished release');
  return { version, size: a.size, sha };
}

// latest: the address that describes the newest release; files: where the releases keep their files;
// dir: where a download is kept; tell: called with the state whenever it changes; patience: ms without an answer
function create({ latest, files, current, dir, fetch, tell = () => {}, patience = 20000 }) {
  let found = null, // the newer release: { version, size, sha }
    fresh = false, // the last look said that this is the newest
    step = '', // '', 'load' while downloading, 'ready' once it can be installed
    done = 0, // percent
    trouble = '', // 'look', 'load' or 'damaged'
    stopper = null;
  const state = () => ({
    version: found?.version || '',
    mb: found ? Math.round(found.size / 1048576) : 0,
    step,
    done,
    trouble,
    fresh,
  });
  let told = JSON.stringify(state());
  const set = (s, d = 0, t = '') => {
    [step, done, trouble] = [s, d, t];
    const now = JSON.stringify(state());
    if (now === told) return;
    told = now;
    tell(state());
  };
  // Right after an update the installer cannot be deleted: Windows looks it over for some ten seconds. So every look tries again.
  const tidy = () => {
    if (step === 'load' || !fs.existsSync(dir)) return;
    for (const f of fs.readdirSync(dir)) {
      const [, v, part] = /^Lumi-Setup-(\d+\.\d+\.\d+)\.exe(\.part)?$/.exec(f) || [];
      if (v && (part || !newer(v, current)))
        try {
          fs.rmSync(path.join(dir, f), { force: true });
        } catch {}
    }
  };
  tidy();

  // quiet: nobody asked, so a failure is not shown
  async function look(quiet) {
    tidy();
    let f;
    try {
      const signal = AbortSignal.timeout(patience),
        late = new Promise((_, no) => signal.addEventListener('abort', no)),
        ask = async () => {
          const r = await fetch(latest, {
            headers: { Accept: 'application/vnd.github+json' },
            cache: 'no-store',
            signal,
          });
          return read(r.ok && (await r.json()));
        };
      f = await Promise.race([ask(), late]);
    } catch {
      if (!quiet && step !== 'load') set(step, done, 'look');
      return false;
    }
    if (step === 'load') return true; // a running download is left alone, the next look will tell
    fresh = !newer(f.version, current);
    const same = !fresh && f.version === found?.version && f.sha === found.sha;
    found = fresh ? null : f;
    same ? set(step, done) : set('');
    return true;
  }
  async function load() {
    if (!found || step) return;
    const want = found,
      to = path.join(dir, setupName(want.version)),
      part = to + '.part',
      stop = (stopper = new AbortController()),
      sum = createHash('sha256');
    let timer,
      n = 0;
    const alive = () => {
      clearTimeout(timer);
      timer = setTimeout(() => stop.abort('silent'), patience);
    };
    set('load');
    try {
      if ((await fingerprint(to)) !== want.sha) {
        fs.mkdirSync(dir, { recursive: true });
        alive();
        const r = await fetch(`${files}/v${want.version}/${setupName(want.version)}`, {
          cache: 'no-store',
          signal: stop.signal,
        });
        if (!r.ok) throw new Error('GitHub answered ' + r.status);
        await pipeline(
          Readable.fromWeb(r.body),
          async function* (src) {
            for await (const b of src) {
              alive();
              n += b.length;
              if (n > want.size) return; // more than promised: no need for the rest
              sum.update(b);
              set('load', Math.floor((n / want.size) * 100));
              yield b;
            }
          },
          fs.createWriteStream(part),
          { signal: stop.signal },
        );
        if (n !== want.size || sum.digest('hex') !== want.sha) return set('', 0, 'damaged');
        replace(part, to);
      }
      set('ready', 100);
    } catch {
      set('', 0, stop.signal.reason === 'asked' ? '' : 'load');
    } finally {
      clearTimeout(timer);
      stopper = null;
      fs.rmSync(part, { force: true });
    }
  }
  return {
    state,
    look,
    load,
    stop: () => stopper?.abort('asked'),
    // the downloaded installer, if it is still exactly what was promised
    async file() {
      if (step !== 'ready') return '';
      const f = path.join(dir, setupName(found.version));
      if ((await fingerprint(f)) === found.sha) return f;
      fs.rmSync(f, { force: true });
      set('', 0, 'damaged');
      return '';
    },
  };
}
module.exports = { create };

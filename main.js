const {
  app,
  BrowserWindow,
  Tray,
  Menu,
  Notification,
  ipcMain,
  protocol,
  net,
  dialog,
  shell,
  globalShortcut,
  nativeImage,
  screen,
  clipboard,
} = require('electron');
const path = require('node:path'),
  fs = require('node:fs'),
  { pathToFileURL } = require('node:url'),
  { randomUUID } = require('node:crypto'),
  { spawn } = require('node:child_process');

if (process.env.LUMI_DATA) app.setPath('userData', process.env.LUMI_DATA); // used by the tests
const DIR = app.getPath('userData'),
  FILE = path.join(DIR, 'planner.json'),
  BACK = path.join(DIR, 'backups'),
  PHOTOS = path.join(DIR, 'photos'),
  PREFS = path.join(DIR, 'prefs.json');
const APP = path.join(__dirname, 'app'),
  ICON = path.join(__dirname, 'build', 'icon.png'),
  HOTKEY = 'Control+Shift+Space';
const OLD = process.env.LUMI_DATA ? process.env.LUMI_OLD : path.join(app.getPath('appData'), 'Pinknight'); // the app's first name
const { create: createPhone, newTopic } = require('./phone'),
  { create: createUpdater } = require('./update'),
  { pack, unpack } = require('./zip'),
  lang = require('./app/lang.js'),
  { tr } = lang,
  { isHex } = require('./app/theme.js');
let win = null,
  cap = null,
  look = { look: 'night' },
  pageReady = false,
  waiting = [],
  tray = null,
  quitting = false,
  hotkeyOk = false;

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();
// The ids keep the first name on purpose: that is how the installer knows to replace the old version.
app.setAppUserModelId('app.pinknight.planner');

/* ---------- files ---------- */
const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));
function writeJson(f, data) {
  const t = f + '.tmp';
  const h = fs.openSync(t, 'w');
  try {
    fs.writeFileSync(h, JSON.stringify(data));
    fs.fsyncSync(h);
  } finally {
    fs.closeSync(h);
  }
  fs.renameSync(t, f);
} // never leaves a half-written file
if (OLD && !fs.existsSync(FILE) && fs.existsSync(path.join(OLD, 'planner.json')))
  try {
    // bring the data along once; the old folder is left as it was
    fs.mkdirSync(DIR, { recursive: true });
    for (const f of ['photos', 'backups', 'prefs.json', 'planner.json'])
      if (fs.existsSync(path.join(OLD, f))) fs.cpSync(path.join(OLD, f), path.join(DIR, f), { recursive: true });
  } catch {}
let prefs = {
  tray: true,
  autostart: false,
  toldTray: false,
  phone: false,
  phoneHide: false,
  phoneTopic: '',
  lang: '',
  paint: null,
  zoom: 1,
  news: true,
};
try {
  prefs = { ...prefs, ...readJson(PREFS) };
} catch {}
if (!prefs.lang)
  try {
    prefs.lang =
      { 1038: 'hu', 1033: 'en', 1031: 'de' }[
        fs.readFileSync(path.join(path.dirname(process.execPath), 'language.txt'), 'latin1').trim()
      ] || '';
  } catch {} // what was picked in the installer
lang.set(prefs.lang); // Hungarian unless something else was picked
const frame = () =>
  isHex(prefs.paint?.bg) && isHex(prefs.paint?.ink) ? prefs.paint : { bg: '#160611', ink: '#ffeaf2' };
function load() {
  if (!fs.existsSync(FILE)) return { data: {} };
  const read = f => {
    const d = readJson(f);
    if (!plain(d)) throw new Error('Not a planner');
    return d;
  };
  try {
    return { data: read(FILE) };
  } catch {
    fs.copyFileSync(FILE, path.join(DIR, `planner-damaged-${Date.now()}.json`));
    for (const f of fs.existsSync(BACK)
      ? fs
          .readdirSync(BACK)
          .filter(f => /^planner-\d{4}-\d\d-\d\d\.json$/.test(f))
          .sort()
          .reverse()
      : [])
      try {
        return {
          data: read(path.join(BACK, f)),
          note: tr('Your planner file was damaged, so the backup {0} was opened.', f),
        };
      } catch {}
    return { data: {}, note: tr('Your planner file could not be read. A copy of it was kept in the data folder.') };
  }
}
let copied = '';
function backup() {
  // one copy per day, the last 14 are kept; also when the app stays open for weeks
  const now = new Date().toDateString();
  if (copied === now) return;
  copied = now;
  try {
    if (!fs.existsSync(FILE)) return;
    readJson(FILE);
    fs.mkdirSync(BACK, { recursive: true });
    const d = new Date(),
      f = path.join(
        BACK,
        `planner-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`,
      );
    if (!fs.existsSync(f)) fs.copyFileSync(FILE, f);
    fs.readdirSync(BACK)
      .filter(x => /^planner-\d{4}-\d\d-\d\d\.json$/.test(x))
      .sort()
      .slice(0, -14)
      .forEach(x => fs.unlinkSync(path.join(BACK, x)));
  } catch {}
}

// Photos nobody uses any more go to the Recycle Bin when the app starts. "Uses" includes every backup and kept copy,
// so going back to one of those still finds its photos; new ones stay a month in case an unfinished form needs them.
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
async function cleanPhotos() {
  try {
    if (!fs.existsSync(PHOTOS) || !fs.existsSync(FILE)) return;
    const used = new Set();
    for (const dir of [DIR, BACK])
      for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : [])
        if (/^planner.*\.json$/.test(f))
          for (const id of fs.readFileSync(path.join(dir, f), 'utf8').match(UUID) || []) used.add(id);
    for (const f of fs.readdirSync(PHOTOS)) {
      const p = path.join(PHOTOS, f);
      if (
        !/^[0-9a-f-]{36}\.jpg$/.test(f) ||
        used.has(f.slice(0, 36)) ||
        Date.now() - fs.statSync(p).mtimeMs < 30 * 864e5
      )
        continue;
      if (process.env.LUMI_DATA) fs.unlinkSync(p);
      else await shell.trashItem(p);
    }
  } catch {} // anything unreadable: leave every photo where it is
}

/* ---------- phone ---------- */
const SENT = path.join(DIR, 'phone.json');
const phone = createPhone({
  base: (process.env.LUMI_DATA && process.env.LUMI_NTFY) || 'https://ntfy.sh',
  fetch: (...a) => net.fetch(...a),
  save: d => writeJson(SENT, d),
  load: () => {
    try {
      return readJson(SENT);
    } catch {
      return {};
    }
  },
});

/* ---------- new versions: it only looks and tells; downloading and installing wait for a button ---------- */
const hub = process.env.LUMI_DATA ? process.env.LUMI_GITHUB : ''; // '' is the real one; a test without one never looks
const updater = createUpdater({
  latest: (hub || 'https://api.github.com') + '/repos/faenn8/lumi-planner/releases/latest',
  files: (hub || 'https://github.com') + '/faenn8/lumi-planner/releases/download',
  current: app.getVersion(),
  dir: path.join(process.env.LUMI_DATA || app.getPath('temp'), 'lumi-update'),
  fetch: (...a) => net.fetch(...a),
  tell: s => win?.webContents.send('update', s),
});
let nextLook;
async function lookForNews() {
  const good = hub === undefined || !prefs.news || (await updater.look(true));
  clearTimeout(nextLook);
  nextLook = setTimeout(lookForNews, good ? 432e5 : 18e5); // twice a day; without an answer again in half an hour
}
// Silent, so the language is not asked again; the installer waits for Lumi to close and opens the new one after.
const install = f =>
  new Promise((ok, no) => {
    const p = spawn(f, ['/S', '--updated', '--force-run'], { detached: true, stdio: 'ignore' });
    p.once('error', no).once('spawn', () => {
      p.unref();
      ok();
    });
  });

/* ---------- window ---------- */
function show() {
  if (!win) return;
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}
function capture() {
  // a small window on top of everything, so the shortcut always does something you can see
  if (cap) {
    if (cap.isVisible() && cap.isFocused()) return putAway();
    return popUp();
  }
  cap = new BrowserWindow({
    width: 560,
    height: 128,
    show: false,
    frame: false,
    resizable: false,
    maximizable: false,
    minimizable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    backgroundColor: frame().bg,
    icon: ICON,
    title: tr('Catch a thought'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  cap.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  cap.webContents.on('will-navigate', e => e.preventDefault());
  cap.on('blur', () => cap?.hide());
  cap.on('closed', () => {
    cap = null;
  });
  cap.on('page-title-updated', e => e.preventDefault());
  cap.webContents.once('did-finish-load', popUp);
  cap.loadURL('app://capture/capture.html'); // its own address, so zooming the planner leaves this small window alone
}
// A window that is only hidden keeps the keyboard, so typing would go nowhere. Minimizing makes Windows hand it back
// to the program that was in front before; blur() would give it to the taskbar.
function putAway() {
  if (cap?.isVisible() && !cap.isMinimized()) {
    cap.setOpacity(0);
    cap.minimize();
    cap.hide();
  }
}
function popUp() {
  if (cap.isMinimized()) cap.restore(); // before measuring: a minimized window has no useful size
  const a = screen.getDisplayNearestPoint(screen.getCursorScreenPoint()).workArea,
    [w, h] = cap.getSize();
  cap.setPosition(Math.round(a.x + (a.width - w) / 2), Math.round(a.y + a.height * 0.28 - h / 2));
  cap.setOpacity(1);
  cap.show();
  cap.focus();
  cap.webContents.send('capture', look, lang.now());
}
function passOn(t) {
  return new Promise((ok, no) => {
    const id = randomUUID(),
      timer = setTimeout(() => {
        saved.delete(id);
        no(new Error('Not saved'));
      }, 5000);
    saved.set(id, good => {
      clearTimeout(timer);
      saved.delete(id);
      good ? ok() : no(new Error('Not saved'));
    });
    const go = () => win.webContents.send('thought', id, t);
    pageReady ? go() : waiting.push(go);
  });
}
const saved = new Map();
// Where the window was left. A place that is no longer on any screen does not count.
function place() {
  const a = prefs.at;
  if (plain(a) && [a.x, a.y, a.width, a.height].every(Number.isInteger)) {
    const s = screen.getDisplayMatching(a).workArea,
      w = Math.min(a.x + a.width, s.x + s.width) - Math.max(a.x, s.x),
      top = a.y >= s.y - 8 && a.y < s.y + s.height - 80;
    if (w > 200 && top) return { x: a.x, y: a.y, width: a.width, height: a.height };
  }
  const s = screen.getPrimaryDisplay().workAreaSize;
  return { width: Math.min(1360, s.width), height: Math.min(900, s.height) };
}
let placeT;
function savePlace() {
  clearTimeout(placeT);
  if (!win || win.isMinimized() || !win.isVisible()) return;
  const at = win.getNormalBounds(),
    full = win.isMaximized();
  if (JSON.stringify([at, full]) === JSON.stringify([prefs.at, prefs.full])) return;
  prefs.at = at;
  prefs.full = full;
  try {
    writeJson(PREFS, prefs);
  } catch {} // not worth a message
}
function keepPlace() {
  clearTimeout(placeT);
  placeT = setTimeout(savePlace, 400);
}
function create() {
  win = new BrowserWindow({
    ...place(),
    minWidth: 940,
    minHeight: 600,
    show: false,
    backgroundColor: frame().bg,
    icon: ICON,
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: frame().bg, symbolColor: frame().ink, height: 36 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      backgroundThrottling: false,
      autoplayPolicy: 'no-user-gesture-required',
    },
  }); // the timer may ring before the first click
  win.loadURL('app://planner/index.html');
  win.webContents.on('did-finish-load', zoom);
  if (prefs.full === true) win.once('show', () => win.maximize());
  for (const e of ['resize', 'move', 'maximize', 'unmaximize']) win.on(e, keepPlace);
  win.once('ready-to-show', () => {
    if (!process.argv.includes('--hidden') || !prefs.tray) win.show();
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.webContents.on('render-process-gone', () => {
    pageReady = false;
    if (!quitting) win?.reload();
  });
  win.on('closed', () => {
    win = null;
    app.quit();
  });
  win.on('close', e => {
    savePlace();
    if (quitting || !prefs.tray || !tray) return;
    e.preventDefault();
    win.hide();
    if (!prefs.toldTray) {
      prefs.toldTray = true;
      writeJson(PREFS, prefs);
      notify(
        tr('Lumi is still here'),
        tr('It stays by the clock so reminders reach you. Right-click the icon to quit.'),
      );
    }
  });
}
const zoom = () => {
  const z = Math.min(2, Math.max(0.6, +prefs.zoom || 1));
  win?.webContents.setZoomFactor(z);
};
const live = new Set();
function notify(title, body) {
  if (process.env.LUMI_DATA || !Notification.isSupported()) return;
  /* the first one points the Start menu icon at the running program, so never from a test */ const n =
    new Notification({ title: String(title).slice(0, 120), body: String(body).slice(0, 240), icon: ICON });
  live.add(n);
  n.on('click', () => {
    live.delete(n);
    show();
  });
  n.on('close', () => live.delete(n));
  n.show();
}
function applyPrefs() {
  if (prefs.tray && !tray) {
    tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 }));
    tray.setToolTip('Lumi');
    tray.on('click', () => show());
  } else if (!prefs.tray && tray) {
    tray.destroy();
    tray = null;
  }
  tray?.setContextMenu(
    Menu.buildFromTemplate([
      { label: tr('Open Lumi'), click: () => show() },
      { label: tr('Catch a thought'), click: () => capture() },
      { type: 'separator' },
      {
        label: tr('Quit'),
        click: () => {
          quitting = true;
          app.quit();
        },
      },
    ]),
  );
  // never from a test: it would switch off the real one
  if (app.isPackaged && !process.env.LUMI_DATA)
    app.setLoginItemSettings({ openAtLogin: prefs.autostart, args: ['--hidden'] });
}

/* ---------- what the page may ask for ---------- */
const ours = e => /^app:\/\/(planner|capture)\//.test(e.senderFrame?.url || '');
const handle = (name, fn) =>
  ipcMain.handle(name, (e, ...a) => {
    if (!ours(e)) throw new Error('Not allowed');
    return fn(...a);
  });
const plain = o => o && typeof o === 'object' && !Array.isArray(o);
handle('load', load);
handle('save', data => {
  if (!plain(data)) throw new Error('Bad data');
  backup();
  writeJson(FILE, data);
});
ipcMain.on('saveNow', (e, data) => {
  try {
    if (ours(e) && plain(data)) writeJson(FILE, data);
  } catch {}
  e.returnValue = 0;
}); // the last words before the window goes away
handle('keepOriginal', () => {
  if (fs.existsSync(FILE)) fs.copyFileSync(FILE, path.join(DIR, `planner-original-${Date.now()}.json`));
});
handle('photo', bytes => {
  const b = Buffer.from(bytes);
  if (b.length > 8e6 || b[0] !== 0xff || b[1] !== 0xd8) throw new Error('Bad photo');
  fs.mkdirSync(PHOTOS, { recursive: true });
  const id = randomUUID();
  fs.writeFileSync(path.join(PHOTOS, id + '.jpg'), b);
  return id;
});
handle('notify', notify);
handle('theme', p => {
  if (!plain(p) || !isHex(p.bg) || !isHex(p.ink) || !plain(p.s)) throw new Error('Bad colours');
  look = { look: String(p.s.look), mbg: String(p.s.mbg), mhot: String(p.s.mhot) };
  win?.setTitleBarOverlay?.({ color: p.bg, symbolColor: p.ink, height: 36 });
  win?.setBackgroundColor(p.bg);
  cap?.setBackgroundColor(p.bg);
  if (prefs.paint?.bg !== p.bg || prefs.paint?.ink !== p.ink) {
    prefs.paint = { bg: p.bg, ink: p.ink };
    writeJson(PREFS, prefs);
  } // so the next start opens in the right colour
});
handle('ready', () => {
  pageReady = true;
  waiting.splice(0).forEach(f => f());
});
handle('thought', t => {
  t = String(t).trim().slice(0, 300);
  if (!t) throw new Error('Empty');
  return passOn(t);
});
handle('thoughtSaved', (id, good) => {
  saved.get(id)?.(good);
});
handle('closeCapture', putAway);
handle('prefs', p => {
  if (plain(p)) {
    for (const k of ['tray', 'autostart', 'phone', 'phoneHide', 'news']) if (typeof p[k] === 'boolean') prefs[k] = p[k];
    if (lang.NAMES.some(n => n[0] === p.lang)) {
      prefs.lang = p.lang;
      lang.set(p.lang);
      cap?.setTitle(tr('Catch a thought'));
    }
    if (p.zoom >= 0.6 && p.zoom <= 2) {
      prefs.zoom = p.zoom;
      zoom();
    }
    if (prefs.phone && (!prefs.phoneTopic || p.phoneNew === true)) prefs.phoneTopic = newTopic();
    writeJson(PREFS, prefs);
    applyPrefs();
    if (p.news === true) lookForNews();
  }
  return {
    lang: lang.now(),
    phone: prefs.phone,
    phoneHide: prefs.phoneHide,
    phoneTopic: prefs.phoneTopic,
    tray: prefs.tray,
    autostart: prefs.autostart,
    zoom: prefs.zoom,
    hotkey: hotkeyOk,
    news: prefs.news,
    version: app.getVersion(),
    updated: process.argv.includes('--updated'), // the installer has just started this version
  };
});
handle('update', async what => {
  if (what === 'look') await updater.look();
  if (what === 'load') await updater.load();
  if (what === 'stop') updater.stop();
  if (what === 'install')
    try {
      const f = await updater.file();
      if (f) {
        await install(f);
        app.quit();
      }
    } catch {
      return { ...updater.state(), trouble: 'start' };
    }
  return updater.state();
});
handle('phoneSync', list => {
  if (!prefs.phoneTopic) return '';
  if (!Array.isArray(list)) throw new Error('Bad list');
  return phone.sync({
    topic: prefs.phoneTopic,
    hide: prefs.phoneHide,
    tr,
    list: prefs.phone
      ? list.slice(0, 100).map(r => ({
          key: String(r.key).slice(0, 200),
          title: String(r.title).slice(0, 200),
          body: String(r.body).slice(0, 300),
          at: +r.at || 0,
        }))
      : [],
  });
});
handle('phoneTest', () => (prefs.phone ? phone.test(prefs.phoneTopic, tr) : 'Phone reminders are off'));
handle('copy', t => clipboard.writeText(String(t).slice(0, 200)));
handle('folder', () => shell.openPath(DIR));
// A backup is a zip with the planner and its photos. Older backups, a lone .json, still open.
handle('export', async data => {
  if (!plain(data)) throw new Error('Bad data');
  const d = new Date(),
    day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const r = await dialog.showSaveDialog(win, {
    defaultPath: `lumi-backup-${day}.zip`,
    filters: [{ name: tr('Lumi backup'), extensions: ['zip'] }],
  });
  if (r.canceled) return false;
  const json = JSON.stringify(data, null, 1),
    files = [['planner.json', Buffer.from(json)]];
  for (const id of new Set(json.match(UUID))) {
    const f = path.join(PHOTOS, id + '.jpg');
    if (fs.existsSync(f)) files.push([`photos/${id}.jpg`, fs.readFileSync(f)]);
  }
  const t = r.filePath + '.tmp';
  fs.writeFileSync(t, pack(files));
  fs.renameSync(t, r.filePath);
  return true;
});
let staged = new Map(); // photos of a backup that was opened but not accepted yet
handle('import', async () => {
  const r = await dialog.showOpenDialog(win, {
    properties: ['openFile'],
    filters: [{ name: tr('Lumi backup'), extensions: ['zip', 'json'] }],
  });
  if (r.canceled) return null;
  staged = new Map();
  const b = fs.readFileSync(r.filePaths[0]);
  if (b.readUInt16LE(0) !== 0x4b50) return JSON.parse(b.toString('utf8').replace(/^\uFEFF/, ''));
  const z = unpack(b);
  for (const [n, x] of z) {
    const m = n.match(/^photos\/([0-9a-f-]{36})\.jpg$/);
    if (m && x.length <= 8e6 && x[0] === 0xff && x[1] === 0xd8) staged.set(m[1], x);
  }
  return JSON.parse(z.get('planner.json').toString('utf8'));
});
// right before a backup replaces everything: keep what is there now, then bring the photos in
handle('beforeRestore', data => {
  if (!plain(data)) throw new Error('Bad data');
  fs.mkdirSync(BACK, { recursive: true });
  writeJson(path.join(BACK, `planner-before-restore-${Date.now()}.json`), data);
  fs.mkdirSync(PHOTOS, { recursive: true });
  for (const [id, x] of staged) {
    const f = path.join(PHOTOS, id + '.jpg');
    if (!fs.existsSync(f)) fs.writeFileSync(f, x);
  }
  staged = new Map();
});

app.on('second-instance', () => show());
app.on('before-quit', () => {
  quitting = true;
});
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => globalShortcut.unregisterAll());
app.whenReady().then(() => {
  protocol.handle('app', req => {
    const u = new URL(req.url),
      p = decodeURIComponent(u.pathname),
      ph = p.match(/^\/photo\/([0-9a-f-]{36})$/);
    if (!['planner', 'capture'].includes(u.host)) return new Response('', { status: 404 });
    const f = ph ? path.join(PHOTOS, ph[1] + '.jpg') : path.join(APP, path.normalize(p));
    if ((!ph && !f.startsWith(APP + path.sep)) || !fs.existsSync(f)) return new Response('', { status: 404 });
    return net.fetch(pathToFileURL(f).toString());
  });
  Menu.setApplicationMenu(null);
  backup();
  cleanPhotos();
  create();
  applyPrefs();
  if (process.env.LUMI_DATA) process.on('lumi-test-capture', capture); // lets the tests press the shortcut
  hotkeyOk = globalShortcut.register(HOTKEY, capture);
  lookForNews();
});

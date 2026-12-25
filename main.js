const { app, BrowserWindow, Tray, Menu, Notification, ipcMain, protocol, net, dialog, shell, globalShortcut, nativeImage } = require('electron');
const path = require('node:path'), fs = require('node:fs'), { pathToFileURL } = require('node:url'), { randomUUID } = require('node:crypto');

if (process.env.PINKNIGHT_DATA) app.setPath('userData', process.env.PINKNIGHT_DATA); // used by the tests
const DIR = app.getPath('userData'), FILE = path.join(DIR, 'planner.json'), BACK = path.join(DIR, 'backups'), PHOTOS = path.join(DIR, 'photos'), PREFS = path.join(DIR, 'prefs.json');
const APP = path.join(__dirname, 'app'), ICON = path.join(__dirname, 'build', 'icon.png'), HOTKEY = 'Control+Shift+Space';
let win = null, tray = null, quitting = false, hotkeyOk = false;

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true } }]);
if (!app.requestSingleInstanceLock()) app.quit();
app.setAppUserModelId('app.pinknight.planner');

/* ---------- files ---------- */
const readJson = f => JSON.parse(fs.readFileSync(f, 'utf8'));
function writeJson(f, data) { const t = f + '.tmp'; fs.writeFileSync(t, JSON.stringify(data)); fs.renameSync(t, f); } // never leaves a half-written file
let prefs = { tray: true, autostart: false, toldTray: false };
try { prefs = { ...prefs, ...readJson(PREFS) }; } catch {}
function load() {
  if (!fs.existsSync(FILE)) return { data: {} };
  try { return { data: readJson(FILE) }; } catch {
    fs.copyFileSync(FILE, path.join(DIR, `planner-damaged-${Date.now()}.json`));
    for (const f of fs.existsSync(BACK) ? fs.readdirSync(BACK).sort().reverse() : []) try { return { data: readJson(path.join(BACK, f)), note: `Your planner file was damaged, so the backup ${f} was opened.` }; } catch {}
    return { data: {}, note: 'Your planner file could not be read. A copy of it was kept in the data folder.' };
  }
}
function backup() { // one copy per day, the last 14 are kept
  try {
    if (!fs.existsSync(FILE)) return; readJson(FILE); fs.mkdirSync(BACK, { recursive: true });
    const d = new Date(), f = path.join(BACK, `planner-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`);
    if (!fs.existsSync(f)) fs.copyFileSync(FILE, f);
    fs.readdirSync(BACK).filter(x => /^planner-\d{4}-\d\d-\d\d\.json$/.test(x)).sort().slice(0, -14).forEach(x => fs.unlinkSync(path.join(BACK, x)));
  } catch {}
}

/* ---------- window ---------- */
function show(msg) { if (!win) return; if (win.isMinimized()) win.restore(); win.show(); win.focus(); if (msg) win.webContents.send(msg); }
function create() {
  win = new BrowserWindow({ width: 1360, height: 900, minWidth: 940, minHeight: 600, show: false, backgroundColor: '#160611', icon: ICON, titleBarStyle: 'hidden', titleBarOverlay: { color: '#160611', symbolColor: '#ffeaf2', height: 36 },
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false } });
  win.loadURL('app://planner/index.html');
  win.once('ready-to-show', () => { if (!process.argv.includes('--hidden')) win.show(); });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', e => e.preventDefault());
  win.on('close', e => {
    if (quitting || !prefs.tray || !tray) return;
    e.preventDefault(); win.hide();
    if (!prefs.toldTray) { prefs.toldTray = true; writeJson(PREFS, prefs); notify('Pinknight is still here', 'It stays by the clock so reminders reach you. Right-click the icon to quit.'); }
  });
}
const live = new Set();
function notify(title, body) { if (!Notification.isSupported()) return; const n = new Notification({ title: String(title).slice(0, 120), body: String(body).slice(0, 240), icon: ICON }); live.add(n); n.on('click', () => { live.delete(n); show(); }); n.on('close', () => live.delete(n)); n.show(); }
function applyPrefs() {
  if (prefs.tray && !tray) {
    tray = new Tray(nativeImage.createFromPath(ICON).resize({ width: 16, height: 16 })); tray.setToolTip('Pinknight'); tray.on('click', () => show());
    tray.setContextMenu(Menu.buildFromTemplate([{ label: 'Open Pinknight', click: () => show() }, { label: 'Catch a thought', click: () => show('capture') }, { type: 'separator' }, { label: 'Quit', click: () => { quitting = true; app.quit(); } }]));
  } else if (!prefs.tray && tray) { tray.destroy(); tray = null; }
  if (app.isPackaged) app.setLoginItemSettings({ openAtLogin: prefs.autostart, args: ['--hidden'] });
}

/* ---------- what the page may ask for ---------- */
const handle = (name, fn) => ipcMain.handle(name, (e, ...a) => { if (!e.senderFrame?.url.startsWith('app://planner/')) throw new Error('Not allowed'); return fn(...a); });
const plain = o => o && typeof o === 'object' && !Array.isArray(o);
handle('load', load);
handle('save', data => { if (!plain(data)) throw new Error('Bad data'); writeJson(FILE, data); });
handle('photo', bytes => { const b = Buffer.from(bytes); if (b.length > 8e6 || b[0] !== 0xff || b[1] !== 0xd8) throw new Error('Bad photo'); fs.mkdirSync(PHOTOS, { recursive: true }); const id = randomUUID(); fs.writeFileSync(path.join(PHOTOS, id + '.jpg'), b); return id; });
handle('notify', notify);
handle('theme', night => win?.setTitleBarOverlay?.({ color: night ? '#160611' : '#ffe4ed', symbolColor: night ? '#ffeaf2' : '#43091f', height: 36 }));
handle('prefs', p => { if (plain(p)) { for (const k of ['tray', 'autostart']) if (typeof p[k] === 'boolean') prefs[k] = p[k]; writeJson(PREFS, prefs); applyPrefs(); } return { tray: prefs.tray, autostart: prefs.autostart, hotkey: hotkeyOk, version: app.getVersion() }; });
handle('folder', () => shell.openPath(DIR));
handle('export', async data => { const r = await dialog.showSaveDialog(win, { defaultPath: 'pinknight-backup.json', filters: [{ name: 'Pinknight backup', extensions: ['json'] }] }); if (r.canceled) return false; fs.writeFileSync(r.filePath, JSON.stringify(data, null, 1)); return true; });
handle('import', async () => { const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [{ name: 'Pinknight backup', extensions: ['json'] }] }); return r.canceled ? null : readJson(r.filePaths[0]); });

app.on('second-instance', () => show());
app.on('before-quit', () => { quitting = true; });
app.on('window-all-closed', () => app.quit());
app.on('will-quit', () => globalShortcut.unregisterAll());
app.whenReady().then(() => {
  protocol.handle('app', req => {
    const u = new URL(req.url), p = decodeURIComponent(u.pathname), ph = p.match(/^\/photo\/([0-9a-f-]{36})$/);
    if (u.host !== 'planner') return new Response('', { status: 404 });
    const f = ph ? path.join(PHOTOS, ph[1] + '.jpg') : path.join(APP, path.normalize(p));
    if ((!ph && !f.startsWith(APP + path.sep)) || !fs.existsSync(f)) return new Response('', { status: 404 });
    return net.fetch(pathToFileURL(f).toString());
  });
  Menu.setApplicationMenu(null);
  backup(); create(); applyPrefs();
  hotkeyOk = globalShortcut.register(HOTKEY, () => show('capture'));
});

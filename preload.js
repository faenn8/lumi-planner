const { contextBridge, ipcRenderer } = require('electron');
const call =
  n =>
  (...a) =>
    ipcRenderer.invoke(n, ...a);
contextBridge.exposeInMainWorld('planner', {
  load: call('load'),
  save: call('save'),
  saveNow: d => ipcRenderer.sendSync('saveNow', d),
  keepOriginal: call('keepOriginal'),
  photo: call('photo'),
  notify: call('notify'),
  theme: call('theme'),
  prefs: call('prefs'),
  folder: call('folder'),
  export: call('export'),
  import: call('import'),
  beforeRestore: call('beforeRestore'),
  ready: call('ready'),
  phoneSync: call('phoneSync'),
  phoneTest: call('phoneTest'),
  copy: call('copy'),
  update: call('update'),
  onUpdate: f => ipcRenderer.on('update', (e, s) => f(s)),
  thought: call('thought'),
  thoughtSaved: call('thoughtSaved'),
  closeCapture: call('closeCapture'),
  onCapture: f => ipcRenderer.on('capture', (e, look, lang) => f(look, lang)),
  onThought: f => ipcRenderer.on('thought', (e, id, text) => f(id, text)),
});

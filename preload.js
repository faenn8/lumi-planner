const { contextBridge, ipcRenderer } = require('electron');
const call = n => (...a) => ipcRenderer.invoke(n, ...a);
contextBridge.exposeInMainWorld('planner', {
  load: call('load'), save: call('save'), photo: call('photo'), notify: call('notify'), theme: call('theme'), prefs: call('prefs'),
  folder: call('folder'), export: call('export'), import: call('import'), ready: call('ready'), phoneSync: call('phoneSync'), phoneTest: call('phoneTest'), copy: call('copy'), thought: call('thought'), thoughtSaved: call('thoughtSaved'), closeCapture: call('closeCapture'),
  onCapture: f => ipcRenderer.on('capture', (e, look, lang) => f(look, lang)), onThought: f => ipcRenderer.on('thought', (e, id, text) => f(id, text))
});

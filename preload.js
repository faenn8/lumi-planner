const { contextBridge, ipcRenderer } = require('electron');
const call = n => (...a) => ipcRenderer.invoke(n, ...a);
contextBridge.exposeInMainWorld('planner', {
  load: call('load'), save: call('save'), photo: call('photo'), notify: call('notify'), theme: call('theme'), prefs: call('prefs'),
  folder: call('folder'), export: call('export'), import: call('import'), onCapture: f => ipcRenderer.on('capture', () => f())
});

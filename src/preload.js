const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  getState: () => ipcRenderer.invoke('get-state'),
  saveConfig: (c) => ipcRenderer.invoke('save-config', c),
  setStatus: (date, id, status) => ipcRenderer.invoke('set-status', date, id, status),
  alertData: () => ipcRenderer.invoke('alert-data'),
  alertAction: (action) => ipcRenderer.invoke('alert-action', action),
  testAlert: () => ipcRenderer.invoke('test-alert'),
  testPeek: () => ipcRenderer.invoke('test-peek'),
  peekData: () => ipcRenderer.invoke('peek-data'),
  peekClose: () => ipcRenderer.invoke('peek-close'),
  peekAction: (a) => ipcRenderer.invoke('peek-action', a),
  pauseCustom: (m) => ipcRenderer.invoke('pause-custom', m),
  openSupport: () => ipcRenderer.invoke('open-support'),
  openDataFolder: () => ipcRenderer.invoke('open-data-folder'),
  checkUpdate: () => ipcRenderer.invoke('update-check'),
  installUpdate: () => ipcRenderer.invoke('update-install'),
  goodbyeData: () => ipcRenderer.invoke('goodbye-data'),
  goodbyeChoice: (c) => ipcRenderer.invoke('goodbye-choice', c),
  onStateChanged: (cb) => ipcRenderer.on('state-changed', () => cb()),
  onOpenTab: (cb) => ipcRenderer.on('open-tab', (_e, tab) => cb(tab)),
});

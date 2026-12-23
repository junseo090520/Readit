const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('bookGrass', {
  listReports: () => ipcRenderer.invoke('reports:list'),
  saveReport: (report) => ipcRenderer.invoke('reports:save', report),
  removeReport: (id) => ipcRenderer.invoke('reports:remove', id),
  getPinned: () => ipcRenderer.invoke('pin:get'),
  setPinned: (pinned) => ipcRenderer.invoke('pin:set', pinned),
});

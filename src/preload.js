const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('readit', {
  listReports: () => ipcRenderer.invoke('reports:list'),
  saveReport: (report) => ipcRenderer.invoke('reports:save', report),
  removeReport: (id) => ipcRenderer.invoke('reports:remove', id),
  listFinished: () => ipcRenderer.invoke('finished:list'),
  saveFinished: (titles) => ipcRenderer.invoke('finished:save', titles),
  getPinned: () => ipcRenderer.invoke('pin:get'),
  setPinned: (pinned) => ipcRenderer.invoke('pin:set', pinned),
});

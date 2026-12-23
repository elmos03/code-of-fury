'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('COF_APP', { full: on => ipcRenderer.send('full', !!on), quit: () => ipcRenderer.send('quit'), onFull: f => ipcRenderer.on('full', (e, v) => f(v)), import: () => ipcRenderer.sendSync('import') });

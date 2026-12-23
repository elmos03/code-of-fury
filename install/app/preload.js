'use strict';
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('COF_APP', { full: on => ipcRenderer.send('full', !!on), quit: () => ipcRenderer.send('quit'), onFull: f => ipcRenderer.on('full', (e, v) => f(v)), bench: process.argv.includes('--cof-bench=cold') ? 'cold' : process.argv.includes('--cof-bench'), report: s => ipcRenderer.send('report', String(s)), import: () => ipcRenderer.sendSync('import') });

// Code of Fury - the window the game runs in. (c) All rights reserved - Eli Amos
'use strict';
const { app, BrowserWindow, protocol, ipcMain, session, Menu } = require('electron'); const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, 'game'), HOME = path.dirname(app.getPath('exe')), GAME = 'cof://game/', TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', json: 'application/json', png: 'image/png', webp: 'image/webp', ico: 'image/x-icon', ogg: 'audio/ogg', txt: 'text/plain; charset=utf-8' };
// options, progress and installed updates live next to the game, in the folder "save"
const SAVE = process.env.COF_SAVE || path.join(HOME, 'save'); try { fs.mkdirSync(SAVE, { recursive: true }); fs.accessSync(SAVE, fs.constants.W_OK); app.setPath('userData', SAVE); } catch { /* a folder without write access: Windows keeps the save in the user's own folder */ }
app.setAppUserModelId('CodeOfFury'); app.commandLine.appendSwitch('force_high_performance_gpu'); app.commandLine.appendSwitch('ignore-gpu-blocklist'); app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); for (const k of ['disable-component-update', 'disable-background-networking', 'disable-domain-reliability', 'no-pings']) app.commandLine.appendSwitch(k); app.commandLine.appendSwitch('gpu-disk-cache-size-kb', '524288');
protocol.registerSchemesAsPrivileged([{ scheme: 'cof', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true, codeCache: true } }]);
let win = null; if (!app.requestSingleInstanceLock()) app.quit(); else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  const first = () => { try { return !JSON.parse(fs.readFileSync(path.join(SAVE, 'window.json'), 'utf8')).windowed; } catch { return true; } };
  const full = on => { if (!win) return; win.setFullScreen(!!on); try { fs.writeFileSync(path.join(SAVE, 'window.json'), JSON.stringify({ windowed: !on })); } catch { /* not important */ } };
  ipcMain.on('full', (e, on) => full(on)); ipcMain.on('quit', () => app.quit()); const COLD = process.argv.includes('--bench-cold'), BENCH = COLD || process.argv.includes('--bench'); ipcMain.on('report', (e, s) => { if (!BENCH) return; try { fs.writeFileSync(path.join(SAVE, 'bench.json'), s); } catch { /* nothing to write to */ } app.quit(); });
  // progress made in the first version, which ran in the browser, moves over once
  ipcMain.on('import', e => { const f = path.join(SAVE, 'import.json'); try { const s = fs.readFileSync(f, 'utf8'); JSON.parse(s); fs.renameSync(f, path.join(SAVE, 'imported.json')); e.returnValue = s; } catch { e.returnValue = null; } });
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);
    protocol.handle('cof', async r => { let p; try { p = path.normalize(path.join(ROOT, decodeURIComponent(new URL(r.url).pathname))); } catch { return new Response('', { status: 400 }); } if (!p.startsWith(ROOT + path.sep)) return new Response('', { status: 403 }); try { const b = await fs.promises.readFile(p); return new Response(b, { headers: { 'content-type': TYPES[path.extname(p).slice(1)] || 'application/octet-stream', 'cache-control': 'no-cache' } }); } catch { return new Response('', { status: 404 }); } });
    session.defaultSession.setPermissionRequestHandler((w, k, ok) => ok(k === 'fullscreen' || k === 'pointerLock')); session.defaultSession.setSpellCheckerEnabled(false);
    win = new BrowserWindow({ width: 1280, height: 720, minWidth: 960, minHeight: 540, show: false, fullscreen: first(), backgroundColor: '#05060a', title: 'Code of Fury', icon: path.join(ROOT, 'icon.png'), autoHideMenuBar: true, webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, devTools: !!process.env.COF_DEV, backgroundThrottling: true, spellcheck: false, additionalArguments: COLD ? ['--cof-bench=cold'] : BENCH ? ['--cof-bench'] : [] } });
    win.once('ready-to-show', () => { win.show(); win.focus(); }); win.on('closed', () => { win = null; });
    for (const [e, v] of [['enter-full-screen', true], ['leave-full-screen', false]]) win.on(e, () => win?.webContents.send('full', v));
    win.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); win.webContents.on('will-navigate', (e, u) => { if (!u.startsWith(GAME)) e.preventDefault(); });
    // if the graphics driver stops, the game starts again by itself, but not in an endless loop
    let n = 0; win.webContents.on('render-process-gone', (e, d) => { if (d.reason !== 'clean-exit' && n++ < 2) win?.loadURL(GAME + 'index.html'); });
    win.loadURL(GAME + 'index.html');
  });
  app.on('window-all-closed', () => app.quit());
}

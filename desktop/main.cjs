'use strict';
// Desktop-Hülle für SPRICH MIR NACH. Lädt das gebaute Spiel (desktop/app) über ein eigenes app://-Schema,
// damit Kamera, Mikrofon (sicherer Kontext), WebAssembly (MediaPipe) und localStorage wie im Browser funktionieren.
const { app, BrowserWindow, ipcMain, protocol, screen, session, systemPreferences, Menu, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const display = require('./display.cjs');
const { createSteam, handle, readAppId } = require('./steam.cjs');
const pkg = require('./package.json');

const APP_DIR = path.join(__dirname, 'app');
const DEV_URL = process.env.ELECTRON_START_URL || '';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.wasm': 'application/wasm', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.task': 'application/octet-stream',
  '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.woff': 'font/woff', '.map': 'application/json',
};

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } },
]);

// Schalter für Chromium gelten nur, wenn sie vor dem Start gesetzt sind.
const displayFile = path.join(app.getPath('userData'), 'display.json');
let shown = display.load(displayFile);
if (process.argv.includes('--fullscreen')) shown.fullscreen = true;
if (process.argv.includes('--windowed')) shown.fullscreen = false;
const vsyncActive = shown.vsync;
if (!vsyncActive) { app.commandLine.appendSwitch('disable-gpu-vsync'); app.commandLine.appendSwitch('disable-frame-rate-limit'); }
// Laptops mit zwei Grafikchips: den starken nehmen. Sonst läuft das Spiel oft auf dem sparsamen.
app.commandLine.appendSwitch('force_high_performance_gpu');
// Das Spiel spricht mit keinem Server, auch Chromium nicht (Wörterbücher, Komponenten): kein Name außer localhost wird aufgelöst.
app.commandLine.appendSwitch('disable-component-update');
app.commandLine.appendSwitch('host-resolver-rules', 'MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1');
app.commandLine.appendSwitch('no-proxy-server');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required'); // Ton auch, wenn der erste Druck vom Gamepad kommt

const steam = createSteam({ appId: readAppId(pkg), packaged: app.isPackaged });
if ((steam && steam.restart) || !app.requestSingleInstanceLock()) app.exit(0);

let win = null;

function windowSize() {
  // Nie größer als der Bildschirm, sonst liegt der Rand unerreichbar außerhalb.
  const area = screen.getPrimaryDisplay().workAreaSize;
  return { width: Math.min(shown.width, area.width), height: Math.min(shown.height, area.height) };
}
function setDisplay(patch) {
  const before = shown;
  shown = display.sanitize(patch, shown);
  display.save(displayFile, shown);
  if (!win) return;
  if (shown.fullscreen !== before.fullscreen) win.setFullScreen(shown.fullscreen);
  if (!shown.fullscreen && (before.fullscreen || shown.width !== before.width || shown.height !== before.height)) {
    const fit = () => { const s = windowSize(); win.setContentSize(s.width, s.height); win.center(); };
    if (win.isFullScreen()) win.once('leave-full-screen', fit); else fit();
  }
}
function registerIpc() {
  ipcMain.on('display:get', (e) => { e.returnValue = { ...shown, vsyncActive }; });
  ipcMain.on('display:set', (e, patch) => { setDisplay(patch); e.returnValue = true; });
  ipcMain.on('app:quit', () => app.quit());
  ipcMain.on('app:relaunch', () => { app.relaunch(); app.quit(); });
  ipcMain.handle('steam', (_e, msg) => handle(steam, msg));
}

function registerAppProtocol() {
  protocol.handle('app', async (request) => {
    let rel = decodeURIComponent(new URL(request.url).pathname);
    if (rel === '/' || rel === '') rel = '/index.html';
    const file = path.normalize(path.join(APP_DIR, rel));
    if (!file.startsWith(APP_DIR)) return new Response('Forbidden', { status: 403 });
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    // Nebenher lesen: Dieser Prozess reicht auch die Eingaben weiter, beim Nachladen von Stimmen darf er nicht stehen.
    let data;
    try { data = await fs.promises.readFile(file); } catch { return new Response('Not found', { status: 404 }); }
    return new Response(data, { status: 200, headers: { 'content-type': type, 'content-length': String(data.length) } });
  });
}

function allowMediaOnly() {
  const ses = session.defaultSession;
  ses.setSpellCheckerLanguages([]); // sonst will Chromium Wörterbücher von einem Google-Server laden
  ses.setSpellCheckerEnabled(false);
  const ok = (perm) => perm === 'media' || perm === 'fullscreen' || perm === 'pointerLock' || perm === 'audioCapture' || perm === 'videoCapture'
    || perm === 'clipboard-sanitized-write'; // „Technik-Bericht kopieren“
  ses.setPermissionRequestHandler(async (_wc, perm, cb, details) => {
    // macOS fragt zusätzlich selbst; ohne diese Abfrage liefert die Kamera nur Schwarz.
    if (perm === 'media' && process.platform === 'darwin') {
      const types = (details && details.mediaTypes) || ['video', 'audio'];
      const granted = await Promise.all(types.map((x) => systemPreferences.askForMediaAccess(x === 'video' ? 'camera' : 'microphone')));
      cb(granted.every(Boolean));
      return;
    }
    cb(ok(perm));
  });
  ses.setPermissionCheckHandler((_wc, perm) => ok(perm));
}

function createWindow() {
  win = new BrowserWindow({
    ...windowSize(), useContentSize: true, minWidth: 960, minHeight: 540,
    backgroundColor: '#000000', title: 'SPRICH MIR NACH', autoHideMenuBar: true,
    fullscreen: shown.fullscreen, icon: path.join(__dirname, 'icon.png'),
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, preload: path.join(__dirname, 'preload.cjs'), additionalArguments: steam ? ['--steam-active'] : [] },
  });
  Menu.setApplicationMenu(null);
  // Fremde Links im Systembrowser, nie im Spielfenster.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://') && !(DEV_URL && url.startsWith(DEV_URL))) e.preventDefault(); });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { setDisplay({ fullscreen: !win.isFullScreen() }); e.preventDefault(); }
    if (input.key === 'F12' && DEV_URL) win.webContents.toggleDevTools();
  });
  // Stürzt die Spielseite ab, bliebe das Fenster leer: neu laden, das Spiel bietet dann „Weiterspielen“ an (src/core/crash.ts).
  let lastReload = 0;
  win.webContents.on('render-process-gone', (_e, details) => {
    if (details.reason === 'clean-exit' || Date.now() - lastReload < 10000) return;
    lastReload = Date.now();
    win.webContents.reload();
  });
  const debug = process.argv.includes('--debug');
  const query = debug ? '?debug=1' : '';
  void win.loadURL(DEV_URL ? DEV_URL + query : 'app://game/index.html' + query);
}

app.whenReady().then(() => {
  registerAppProtocol();
  registerIpc();
  allowMediaOnly();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());

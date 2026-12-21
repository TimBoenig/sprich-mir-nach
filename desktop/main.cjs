'use strict';
// Desktop-Hülle für SPRICH MIR NACH. Lädt das gebaute Spiel (desktop/app) über ein eigenes app://-Schema,
// damit Kamera, Mikrofon (sicherer Kontext), WebAssembly (MediaPipe) und localStorage wie im Browser funktionieren.
const { app, BrowserWindow, protocol, session, Menu, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');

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

if (!app.requestSingleInstanceLock()) app.quit();

let win = null;

function registerAppProtocol() {
  protocol.handle('app', (request) => {
    let rel = decodeURIComponent(new URL(request.url).pathname);
    if (rel === '/' || rel === '') rel = '/index.html';
    const file = path.normalize(path.join(APP_DIR, rel));
    if (!file.startsWith(APP_DIR)) return new Response('Forbidden', { status: 403 });
    let stat;
    try { stat = fs.statSync(file); } catch { return new Response('Not found', { status: 404 }); }
    if (!stat.isFile()) return new Response('Not found', { status: 404 });
    const type = MIME[path.extname(file).toLowerCase()] || 'application/octet-stream';
    const data = fs.readFileSync(file);
    return new Response(data, { status: 200, headers: { 'content-type': type, 'content-length': String(data.length) } });
  });
}

function allowMediaOnly() {
  const ses = session.defaultSession;
  const ok = (perm) => perm === 'media' || perm === 'fullscreen' || perm === 'pointerLock' || perm === 'audioCapture' || perm === 'videoCapture';
  ses.setPermissionRequestHandler((_wc, perm, cb) => cb(ok(perm)));
  ses.setPermissionCheckHandler((_wc, perm) => ok(perm));
}

function createWindow() {
  win = new BrowserWindow({
    width: 1600, height: 900, minWidth: 960, minHeight: 540,
    backgroundColor: '#000000', title: 'SPRICH MIR NACH', autoHideMenuBar: true,
    fullscreen: process.argv.includes('--fullscreen'),
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, preload: path.join(__dirname, 'preload.cjs') },
  });
  Menu.setApplicationMenu(null);
  // Fremde Links im Systembrowser, nie im Spielfenster.
  win.webContents.setWindowOpenHandler(({ url }) => { if (/^https:/.test(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => { if (!url.startsWith('app://') && !(DEV_URL && url.startsWith(DEV_URL))) e.preventDefault(); });
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown') return;
    if (input.key === 'F11') { win.setFullScreen(!win.isFullScreen()); e.preventDefault(); }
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
  allowMediaOnly();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.on('window-all-closed', () => app.quit());

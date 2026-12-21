'use strict';
// Einzige Verbindung zwischen Spiel und Rahmen: Fenster-Einstellungen, Beenden und (falls aktiv) Steam. Kein Node im Spiel.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  platform: process.platform,
  isDesktop: true,
  display: { get: () => ipcRenderer.sendSync('display:get'), set: (p) => ipcRenderer.sendSync('display:set', p) },
  relaunch: () => ipcRenderer.send('app:relaunch'),
  quit: () => ipcRenderer.send('app:quit'),
});

if (process.argv.includes('--steam-active')) {
  const send = (msg) => ipcRenderer.invoke('steam', msg);
  contextBridge.exposeInMainWorld('steamBridge', {
    activateAchievement: (name) => send({ op: 'activate', name }),
    setStat: (name, value) => send({ op: 'stat', name, value }),
    storeStats: () => send({ op: 'store' }),
  });
}

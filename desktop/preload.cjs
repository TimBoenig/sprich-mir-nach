'use strict';
// Absichtlich leer: das Spiel braucht keinen Zugriff auf Node. Markiert nur, dass es als Desktop-App läuft.
const { contextBridge } = require('electron');
contextBridge.exposeInMainWorld('desktop', { platform: process.platform, isDesktop: true });

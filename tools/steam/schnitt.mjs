/**
 * Schnittliste des Trailers (80 s). Zeiten in Sekunden. `ab`: Sekunde in der Szene (szenen.mjs), `aus`: schon gedrehte Bilder einer anderen Stelle noch einmal zeigen, `gamma`: im Schnitt aufhellen, `tief`/`hoch`: Lage der Einblendung, damit sie kein Gesicht verdeckt.
 * Musik: musik.py, auf diese Zeiten komponiert. BEAT ist der Einsatz, von dort an liegt jeder Schnitt auf einem Schlag (120 bpm, 0,5 s). Wer hier Zeiten ändert, ändert sie dort mit.
 */
const BEAT = 31, INV = 54.6;
export const LAENGE = 80;
export const TITEL = { von: 70.2, dauer: 8.1 };

export const BILD = [
  { von: 0, szene: 'nachsprechen', dauer: 2.6, gamma: 1.2 },
  { von: 2.6, szene: 'ankunft', dauer: 3.2 },
  { von: 5.8, szene: 'kabine', dauer: 4.2, karte: { en: 'IT HEARS YOUR REAL VOICE', de: 'ES HÖRT DEINE ECHTE STIMME' } },
  { von: 10, szene: 'auge', dauer: 3.1, karte: { en: 'IT WATCHES YOUR REAL FACE', de: 'ES SIEHT DEIN ECHTES GESICHT' } },
  { von: 13.1, szene: 'spiegel', dauer: 3.5 },
  { von: 16.6, szene: 'aehnlich', dauer: 9.2 },
  { von: 25.8, szene: 'blind', dauer: 5, karte: { en: 'CLOSE YOUR REAL EYES', de: 'SCHLIESS DEINE ECHTEN AUGEN' }, hoch: true },
  { von: BEAT, szene: 'nacht', dauer: 2 },
  { von: BEAT + 2, szene: 'saal', dauer: 1 },
  { von: BEAT + 3, szene: 'kessel', dauer: 1 },
  { von: BEAT + 4, szene: 'lauscher', dauer: 2, karte: { en: 'STAY SILENT', de: 'SEI STILL' }, tief: true },
  { von: BEAT + 6, szene: 'muender', dauer: 1 },
  { von: BEAT + 7, szene: 'vater', dauer: 1 },
  { von: BEAT + 8, szene: 'blick', dauer: 2, karte: { en: 'LOOK AWAY', de: 'SIEH WEG' }, tief: true },
  { von: BEAT + 10, szene: 'schnitt', dauer: 1 },
  { von: BEAT + 11, szene: 'schlaf', dauer: 1 },
  { von: BEAT + 12, szene: 'schleuse', dauer: 2, karte: { en: 'KEEP SMILING', de: 'LÄCHLE WEITER' }, tief: true },
  { von: BEAT + 14, szene: 'decke', ab: 0.4, dauer: 2, gamma: 1.2 },
  { von: BEAT + 16, szene: 'naeher', ab: 0.5, dauer: 2 },
  { von: BEAT + 18, szene: 'meute', dauer: 1 },
  { von: BEAT + 19, szene: 'regale', dauer: 1 },
  { von: BEAT + 20, szene: 'verfolger', dauer: 3, gamma: 1.35 },
  { von: INV, szene: 'inventur', dauer: 12.2, gamma: 1.35 },
  { von: INV + 12.2, szene: 'hier', dauer: 2.75, gamma: 1.15 },
  { von: 78.7, aus: 'hier', ab: 2, dauer: 0.7, gamma: 1.2 },
];
/** Sprechzeilen aus dem Spiel. Der Untertitel kommt aus docs/story-lines*.json. */
export const STIMMEN = [
  { von: 0.35, id: 'A1_STI_S5' }, { von: 2.75, id: 'A0_EIN_03' }, { von: 5.85, id: 'A0_EIN_05' }, { von: 10.1, id: 'A0_EIN_06' }, { von: 13.2, id: 'A1_ABG_03' },
  { von: 16.7, id: 'A1_ABG_07' }, { von: 21.05, id: 'A1_ABG_08' }, { von: 23.2, id: 'A1_ABG_10' }, { von: 26.4, id: 'A2_BLI_03' },
  { von: BEAT + 20.3, id: 'A3_HIN_01', laut: 4 }, { von: BEAT + 21.8, id: 'A3_HIN_02', laut: 5 },
  { von: INV + 0.2, id: 'HOR_INV_01' }, { von: INV + 3.8, id: 'HOR_INV_05' }, { von: INV + 6, id: 'HOR_INV_06' }, { von: INV + 8.2, id: 'HOR_INV_08' }, { von: INV + 10.8, id: 'HOR_INV_09' }, { von: INV + 12.2, id: 'HOR_INV_10', laut: 1.8 },
  { von: 78.85, id: 'A3_HIN_05', laut: 2 },
];
/** Töne aus public/sound: ab = Stelle in der Datei, bis = Trailersekunde des Endes, laut = Faktor. `trailer` ist die Musik aus musik.py. */
export const TOENE = [
  { von: 0, ton: 'trailer', bis: LAENGE, laut: 1 },
  { von: 0.5, ton: 'switch', bis: 1.2, laut: 0.7 }, { von: 2.5, ton: 'static_hit', bis: 3, laut: 0.6, aus: 0.3 },
  { von: 2.6, ton: 'mus_morgen', bis: 22.1, laut: 0.5, ein: 0.05, aus: 0.15 }, { von: 2.6, ton: 'bed_morning', bis: 5.8, laut: 0.5, aus: 0.6 }, { von: 12, ton: 'camera_flash', laut: 0.7 },
  { von: 22, ton: 'tape_stop', laut: 0.9 }, { von: 22.1, ton: 'power_down', laut: 0.8 }, { von: 26, ton: 'breath', bis: 30.8, laut: 0.5, aus: 0.2 },
  { von: BEAT + 3, ton: 'boiler_roar', bis: BEAT + 4.1, laut: 0.5, aus: 0.3 }, { von: BEAT + 20, ton: 'scream', bis: BEAT + 23, laut: 0.35, ein: 1.2, aus: 0.05 }, { von: BEAT + 22.95, ton: 'static_hit', bis: BEAT + 23.4, laut: 0.8, aus: 0.3 },
  { von: BEAT + 23.05, ton: 'gong', bis: INV + 3.6, laut: 0.4, aus: 1 }, { von: INV, ton: 'bed_cellar', bis: INV + 12.2, laut: 0.25, ein: 0.5, aus: 0.1 },
  ...[0, 2.2, 4.4, 7].map((d) => ({ von: INV + 3.75 + d, ton: 'power_up', bis: INV + 5.2 + d, laut: 0.4, aus: 0.4 })),
  { von: INV + 12.75, ton: 'screech', bis: 69.55, laut: 0.45, aus: 0.05 }, { von: 69.5, ton: 'static_hit', bis: 70, laut: 0.8, aus: 0.3 }, { von: 70.15, ton: 'sub_boom', laut: 0.8 },
];
/** Verstärkung der fertigen Mischung. */
export const PEGEL = 1.7;
export const SCHLUSS = {
  en: ['Psychological horror played with your voice and your face', 'Microphone required. Webcam recommended. Nothing leaves your PC.'],
  de: ['Psychologischer Horror, gespielt mit deiner Stimme und deinem Gesicht', 'Mikrofon nötig. Webcam empfohlen. Nichts verlässt deinen PC.'],
};

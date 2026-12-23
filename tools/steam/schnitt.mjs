/**
 * Schnittliste des Trailers. Zeiten in Sekunden. `ab`: Sekunde in der Szene (szenen.mjs).
 * Die zweite Hälfte liegt auf den Schlägen von mus_ende_d (Schläge bei 6, 10, 13,5, 16,5, 19, 21, 22,5, 24): BEAT ist die Trailersekunde des ersten.
 */
const BEAT = 32;
export const LAENGE = 70;
export const TITEL_AB = 63.4;

export const BILD = [
  { von: 0, szene: 'ankunft', dauer: 3.6 },
  { von: 3.6, szene: 'kabine', dauer: 4.4, karte: { en: 'IT RECORDS YOUR VOICE', de: 'ES NIMMT DEINE STIMME AUF' } },
  { von: 8, szene: 'auge', dauer: 3.2, karte: { en: 'IT WATCHES YOUR FACE', de: 'ES SIEHT DEIN GESICHT' } },
  { von: 11.2, szene: 'spiegel', dauer: 6.8 },
  { von: 18, szene: 'aehnlich', dauer: 9.2 },
  { von: 27.2, szene: 'blind', dauer: 4, karte: { en: 'CLOSE YOUR REAL EYES', de: 'SCHLIESS DEINE ECHTEN AUGEN' } },
  { von: BEAT, szene: 'aufnahme', dauer: 4, karte: { en: 'STAY SILENT', de: 'SEI STILL' } },
  { von: BEAT + 4, szene: 'saal', dauer: 3.5 },
  { von: BEAT + 7.5, szene: 'schnitt', dauer: 3, karte: { en: 'IT IS LEARNING TO BE YOU', de: 'ES LERNT, DU ZU SEIN' }, tief: true },
  { von: BEAT + 10.5, szene: 'blick', dauer: 2.5, karte: { en: 'LOOK AWAY', de: 'SIEH WEG' } },
  { von: BEAT + 13, szene: 'kessel', dauer: 2 },
  { von: BEAT + 15, szene: 'vater', dauer: 1.5 },
  { von: BEAT + 16.5, szene: 'tuer', dauer: 1.5 },
  { von: BEAT + 18, szene: 'schleuse', dauer: 4, karte: { en: 'KEEP SMILING', de: 'IMMER WEITERLÄCHELN' } },
  { von: BEAT + 22, szene: 'gegenueber', dauer: 2.8 },
  { von: BEAT + 24.8, szene: 'lager', dauer: 5.8 },
];
/** Sprechzeilen aus dem Spiel. Der Untertitel kommt aus docs/story-lines*.json, `text` ersetzt ihn nur, wo er zu lang ist. */
export const STIMMEN = [
  { von: 0.2, id: 'A0_EIN_03' }, { von: 3.8, id: 'A0_EIN_05' }, { von: 8.1, id: 'A0_EIN_06' }, { von: 11.4, id: 'A1_ABG_04', wer: 'JUNA' },
  { von: 18.1, id: 'A1_ABG_07', wer: 'JUNA' }, { von: 22.7, id: 'A1_ABG_08', wer: 'JUNA', hoechstens: 1.2 }, { von: 24, id: 'A1_ABG_10', wer: 'JUNA' }, { von: 27.4, id: 'A2_BLI_03', wer: 'JUNA' },
  { von: BEAT + 19, id: 'A3_LAE_05' }, { von: BEAT + 25, id: 'A0_EIN_08' }, { von: BEAT + 29.2, id: 'A0_EIN_09' },
];
/** Töne aus public/sound: ab = Stelle in der Datei, bis = Trailersekunde des Endes, laut = Faktor. */
export const TOENE = [
  { von: 0, ton: 'mus_morgen', bis: 23.4, laut: 0.5, ein: 0.2, aus: 0.15 }, { von: 0, ton: 'bed_morning', bis: 4, laut: 0.5, aus: 1 }, { von: 10, ton: 'camera_flash', laut: 0.7 },
  { von: 23.3, ton: 'tape_stop', laut: 0.9 }, { von: 23.5, ton: 'power_down', laut: 0.8 }, { von: 23.6, ton: 'lay_dread', bis: BEAT, laut: 0.6, ein: 1, aus: 0.4 }, { von: 27.6, ton: 'breath', bis: BEAT - 0.2, laut: 0.8, aus: 0.2 },
  { von: BEAT - 2, ton: 'mus_ende_d', ab: 4, bis: BEAT + 24.6, laut: 1, ein: 0.4, aus: 0.4 }, { von: BEAT + 13, ton: 'boiler_roar', bis: BEAT + 15.2, laut: 0.5, aus: 0.4 }, { von: BEAT + 23.9, ton: 'static_hit', laut: 0.7 },
  { von: BEAT + 24.7, ton: 'bed_cellar', bis: TITEL_AB, laut: 0.7, ein: 0.3, aus: 0.1 }, { von: BEAT + 28.6, ton: 'power_up', laut: 0.8 },
  { von: TITEL_AB - 0.8, ton: 'sub_boom', laut: 0.9 }, { von: TITEL_AB, ton: 'mus_abspann', ab: 64, bis: LAENGE, laut: 0.9, aus: 1.2 },
];
export const SCHLUSS = {
  en: ['Psychological horror played with your voice and your face', 'Microphone required. Webcam recommended. Nothing leaves your PC.'],
  de: ['Psychologischer Horror, gespielt mit deiner Stimme und deinem Gesicht', 'Mikrofon nötig. Webcam empfohlen. Nichts verlässt deinen PC.'],
};

/**
 * Kurze Hochkant-Clips für TikTok, Shorts und Reels: node tools/steam/trailer.mjs --clip <name> --lang de --size 1080x1920
 * Gleiche Felder wie schnitt.mjs, dazu `KARTEN`: große Einblendungen mit eigener Zeit. Der Haken steht ab dem ersten Bild da.
 * Wo im Spiel die Stimme des Spielers zurückkommt, spricht hier die Kopie aus dem Spiel: Beim Drehen gibt es keinen Spieler.
 * `ohne: true`: Stimme ohne Untertitel. `lage: 'unten'`: Schrift unter dem Gesicht.
 * Musik nur aus public/sound (mus_*, selbst gerechnet), nie etwas aus der Musikauswahl der Plattformen einrechnen.
 */
const ENDE = { de: ['Horror für PC, gespielt mit deinem echten Mikrofon'], en: ['Horror for PC, played with your real microphone'] };
const k = (von, bis, de, en, lage) => ({ von, bis, text: { de, en }, lage });
const clip = (c) => ({ KARTEN: [], STIMMEN: [], TOENE: [], SCHLUSS: ENDE, PEGEL: 1.6, ...c, TITEL: { von: c.LAENGE - 1.8, dauer: 1.8 } });

export const CLIPS = {
  // Das Versprechen des Spiels in einem Satz: morgens aufgenommen, nachts zurück
  stimme: clip({
    LAENGE: 16.2,
    BILD: [
      { von: 0, szene: 'hier', ab: 1.2, dauer: 1.8, gamma: 1.15 },
      { von: 1.8, szene: 'kabine', dauer: 5.4 },
      { von: 7.2, szene: 'nacht', dauer: 2 },
      { von: 9.2, szene: 'antwort', ab: 0.04, dauer: 5.2, gamma: 1.2 },
    ],
    KARTEN: [
      k(0, 1.8, 'DIESES SPIEL BENUTZT DEINE STIMME GEGEN DICH', 'THIS GAME USES YOUR VOICE AGAINST YOU', 'unten'),
      k(1.9, 4.5, 'MORGENS SPRICHST DU NACH', 'IN THE MORNING YOU REPEAT'), k(4.7, 7.2, 'SAG ES LAUT', 'SAY IT OUT LOUD'),
      k(7.3, 9.2, 'NACHTS KOMMT ES ZURÜCK', 'AT NIGHT IT COMES BACK'),
    ],
    STIMMEN: [{ von: 0.15, id: 'A3_HIN_02', laut: 3, ohne: true }, { von: 2, id: 'A1_STI_S7' }, { von: 10.4, id: 'A4_ARC_05', laut: 2 }, { von: 13.1, id: 'A3_HIN_05', laut: 3 }],
    TOENE: [
      { von: 0, ton: 'static_hit', bis: 0.6, laut: 0.7, aus: 0.3 }, { von: 1.8, ton: 'mus_morgen', bis: 7.1, laut: 0.55, aus: 0.05 }, { von: 7, ton: 'tape_stop', laut: 0.9 },
      { von: 7.2, ton: 'bed_night', bis: 14.4, laut: 0.6, ein: 0.3, aus: 0.1 }, { von: 9.2, ton: 'switch', laut: 0.7 }, { von: 11.2, ton: 'riser', bis: 14.35, laut: 0.5, ein: 1, aus: 0.05 }, { von: 14.4, ton: 'sub_boom', laut: 0.9 },
    ],
  }),
  // Spricht mit dem, der gerade allein auf sein Telefon schaut
  hinterdir: clip({
    LAENGE: 17.4,
    BILD: [{ von: 0, szene: 'hinterdir', dauer: 15.6, gamma: 1.3 }],
    KARTEN: [k(0, 2.3, 'DREH DICH NICHT UM', 'DO NOT TURN AROUND'), k(14.1, 15.6, 'ES SIEHT DICH DURCH DEINE WEBCAM', 'IT SEES YOU THROUGH YOUR WEBCAM', 'unten')],
    STIMMEN: [{ von: 0.5, id: 'A4_PLA_06', laut: 2.2 }, { von: 6.1, id: 'A4_PLA_07', laut: 2.2 }, { von: 10.6, id: 'A4_PLA_08', laut: 2.4 }],
    TOENE: [
      { von: 0, ton: 'bed_night', bis: 15.6, laut: 0.55, aus: 0.05 }, { von: 0.05, ton: 'hit', laut: 0.8 }, { von: 5.2, ton: 'creak', laut: 0.6 }, { von: 9.2, ton: 'breath', bis: 12, laut: 0.7, aus: 0.4 }, { von: 15.6, ton: 'sub_boom', laut: 0.9 },
    ],
  }),
  // Mitmachen: Augen wirklich zu. Wer der falschen Stimme glaubt, sieht ihn.
  augenzu: clip({
    LAENGE: 17.6,
    BILD: [{ von: 0, szene: 'augenzu', dauer: 15.8, gamma: 1.25 }],
    KARTEN: [k(0, 2.6, 'MACH DIE AUGEN ZU. DEINE ECHTEN.', 'CLOSE YOUR EYES. YOUR REAL ONES.'), k(2.8, 6, 'ERST AUFMACHEN, WENN SIE SUMMT', 'OPEN THEM ONLY WHEN SHE HUMS'), k(13.7, 15.8, 'SIE HAT NICHT GESUMMT', 'SHE DID NOT HUM', 'unten')],
    STIMMEN: [{ von: 0.2, id: 'A2_BLI_03' }, { von: 9.8, id: 'A4_LIED_08', laut: 1.2 }],
    TOENE: [
      { von: 0, ton: 'bed_corridor', bis: 13.2, laut: 0.7, aus: 0.05 }, { von: 5.2, ton: 'steps_barefoot', bis: 9.2, laut: 0.9, aus: 0.4 }, { von: 7.6, ton: 'breath', bis: 12.8, laut: 0.8, ein: 0.4, aus: 0.05 },
      { von: 13.2, ton: 'static_hit', bis: 13.8, laut: 1, aus: 0.3 }, { von: 13.2, ton: 'screech', bis: 15.75, laut: 0.45, aus: 0.05 }, { von: 15.8, ton: 'sub_boom', laut: 0.9 },
    ],
  }),
  // Wer beim Zuschauen blinzelt, hat verloren
  blinzeln: clip({
    LAENGE: 15.4,
    BILD: [{ von: 0, szene: 'blinzeln', dauer: 13.6, gamma: 1.1 }],
    KARTEN: [k(0, 2.6, 'NICHT BLINZELN', 'DO NOT BLINK'), k(2.9, 5.6, 'DAS SPIEL SIEHT ES DURCH DEINE WEBCAM', 'THE GAME SEES IT THROUGH YOUR WEBCAM'), k(10.4, 13.2, 'UND? HAST DU?', 'SO? DID YOU?')],
    TOENE: [
      { von: 0, ton: 'mus_dread', bis: 13.6, laut: 0.7, aus: 0.05 }, ...[2.75, 5.0, 7.2, 9.2, 10.9, 12.3].map((von) => ({ von, ton: 'hit', laut: 0.55 })), { von: 12.9, ton: 'static_hit', bis: 13.5, laut: 1, aus: 0.2 }, { von: 13.6, ton: 'sub_boom', laut: 0.9 },
    ],
  }),
  // Lächeltest: So lange lächeln wie der Balken läuft
  laecheln: clip({
    LAENGE: 16.4,
    BILD: [{ von: 0, szene: 'laecheln', dauer: 14.6 }],
    KARTEN: [k(0, 2.6, 'LÄCHLE, BIS DAS VIDEO ENDET', 'SMILE UNTIL THIS VIDEO ENDS'), k(10.9, 14.6, 'HÖRST DU AUF, FÄNGT ES VON VORN AN', 'STOP AND IT STARTS OVER', 'unten')],
    BALKEN: { von: 0, bis: 14.6 },
    STIMMEN: [{ von: 0.3, id: 'A3_LAE_03', laut: 1.2 }, { von: 6.2, id: 'A3_LAE_05', laut: 1.2 }, { von: 9.0, id: 'A3_LAE_06', laut: 1.2 }],
    TOENE: [
      { von: 0, ton: 'mus_hausfunk', bis: 7.9, laut: 0.45, aus: 0.05 }, { von: 7.8, ton: 'power_down', laut: 0.8 }, { von: 8.6, ton: 'bed_cellar', bis: 14.6, laut: 0.6, aus: 0.05 }, { von: 8.8, ton: 'power_up', bis: 10, laut: 0.7, aus: 0.4 },
      { von: 10.8, ton: 'riser', bis: 14.55, laut: 0.5, ein: 1, aus: 0.05 }, { von: 14.6, ton: 'sub_boom', laut: 0.9 },
    ],
  }),
  // Heller Morgen, lauter Fremde. Dann fällt die Nummer, und alle drehen sich im selben Augenblick um.
  aufruf: clip({
    LAENGE: 13.8,
    BILD: [{ von: 0, szene: 'aufruf', dauer: 9.8 }, { von: 9.8, szene: 'hier', ab: 0.6, dauer: 2.2, gamma: 1.15 }],
    KARTEN: [k(0, 2.4, 'NIEMAND HIER KENNT DICH', 'NOBODY HERE KNOWS YOU'), k(2.6, 4.9, 'DANN FÄLLT DEINE NUMMER', 'THEN THEY CALL YOUR NUMBER'), k(7.2, 9.8, 'SIE HABEN DEINE STIMME GEHÖRT', 'THEY HAVE HEARD YOUR VOICE', 'unten')],
    STIMMEN: [{ von: 0.9, id: 'A1_WAR_14' }, { von: 9.95, id: 'A3_HIN_02', laut: 3, ohne: true }],
    TOENE: [
      { von: 0, ton: 'mus_morgen', bis: 5.15, laut: 0.45, aus: 0.05 }, { von: 5.1, ton: 'tape_stop', laut: 0.9 }, { von: 5.6, ton: 'riser', bis: 9.8, laut: 0.45, ein: 1.5, aus: 0.05 },
      { von: 9.8, ton: 'static_hit', bis: 10.4, laut: 0.9, aus: 0.3 }, { von: 9.9, ton: 'screech', bis: 11.95, laut: 0.4, aus: 0.05 }, { von: 12, ton: 'sub_boom', laut: 0.9 },
    ],
  }),
  // Kleine Geschichte ohne Erklärung: Jemand zählt, und du bist die nächste Nummer
  inventur: clip({
    LAENGE: 18.6,
    BILD: [{ von: 0, szene: 'abzaehlen', ab: 0.2, dauer: 13.8, gamma: 1.35 }, { von: 13.8, szene: 'hier', dauer: 3, gamma: 1.15 }],
    KARTEN: [k(0, 2.6, 'DU BIST NUMMER 417', 'YOU ARE NUMBER 417'), k(9.5, 11.6, 'ANTWORTE NICHT', 'DO NOT ANSWER')],
    STIMMEN: [{ von: 0.2, id: 'HOR_INV_01' }, { von: 3.6, id: 'HOR_INV_05' }, { von: 5.8, id: 'HOR_INV_06' }, { von: 8, id: 'HOR_INV_08' }, { von: 11.2, id: 'HOR_INV_09' }, { von: 13.8, id: 'HOR_INV_10', laut: 2.2 }],
    TOENE: [
      { von: 0, ton: 'bed_cellar', bis: 13.8, laut: 0.7, aus: 0.05 }, ...[3.55, 5.75, 7.95, 10.55].map((von) => ({ von, ton: 'power_up', bis: von + 1.4, laut: 0.5, aus: 0.4 })), { von: 14.35, ton: 'screech', bis: 16.75, laut: 0.45, aus: 0.05 }, { von: 16.8, ton: 'sub_boom', laut: 0.9 },
    ],
  }),
};

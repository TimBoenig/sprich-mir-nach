# Kamerafahrten (src/kino)

Szenen mit freier Kamera in der echten Spielwelt, für die Einleitung und die Enden. Gegenstück zu `src/film` (fertige Videos).

```ts
const how = await s.ctx.services.get('kino').play([
  { seconds: 6, path: [[4, 1.6, 20], [4, 1.5, 9]], look: [4, 1.6, 0], fov: [50, 38], shake: 0.4, fadeIn: { seconds: 1 } },
  { seconds: 3, path: [1, 1, 2], look: [[1.6, 1.2, 2], [2, 1.2, 2]], onStart: () => s.cue('torch:on'), onEnd: () => s.cue('torch:off') },
], { hold: 'black' }); // 'end' | 'skip' | 'stop'
```

- Felder je Einstellung: `Shot` in `src/kino/index.ts`. Weltkoordinaten: X Osten, Z Süden, Y oben. `track` legt durch mehr als zwei Punkte eine Kurve mit gleichmäßigem Tempo. Ohne Blende ist der Übergang ein harter Schnitt.
- `clock` ist Spielzeit, steht in der Pause. `follow` koppelt sie an eine Musikuhr (springt nur vor, nie zurück).
- `onEnd` läuft für jede Einstellung genau einmal, auch beim Überspringen und wenn sie nie zu sehen war. Dort die Welt in Ordnung bringen. Fehler in den Rückrufen landen in der Konsole, die Folge läuft weiter.
- `drive(…, { hold: null })` (`extras/enden.ts`) gibt sofort an den Spieler zurück, für Fahrten mitten im Spiel (`extras/vater.ts`).
- Soll der Schnitt am Ton hängen, für jeden Moment eine lange Einstellung mit `hold: 'last'` spielen und beim nächsten Moment die nächste (`Vater.nahaufnahme`).
- `hold` lässt Schwarz, Weiß oder das letzte Bild stehen, bis `release()`, die nächste Folge oder der nächste Abschnitt kommt.
- Raum, Licht, Sichtbarkeit und Raumton folgen der Kamera (`World.setEye`), sofort nach dem Schnitt. Außerhalb aller Räume gilt der Vorplatz, `room` legt es fest. Durch geschlossene Türen sieht man nichts: vorher `door.open:<id>`.
- `scene`: eigene `THREE.Scene` mit eigenem Licht, läuft durch dasselbe Bandbild (ohne Dunst).
- Stimmen liegen während der Fahrt über dem Bild und kommen aus keinem Lautsprecher (`voiceSource.ts`).
- Überspringen: Leertaste, Enter, A am Gamepad. Anzeige und Wegweiser sind aus (`body.film-on`).
- Tests: `tests/kino.test.ts`. Bilder: `npm run fahrt -- act1.start --at 1,5,20` (Sekunden der Folge, `--nr 2` für die zweite Folge im Abschnitt, `--lang en`).

## Einleitung (`src/story/extras/einleitung.ts`)

Neues Spiel: Film `vorspann` (10 s), dann `introShots` (sechs Einstellungen, 31,5 s), Formular und Name, dann `arrival` (Flug von der Straße in die Augen des Spielers). Drei Fragen, drei Karten: wo du bist, wer du bist, worum es geht. Der Werbesprecher vom Band (Sprecher FILM, Zeilen A0_EIN_01 bis 04, 08 und 09; 05 bis 07 sind seit dem 23.12. ungenutzt, damit man schneller spielt) sagt dasselbe freundlicher. Am Ende kippt es: leerer Rahmen 0417, dann die 416 im Lager.
Die Musik `mus_einleitung` ist auf die Schnitte komponiert. Längen nur zusammen mit ihr ändern. Der erste Regen wartet, bis man selbst laufen kann.

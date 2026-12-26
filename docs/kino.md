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

Neues Spiel: `introShots` (acht Einstellungen, 43 s), Formular und Name, dann `arrival` (Flug von der Straße in die Augen des Spielers).

**Stil:** ein Werbeband des Studios, kein Kinotrailer. Alles ist Spielwelt, hell und freundlich wie der erste Akt, ohne Balken (`bars: false`). Bis zum 25.12.2026 stand davor ein gefilmtes Video (Nebelwald, Auto), am Ende das dunkle Lager. Der erste fremde Spieler fand, das passe nicht zum Spiel. Das Lager nahm außerdem Akt 2 vorweg.

| Ab | Bild | Zeile | Was man versteht |
|---|---|---|---|
| 0 | Beifahrersitz: Einladung, Rekorder (`beifahrersitz.ts`, eigene Szene) | 01 | Ich bin eingeladen, von M. S. |
| 8 | Straße, Studio | 02 | wo ich bin |
| 15,2 | Empfang | 03 | Gast 0417 |
| 19 | derselbe Mensch zweimal, der zweite macht alles nach und lächelt weiter | 04 | Hier entsteht eine Kopie von mir |
| 25 | Lautsprecher, Gang | 07 | Juna führt mich, ich spreche nach, mittags bin ich daheim |
| 31 | Porträtwand | 08 | |
| 35,5 | leerer Rahmen 0417, das Band leiert, Licht aus | 09 | Hier stimmt etwas nicht |
| 39,5 | Titel | | |

Zeilen 05 und 06 sind ungenutzt. Die Schrift steht auf `place: 'tafel'`, einer Bauchbinde wie die Schilder im Haus.
Die Musik `mus_einleitung` ist auf die Schnitte komponiert (`tools/sound/stuecke.py`), bis zum ersten Schnitt klingt sie aus dem Rekorder. Längen nur zusammen mit ihr ändern. Der erste Regen wartet, bis man selbst laufen kann.

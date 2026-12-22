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
- `hold` lässt Schwarz, Weiß oder das letzte Bild stehen, bis `release()`, die nächste Folge oder der nächste Abschnitt kommt.
- Raum, Licht, Sichtbarkeit und Raumton folgen der Kamera (`World.setEye`), sofort nach dem Schnitt. Außerhalb aller Räume gilt der Vorplatz, `room` legt es fest. Durch geschlossene Türen sieht man nichts: vorher `door.open:<id>`.
- `scene`: eigene `THREE.Scene` mit eigenem Licht, läuft durch dasselbe Bandbild (ohne Dunst).
- Stimmen liegen während der Fahrt über dem Bild und kommen aus keinem Lautsprecher (`voiceSource.ts`).
- Überspringen: Leertaste, Enter, A am Gamepad. Anzeige und Wegweiser sind aus (`body.film-on`).
- Tests: `tests/kino.test.ts`.

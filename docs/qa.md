# Prüfen

| Was | Womit |
|---|---|
| Typen, Logik, Skript-Abgleich, fehlendes Englisch, Laufwege | `npm run check` (355 Tests, Stand 22.12.2026) |
| Ganzes Spiel ohne Hänger durchspielbar | `npm run playtest` |
| Aussehen einer Szene | `npm run shot -- <abschnitt> [--line ID] [--look objekt] [--after 2] [--lang en] [--out bild.jpg]` |

Beides läuft in GitHub bei jedem Pull Request (`.github/workflows/pruefung.yml`). Protokolle eines gescheiterten Durchlaufs hängen dort als Datei „playtest“ an.

## Automatischer Testspieler (`tools/playtest`)

- Spielt das gebaute Spiel mit Tastatur-Ersatz, echter Kollision, echten Türen und Zielen, rund 50-mal so schnell und ohne Bild. Vier Teilstücke laufen gleichzeitig, die Anfänge stehen in `play.mjs` (`STARTS`).
- `bot.js` folgt den Zielen (`story:goal`). Aufgaben, die mehr brauchen, stehen in `hands.js`. Ein neues Ziel ohne `sense` und ohne `target` kann er nicht lösen, dann dreht er sich im Kreis und meldet einen Hänger.
- Weitere Schalter: `--mode lazy` (tut bei Sensor-Aufgaben nichts), `--mode blinky` (blinzelt ständig), `--mode slow` (rennt auf der Flucht nicht), `--cap 60` (Deckel für die Vollständigkeit, sonst endet er früh in Ende B), `--lang en`, `--no-build`.
- Die Spielzeit ist eine Untergrenze: Er kennt jeden Weg und zögert nie. Stand 22.12.2026: 62 Minuten bis Ende A.
- Einzelheiten zu jedem Lauf: `playtest-out/<abschnitt>.json`.

## Was hier niemand prüfen kann

Echte Kamera und echtes Mikro, Stimmen nach Gehör, Bildrate auf einer Grafikkarte, Windows, Mac, Steam Deck, Gamepad. Das muss ein Mensch am Rechner testen. Für die Kamera gibt es eine Testseite (`docs/camera.md`).

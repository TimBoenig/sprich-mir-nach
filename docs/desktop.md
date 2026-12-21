# Desktop-Version und Zweisprachigkeit

## Desktop (Electron, Windows)
- Hülle: `desktop/` (main.cjs, preload.cjs). Das gebaute Spiel liegt in `desktop/app` und wird über `app://game/` geladen (sicherer Kontext für Kamera/Mikro, WASM für MediaPipe, eigener localStorage).
- `npm run desktop` baut und startet (`desktop/` braucht einmal `npm install`). `npm run desktop:pack` erzeugt `desktop/release/Sprich mir nach-<version>-win.zip` (auch von Linux aus, ohne Wine; dafür ohne eingebettetes Exe-Icon, `signAndEditExecutable: false`).
- F11 Vollbild, `--fullscreen`, `--debug` als Startoptionen. Kamera/Mikro-Berechtigung wird nur für das Spiel erteilt.
- Noch nicht auf echtem Windows mit echter Kamera getestet. Für Steam fehlen: NSIS/Installer oder Steam-Depot, Icon (.ico), steamworks.js.

## Zweisprachigkeit (de/en)
- Quelle ist Deutsch. `tr('deutscher Text', {platzhalter})` aus `src/i18n/lang.ts` liefert bei Englisch die Fassung aus `src/i18n/en.ts` (Schlüssel = deutscher Text wörtlich), sonst den Text selbst. Fehlt Englisch, bleibt Deutsch stehen.
- Story-Zeilen: `docs/story-lines.en.json` (gleiche IDs wie `story-lines.json`), Zugriff über `line()` bzw. `storyText()`.
- UI-Menüs: `src/ui/i18n.ts` (t('schlüssel')), beide Sprachen.
- Die Sprache wird beim Start gelesen (`src/i18n/boot.ts`, erster Import in main.ts), weil Schilder und Ziele beim Aufbau entstehen. Ein Sprachwechsel in den Einstellungen lädt die Seite neu (Spielstand = letzter Checkpoint).
- `tests/i18n.test.ts` schlägt fehl, wenn eine Story-Zeile oder ein `tr('…')` im Code keine englische Fassung hat. Neue Texte: auf Deutsch schreiben, in `tr()` fassen, Englisch in en.ts bzw. story-lines.en.json nachtragen.
- Nur im Code (nicht übersetzt, Absicht): Fehlermeldungen/Konsole, Platzhalter-Stubs in core/stubs.ts, Raumnamen.

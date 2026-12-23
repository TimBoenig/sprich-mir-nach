# Desktop-Version und Zweisprachigkeit

## Desktop (Electron: Windows, Mac, Linux)
- Hülle: `desktop/` (main.cjs, preload.cjs, display.cjs, steam.cjs). Das gebaute Spiel liegt in `desktop/app` und wird über `app://game/` geladen (sicherer Kontext für Kamera/Mikro, WASM für MediaPipe, eigener localStorage).
- `npm run desktop` baut und startet (`desktop/` braucht einmal `npm install`, danach bei Bedarf `npx install-electron`).
- `npm run desktop:pack [-- --win --mac --linux]` legt Pakete in `desktop/release` ab, ohne Angabe nur für das eigene System. Von Linux aus gehen Windows und Linux. Mac-Pakete entstehen auf Linux zwar, sind dort aber nicht signierbar und starten auf M-Macs nicht: dafür die GitHub-Action „Desktop-Pakete“ (Knopfdruck oder Tag `v*`; Mac-Minuten zählen zehnfach).
- Mac ohne Apple-Zertifikat: nur „ad hoc“ signiert, der Nutzer muss den ersten Start in den Systemeinstellungen erlauben. Für die Veröffentlichung: `CSC_LINK`/`CSC_KEY_PASSWORD` setzen und `notarize` in `desktop/package.json` einschalten.
- Startoptionen: `--fullscreen`, `--windowed`, `--debug`. F11 schaltet um. Fenster, Größe und VSync liegen in `display.json` im Benutzerordner; VSync wirkt erst nach Neustart. Vollbild ist randlos, exklusives Vollbild gibt es in Chromium nicht.
- Kein Netz: `host-resolver-rules` löst keinen Namen außer localhost auf, damit auch Chromium selbst (Wörterbücher, Komponenten) nichts abruft. Wer später einen Server braucht, muss das dort ausnehmen.
- Zwei Grafikchips im Laptop: `force_high_performance_gpu` nimmt den starken.
- Zwischenablage (`clipboard-sanitized-write`) ist erlaubt, sonst ginge „Technik-Bericht kopieren“ nicht. Dateien liest `app://` nebenher, damit Eingaben dabei nicht stocken.
- Ungeprüft: echtes Windows, echter Mac, Steam Deck, echtes Gamepad, echte Kamera.

## Steuerung
- Belegung: `src/core/input.ts` (`DEFAULT_BINDINGS`, `REBINDABLE`). Gamepad-Knöpfe heißen `Pad0`–`Pad15` (Standard-Zuordnung der Gamepad-API). Doppelte Belegung wird getauscht.
- `src/core/gamepad.ts`: im Spiel Knöpfe und Sticks an `Input`, in Menüs dieselben Tastenereignisse wie eine Tastatur. Neue Menüs brauchen nichts extra; „Zurück“-Knöpfe bekommen `data-back`, damit B sie findet.
- **Ohne Kamera** ersetzen Knöpfe das Gesicht (`FACE_GRIP`, `EYES_BUTTON`): RB halten = Augen zu; LB halten und dazu A lächeln, B blinzeln, X Hand, Y wegsehen, ◀ ▶ neigen, ▼ nicken, ▲ Brauen, LT zwinkern, R3 Backen, RT Kussmund. Wer LB hält, sieht die Liste; View zeigt sie wie F1. LB und RB sind so lange nicht frei belegbar. Texte holen den Namen über `faceLabel(code, device)`, nie „C“ oder „F1“ fest hineinschreiben.
- Weitere Knöpfe: ▶ Aufgabe überspringen, ◀ noch mal vorsummen, Menu hält auch Filme an. Knopfnamen richten sich nach dem Controller (`setPadId`: Xbox, PlayStation, Nintendo).
- Prüfen: `npm run playtest -- --mode pad` spielt das ganze Spiel über ein nachgemachtes Gamepad (nur das Mikrofon bleibt auf Tasten, Menüs klickt er).
- Benutzen verzeiht: Ein Druck zählt auch bis 0,14 s, bevor der Blick ankommt, und bis 0,12 s, nachdem er abgerutscht ist (`EARLY`, `LATE` in `src/core/interaction.ts`). Am Stick wird der Blick über Benutzbarem langsamer (`padAssist`).
- Gehen 2,1 m/s. Beschleunigung, Ducken und Wippen hängen nicht mehr an der Bildrate. `cameraMotion` 0 schaltet Wippen, Neigen, Wackeln und das Weiten beim Rennen ab.
- Tastennamen in Texten nie fest schreiben: `ctx.input.label('interact')`, Ereignis `input:device` meldet den Wechsel.

## Spielstände
Drei Plätze (`SaveManager.slots/selectSlot/deleteSlot`). Platz 1 benutzt den alten Schlüssel, alte Stände bleiben also erhalten.

## Steam einschalten
1. In `desktop/`: `npm install steamworks.js`.
2. In `desktop/package.json` `steamAppId` auf die echte Nummer setzen (zum Testen reicht `STEAM_APP_ID=480`, Valves Testspiel).
3. Die 35 Erfolge im Partnerportal anlegen; `steamworksExport()` in `src/achievements` liefert Namen und Texte.

Ohne Nummer oder ohne das Paket läuft alles wie bisher nur lokal (`desktop/steam.cjs`). Mit echtem Steam noch nie gelaufen. Spielstände liegen im localStorage; für Steam Cloud müsste die Hülle sie zusätzlich als Datei spiegeln.

## Zweisprachigkeit (de/en)
- Quelle ist Deutsch. `tr('deutscher Text', {platzhalter})` aus `src/i18n/lang.ts` liefert bei Englisch die Fassung aus `src/i18n/en.ts` (Schlüssel = deutscher Text wörtlich), sonst den Text selbst. Fehlt Englisch, bleibt Deutsch stehen.
- Story-Zeilen: `docs/story-lines.en.json` (gleiche IDs wie `story-lines.json`), Zugriff über `line()` bzw. `storyText()`.
- UI-Menüs: `src/ui/i18n.ts` (t('schlüssel')), beide Sprachen.
- Die Sprache wird beim Start gelesen (`src/i18n/boot.ts`, erster Import in main.ts), weil Schilder und Ziele beim Aufbau entstehen. Ein Sprachwechsel in den Einstellungen lädt die Seite neu (Spielstand = letzter Checkpoint).
- `tests/i18n.test.ts` schlägt fehl, wenn eine Story-Zeile oder ein `tr('…')` im Code keine englische Fassung hat. Neue Texte: auf Deutsch schreiben, in `tr()` fassen, Englisch in en.ts bzw. story-lines.en.json nachtragen.
- Nur im Code (nicht übersetzt, Absicht): Fehlermeldungen/Konsole, Platzhalter-Stubs in core/stubs.ts, Raumnamen.
- Englisch: amerikanische Schreibweise („recognized“, „color“, „50%“), geschwungene Anführungszeichen. Die Wörter richten sich nach den Aufnahmen: reception, waiting room, tea kitchen, voice booth, control room, light studio, sun hallway, storeroom, blanks, cutting room, make-up, broadcasting hall, sound chamber, boiler room, dormitory, echo chamber, rear building (Hinterhaus), name badge, number lock, matching, keepsake, the Listener, the Echo, Mr. Scales. „Kostet“ heißt nicht „costs you“, sondern sagt, dass die Kopie vollständiger wird.

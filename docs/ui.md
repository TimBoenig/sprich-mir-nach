# UI-Bereich (src/ui)

Angepasst an story.md („SPRICH MIR NACH“, Studio Morgenrot) und art.md (Videokassette).

Stand: erste Version. Reines DOM/CSS über dem Three.js-Canvas, keine Laufzeit-Abhängigkeiten.

## Einbindung (angedockt an den Kern)
`src/ui/index.ts` ist das GameModule (`id: 'ui'`, Priorität 40) und stellt `UiApi` bereit. Die eigentliche Oberfläche liegt in `src/ui/ui.ts` (`createUi`, kennt den Kern nicht).

Menü-Verträge (alle getestet in `tests/ui.module.test.ts`): `title` {hasSave} → `'new'|'continue'`, `optin` → `'live'|'mock'`, `pause` → `'resume'|'quit'`, `death` → `'retry'|'quit'`, `settings` → `'back'`. Story-Menüs (`story-menus.ts`, Texte aus `docs/story-lines.json`): `consentForm` {lines} → `'signed'` (Unterschreiben erst nach allen drei Kästchen), `nameEntry` {line} → Name oder `''`, `credits` {ending, lines, completeness, protocol} → `'ok'`. Erfolge: Ereignis `story:achievement` → Einblendung „Erfolg: Titel · Text“. Vollständigkeit und Protokoll kommen aus `ctx.completeness` (HUD, Todeskarte, Abspann); `logGive` ruft nur `completeness.give`. `dreadScale` wird zusätzlich ins Kern-Settings-Objekt geschrieben, damit Horror es über `settings:change` liest. Death-Menü: kennt der i18n-Katalog `data.cause` (z. B. `cause.reached`), steht das als Überschrift und `explanation` als Zusatz. Unbekannte Menü-IDs (`calibration`, `credits`) zeigen eine schlichte OK-Seite → `'ok'`. Esc/P bleibt beim Kern.
Einstellungen laufen über `ctx.save.updateSettings` (Sprache, Lautstärke, Untertitel, Stream-Modus, Flash-Reduktion, Sensormodus, Einwilligung). Nur UI-eigene Extras (`dreadScale`, `dmcaSafeAudio`, `showStreamOverlay`, `uiScale`, `micSensitivity`) liegen in `save.data.modules.ui`. Wunsch an den Kern: diese Felder in `Settings` aufnehmen.

Zusätzliche, optionale Methoden auf `ctx.services.get('ui')` für Story/Horror:
- `setTasks(tasks)` Ablaufliste (harmloser Anfang), `setHud({completeness, decay, promptKey, timer, warningKey, change})`; `change: {n, text}` ist der Grund über der Prozentzahl
- `applyDamage(kind, intensity)`, `clearDamage()`: `flicker`, `distort` (bleibt bis `clearDamage`), `tapeTear`, `completenessUp` (nur ein Ruck am Zahlenkasten, den Text liefert `change`), `blackout`, `taskCorrupt`
- `logGive(kindKey, gave)` trägt ins Abgleichsprotokoll ein und erhöht die Vollständigkeit (`give.*`-Schlüssel in `i18n.ts`)
- `setRoom('room.booth')` für die Anzeige im Protokoll (sonst aus dem Akt abgeleitet)
Automatisch: `horror:scare` → Flackern/Magnetband-Riss/Blackout je nach Stärke; `sensor:lost|restored` → Warnband `warn.dark`/`warn.mute`; `game:start`/`player:respawn` → HUD an. HUD-Sensorwerte kommen aus `ctx.sensors` (10 Hz); `decay` fällt ohne `setHud` auf Aktwerte zurück (0 / 0,5 / 0,75 / 1).
Das Protokoll im `death`-Menü nimmt `data.explanation` (Klartext oder i18n-Schlüssel) als Ursache und `data.replay` (Recorder) für die Zeitleiste.
Clip-Marker: Taste `Insert` (nicht F9, das ist Debug-Umschalter).

## Streamer-Funktionen
- **Stream-Modus:** erzwingt Flash-Reduktion und Untertitel, größere fette Schrift, lizenzfreie Musik; Karte und Overlay enthalten nie Kamerabild, Gerätenamen oder Nutzernamen.
- **Ohne Kamera/Mikro:** Einwilligungs-Seite hat gleichwertigen Button, Spiel bleibt komplett spielbar (Simulation).
- **Störimpuls-Regler** (`dreadScale` 0..1) skaliert alle `applyDamage`-Aufrufe. Von außen setzbar mit `ui.setSettings({dreadScale})`, z. B. durch ein Chat-Overlay.
- **Fail-Replay-Karte:** 1200x675 PNG mit Zeitleiste (Pegel, Augen zu, Blick), Ursache, Akt, Zeit, Versuch. Teilen per Web Share, sonst Zwischenablage, sonst Download. Alles lokal im Canvas.
- **OBS-Overlay:** kleine Pegelanzeige im Spiel (Einstellung), als Fensterausschnitt in OBS verwendbar.

## Menüs (Fassung 2, 21.12.2026: „Bildschirmanzeige“)
- Alle Menüseiten sehen aus wie die Anzeige eines Videorekorders über der Spielwelt: `frame('list'|'panel', status, body)` in `ui.ts` setzt Status oben (▶ PLAY, ❚❚ PAUSE, ■ MENU, ■ STOP, ● REC ?), Tastenhinweise unten. Hauptmenü und Pause sind Listen links, alles andere Tafeln in der Mitte. Das Einverständnisformular der Story bleibt Papier (`.panel.form`).
- Schriften lokal über `@fontsource`: VT323 (Anzeige), Alfa Slab One (Titel), Special Elite (Papier), Kalam (Handschrift in der Mappe, `src/story/extras/buch.ts`).
- Genau ein markierter Eintrag (`.sel`), Maus und Tastatur teilen ihn: Pfeile oder W/S wählen, Enter löst aus. Neue Menüs brauchen dafür nur `button`/`input`/`select` in einer `.screen`.
- Einstellungen in Reitern (Allgemein, Ton, Kamera & Mikro, Grusel, Stream). `menuInfo` liefert Zusatzangaben (Spielstand, Erfolge-Zähler, Bandzeit), `onExit` zeigt „Beenden“ in der Desktop-App.
- Solange ein Menü offen ist, trägt `.ui-root` und `body` die Klasse `menu-open`; HUD, Wegweiser und Tastenhilfe sind dann unsichtbar.
- Mauszeiger: zentral im Kern (`Game.syncPointer`, jedes Bild). Offen ist ein Menü, wenn `time.paused`, Akt `boot` oder `ui.isMenuOpen()`. Dann wird die Zeigersperre gelöst, beim Schließen wieder geholt. Kein Menü muss selbst `lockPointer`/`unlockPointer` rufen.
- Anzeige im Spiel: siehe Fassung 6.
- Lautstärke getrennt: Gesamt, Stimmen (`voiceVolume`, neu im Kern), Musik, Geräusche. Der Audio-Bereich setzt sie über `engine.applySettings`.

## Stil
- Farben als CSS-Variablen `--c-paper/ink/sun/mint/coral/orange` mit Fallback auf die Palette aus art.md. Sobald `style.cssVars()` die Variablen auf `document.documentElement` setzt, übernimmt die UI sie. Eigene `--decay` wird von `HudState.decay` gesetzt.
- Schriften: `Fredoka` und `Nunito` stehen im Font-Stack, sind aber noch nicht lokal eingebunden (Fallback System-Schrift). TODO: Dateien lokal in `public/fonts` ablegen.
- Zweites „Morgenrot-Formular“ der Einwilligung (Akt 0) und der Namens-Empfang gehören zu core/world; die echte Einwilligung steckt hier.

## Offen
- Screenshots in Chrome geprüft (Menü, HUD, Verfall, Protokoll), 13 jsdom-Tests grün.
- Demo: `demo-ui/` (Knöpfe unten, oder `#hud,decay+,fail` in der URL).
- Gamepad: alle Menüs gehen damit (`docs/desktop.md`, Abschnitt Steuerung). Der rechte Stick blättert lange Seiten; Fenster außerhalb von `.screen` brauchen dafür `data-pad-scroll`. Die Namenseingabe wählt Buchstaben mit dem Steuerkreuz (`dialName`).

## Untertitel (Fassung 3)
- Einstellungen, Reiter „Untertitel“: „Untertitel anzeigen“ schaltet alles ab (Sätze zum Nachsprechen und Lesen bleiben), Größe als Regler von 50 bis 200 % (100 % = 1,85 % der Bildhöhe), Lesezeit (1 / 1,35 / 1,8), dunkler Hintergrund, mit Probezeile. Liegt im Kern (`subtitleScale`, `subtitlePace`, `subtitleBackdrop`), damit die Story bei längerer Lesezeit auch länger wartet.
- `captions.ts` teilt lange Zeilen in Seiten von etwa zwei Zeilen (an Satzenden) und wechselt im Tempo der Stimme.
- Einblendungen unten rechts stehen so lange, wie man zum Lesen braucht (1,8 bis 9 s); „+n %“ verdrängt keinen Satz, den man gerade liest.

## Fassung 4 (22.12.2026): Einstieg und Bedienung
- Schrift und Tafeln wachsen mit der Bildschirmhöhe (`max(18px, 2.2vh)`), Breiten deshalb in `em` angeben, nicht in `px`.
- Einstellungen: Reiter als Spalte links. Hoch/runter bleibt in der Spalte, links/rechts wechselt sie. „Zurück“ ist immer zu sehen.
- Esc geht auf jeder Seite mit `data-back` eine Seite zurück. Nur auf der Pause selbst führt es ins Spiel.
- Pause: rechts das aktuelle Ziel mit Wozu und Regel und die Tasten in der eigenen Belegung (`controls` in `UiCallbacks`), links unter der Liste ab Akt 2, was die Prozentzahl bedeutet.
- Titel: oben rechts die andere Sprache mit einem Klick.
- Untertitel: Rolle und „aus dem Lautsprecher“ stehen nur beim Sprecherwechsel (Klasse `again`), die Richtung immer. Hält das Spiel an, wartet die Zeile mit (`setPaused`). Hinter Unterseiten des Menüs sind Untertitel unsichtbar.
- Beim ersten Zuwachs erklärt eine Einblendung sie einmal (Flag `ui_percent_told`).
- Tasten im Text als `<kbd>`.
- Einstellungen, Reiter „Bild“: „Helligkeit“ (`settings.brightness`, 0,5 bis 1,5) hebt oder senkt die Schatten in der Tonwertkurve, noch vor dem Bandrauschen (`uBrightness` in `src/world/style/post.ts`). Schwarz bleibt schwarz, Ausfälle und Lider wirken weiter.

## Fassung 5 (23.12.2026): Feinschliff
- Menütöne (`src/ui/menu-sound.ts`): Klicks wie an einem Videorekorder, im Code erzeugt, eigene kleine Tonausgabe an der Geräusche-Lautstärke. Vier Arten: `move`, `ok`, `back`, `change`.
- Auswahlfelder sind Schritte mit ◀ ▶ statt der Aufklappliste des Browsers. Darunter liegt weiter ein `<select>`, Tastatur, Gamepad und Tests bedienen es wie vorher.
- Jede Seite der Einstellungen hat „Diese Seite zurücksetzen“ (zwei Klicks). Eigene Reiter melden dafür `reset`.
- Neu: Einfache Schrift (`plainFont`), Punkt in der Bildmitte (`crosshair`), Rennen und Ducken einmal drücken statt halten, tote Zone, Sticks vertauschen, Zielhilfe, Kamerabewegung, sanfte Schocks. Die Werte für den Kern stehen in `src/core/types.ts`, die Zuordnung in `src/ui/index.ts`.
- Helligkeit zeigt drei Prüffelder, die durch dieselbe Kurve laufen wie das Spielbild (`shade()` in `device-tabs.ts`). Wer die Kurve in `post.ts` ändert, ändert sie dort mit.
- Pause: „Zum letzten Speicherpunkt“ (zwei Klicks, nur mit Speicherpunkt und nicht in Filmen). Der Kern macht daraus `respawn()`.
- „Mitwirkende“ (`src/ui/about.ts`): Namen, Werkzeuge, Lizenzen, Fassung aus `package.json`. Neue Bibliothek oder Schrift: dort eintragen.
- Abgleichsprotokoll und die Karte zum Teilen im Look der Kassette, zweispaltig.
- Zahlen mit Prozent über `percent()`: deutsch „50 %“, englisch „50%“.

## Fassung 6 (23.12.2026): Das Bild gehört dem Haus
Tim: Zu viel Text auf einmal nimmt dem Spiel den Grusel. Seitdem gilt: **Im Normalfall steht nichts im Bild.** Neues kommt, wird gelesen und geht. Wer eine neue Anzeige baut, hält sich daran.
- Keine Kästen mehr, nur Schrift mit weichem Schatten. Ziel, Tagesplan und Sensor-Anzeige (`.coach-slot`) stehen in einer Spalte oben links, die Prozentzahl unten links, Hinweise unten rechts.
- Wann etwas zu sehen ist, entscheidet `src/guide` (siehe `guide.md`) und meldet es mit `objective.on/extras` und `setHud({ percentOn, planOn, hush, coached })`. Die Oberfläche blendet nur ein und aus; beim Ausblenden bleibt der alte Text stehen.
- Der Kasten mit Kamera, Mikro und Augen ist weg. Der Zustand steht in der Pause, Ausfälle meldet das Warnband. Nachts erscheint der Pegel kurz, wenn man zu laut war (`.loud`). Dauerhaft gibt es ihn über das Stream-Overlay.
- Die Meldung „Bild instabil“ gibt es nicht mehr: Das Bild zeigt es selbst.
- `node tools/playtest/neuling.mjs` misst je Akt, wie viel Text im Bild steht und wie oft es ganz leer ist.
- Zwei Zeichen ohne Text (24.12.2026): ein Ring um den Punkt, solange man etwas gedrückt hält (`holdRing`), und zwei kleine Bandspulen oben rechts, wenn zu Beginn eines Abschnitts gespeichert wurde (`savedHint`, gut zwei Sekunden).

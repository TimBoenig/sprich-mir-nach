# SPRICH MIR NACH

Psychologisches Horror-Spiel in Ego-Perspektive, Webcam und Mikro sind Spielmechanik. TypeScript, Vite, Three.js, WebAudio, MediaPipe (lokal). Läuft im Browser und als Desktop-App (Electron), Ziel ist Steam. Texte, Doku und Commits auf Deutsch.

Dieses Repo ist die einzige Quelle. Kein Code aus anderen Ordnern hineinkopieren.

## Befehle

| Befehl | Zweck | Dauer |
|---|---|---|
| `npm ci` | einmal zu Beginn | 5 s |
| `npm run dev` | Entwicklungsserver, Port 5173 | |
| `npm run check` | Typen, alle Tests, Abgleich Skript und JSON | 20 s |
| `npx vitest run tests/world.test.ts` | nur ein Bereich, beim Arbeiten | |
| `npm run build` | Typen und Bau nach `dist/` | 2 s |
| `npm run playtest` | spielt das ganze Spiel automatisch durch, meldet Hänger und Fehler | 80 s |
| `npm run playtest -- --from act3.calls --to act3.tv` | nur ein Stück davon | |
| `npm run playtest -- --mode pad` | dasselbe über ein nachgemachtes Gamepad | 120 s |
| `npm run playtest -- --mode wander` | spielt wie ein Mensch: falsche Reihenfolge (`wander`), trödeln (`idle`), 100 % (`full`), sterben (`die`), Hauptmenü (`quit`), wegsehen und starren (`look`) | 5 bis 15 min |
| `node tools/playtest/neuling.mjs` | schreibt mit, was ein Neuling liest, meldet Stellen ohne Ziel und misst, wie viel Text im Bild steht (`--from`, `--to`, `--bilder`, `--lang en`) | 6 min |
| `npm run playtest -- --mode zweit` | zweiter Durchgang, mit den Auftritten der ersten Aufnahme | 5 min |
| `node tools/playtest/gefahr.mjs` | macht an jeder Verfolgung absichtlich das Falsche oder das Kluge und prüft Kosten und Rückweg (einzelne Fälle, `--difficulty`, `--bild 1.5`) | 90 s |
| `node tools/playtest/reload.mjs` | lädt jeden Abschnitt mittendrin neu und spielt ihn zu Ende | 6 min |
| `npm run playtest -- --difficulty full` | auf einem anderen Schwierigkeitsgrad (`visit`, `donation`, `full`) | 80 s |
| `npm run playtest -- --demo` | baut die Demo und spielt sie bis zur letzten Tafel (`docs/demo.md`) | 100 s |
| `npm run shot -- act3.calls --line A3_ANR_H2B --look winker` | Bild einer Szene | 10 s |
| `npm run fahrt -- act1.start --at 1,5,20` | Bilder aus einer Kamerafahrt | 30 s |
| `node tools/playtest/nah.mjs regie_pult regie_vu=0.8,14,0.1` | Gegenstände aus der Nähe (Weite, Drehung, Höhe) | 30 s |
| `node tools/playtest/tisch.mjs spule koffer=1.2,25,0.5 --dunkel` | Requisiten einzeln auf einem Tisch, mit Dreieckszahl (`--wand` für Hängendes) | 30 s |
| `node tools/playtest/schau.mjs sofa 'tisch={"params":{"w":2}}'` | Möbel und Lampen im leeren Zimmer, hell und im Taschenlicht, mit Dreiecken und Zeichenaufrufen | 15 s |
| `node tools/playtest/draussen.mjs --view haus,strasse --mode nacht` | Bilder von draußen mit freier Kamera (`tag`, `nacht`, `morgen`, `--cam`, `--stat`) | 20 s |
| `node tools/sound/mischung.mjs` | misst, ob Stimmen über Musik und Raumton verständlich sind (`--nur saal`, `--wav ordner`) | 90 s |
| `node tools/playtest/anfassen.mjs` | fasst jedes Ding aus `src/anfassen` einmal an, schreibt mit, was klingt, macht Bilder | 60 s |
| `node tools/playtest/klang.mjs kopie pfoertner` | stellt Figuren neben den Spieler und schreibt mit, was klingt | 40 s |
| `node tools/playtest/szene.mjs act4.margit --from A4_MAR_03 --look margit_tuer --every 1.5 --count 12` | gespielte Stelle als Bilderfolge oder Film (`--film x.mp4`), mit Kamerafahrten, zum Prüfen von Schauspiel und Licht | 60 s |
| `node tools/playtest/licht.mjs sonnengang:1.5,6,0:4 --moment auftritt --times 0.2,0.9,2.5` | stellt eine Figur ins Taschenlicht, löst einen Lichtmoment aus, macht Bilder | 15 s |
| `node tools/playtest/rundgang.mjs --phase act2.control --rooms regie,maske` | Bilder aus Räumen und wie viel davon ausbrennt (`--torch`, `--near`, `--lights off`, `--lights spiel` wie im Abschnitt), feste Blicke mit `--cam`, Dreiecke mit `--stat` | 10 s je Raum |
| `node tools/sensortest/spielton.mjs /tmp/mischung` | misst, ob das Mikrofon den Spielton aus Boxen für den Spieler hält (vorher `mischung.mjs --wav /tmp/mischung`) | 15 s |
| `node tools/sensortest/ton.mjs`, `node tools/sensortest/bild.mjs` | misst die Erkennung an nachgebildeten Mikrofonen und Webcams (`--only`), nach jeder Änderung an Schwellen | je 60 s |
| `node tools/steam/bilder.mjs`, `trailer.mjs`, `texte.mjs` | Steam-Seite frisch aus dem Spiel: Werbebilder, Screenshots, Trailer, Texte (`docs/steam.md`) | 5 bis 30 min |

Zusätze für URL: `?debug=1` (F3 Anzeige, F2 nächster Abschnitt), `?mock=1` (Tastatur statt Kamera und Mikro), `?phase=<abschnitt>`, `?fresh=1` (Spielstand löschen), `?demo=1` (als Demo, eigener Spielstand). Im Debug-Modus liegen `window.__game` und `window.__world` offen. Tastenliste: `docs/architecture.md`.

## Vor dem Push

1. `npm run check` grün.
2. Räume, Möbel, Türen, Figuren, Ziele oder Abschnitte geändert: `npm run playtest` grün. Neue Aufgaben, die sich nicht aus dem Ziel ergeben, brauchen einen Handgriff in `tools/playtest/hands.js`.
3. Sichtbares geändert: mit `npm run shot` ein Bild machen und ansehen.
4. Pull Request gegen `main`. Die Prüfung in GitHub (`.github/workflows/pruefung.yml`) macht 1 und 2 noch einmal.

**`main` ist live** (Vercel baut jeden Push sofort). Nur mit ausdrücklicher Zustimmung des Besitzers mergen. Jeder andere Branch bekommt von Vercel eine eigene Vorschau.

## Aufbau

Jeder Ordner in `src/` ist ein Modul mit `index.ts` und Default-Export `GameModule`. `src/modules.ts` findet es von selbst, nichts eintragen. Module reden nur über `ctx` miteinander: Bus-Ereignisse (`bereich:was`) und `ctx.services`.

| Ordner | Inhalt | Doku |
|---|---|---|
| `src/core` | Schleife, Bus, Abschnitte (`director`), Spieler, Speichern, Schwierigkeitsgrade (`difficulty.ts`), Grafikstufen, Absturz-Tafel | `architecture.md`, `stability.md` |
| `src/sensor/camera`, `src/sensor/mic` | Gesicht, Blinzeln, Lächeln; Pegel, Summen, Aufnahme | `camera.md`, `mic.md` |
| `src/world` | Räume als Daten (`levels/`), Möbel (`props/`), Look (`style/`), Namen und Zustand je Abschnitt (`game/names.ts`) | `world.md`, `art.md`, `bilder.md`, `figuren.md` |
| `src/story` | Abschnitte (`phases/`, `extras/`), Reihenfolge (`extras/order.ts`), Mappe | `story-impl.md`, `story.md` |
| `src/horror` | die großen Situationen (Augen zu, Lauschen, Spiegel …), Spannungsbogen und Wucht der Schrecks (`bogen.ts`) | `horror.md`, `spannungsbogen.md` |
| `src/tv`, `src/film` | Videos auf den Fernsehern, Filmsequenzen im Vollbild | `tv.md` |
| `src/kino` | Kamerafahrten durch die Spielwelt (Einleitung, Enden) | `kino.md` |
| `src/dread` | Grusel zwischen den Situationen | `dread.md` |
| `src/haus` | das Haus selbst ist falsch: sieben einmalige Stellen, gelöste Tapete | `haus.md` |
| `src/anfassen` | Dinge, die reagieren, wenn man sie anfasst: tags normal, nachts sprechen sie nach | `anfassen.md` |
| `src/grusellicht` | Licht in gruseligen Momenten: Taschenlampe gibt nach, Figuren im Halbschatten | `grusellicht.md` |
| `src/audio` | Geräusche, Musik, Sprechstimmen | `audio.md`, `voices.md` |
| `src/ui` | Menüs, Untertitel, Anzeige | `ui.md` |
| `src/photo` | Sofortbildkamera: Verborgenes, das nur auf Fotos zu sehen ist | `photo.md` |
| `src/guide` | Ziele und Wegweiser | `guide.md` |
| `src/weichen` | Entscheidungen, Zurückspulen, die erste Aufnahme im zweiten Durchgang | `weichen.md` |
| `src/i18n` | Englisch | `desktop.md` |
| `src/achievements`, `src/extras`, `src/eggs`, `src/stats` | Erfolge, Andenken-Album, Easter Eggs, Statistik | gleichnamig |
| `desktop/`, `src/platform` | Electron-Hülle, Steam-Schicht, Schalter der Demo | `desktop.md`, `demo.md` |

Vor Arbeit an einem Bereich dessen Doku lesen, danach dort nachführen, was sich geändert hat. Bei Widerspruch gilt der Code.

Große Dateien nie ganz lesen, sondern mit `grep` nach ID oder Text suchen: `docs/story-skript.md`, `docs/story-lines.json`, `docs/story-lines.en.json`, `src/i18n/en.ts`, `public/voice/manifest.json`.

## Rezepte

**Story-Zeile neu oder geändert:** Zeile in `docs/story-skript.md` (feste ID), dann `node tools/build-story-lines.mjs`, Englisch in `docs/story-lines.en.json`. `story-lines.json` nie von Hand ändern. Geänderte Sprechzeilen brauchen eine neue Aufnahme (`docs/voices.md`), sonst passt die alte nicht mehr zum Untertitel.

**Text in der Oberfläche oder Welt:** deutsch als `tr('…')` schreiben, Englisch in `src/i18n/en.ts`. `tests/i18n.test.ts` meldet Lücken.

**Neuer Abschnitt:** Datei in `src/story/extras/`, ID in `extras/order.ts` und in `PHASES` (`src/world/game/names.ts`), Vorgänger auf ihn zeigen lassen, Ziele setzen, danach `playtest`.

**Neuer Gegenstand oder Raum:** Requisite mit `registerProp` in `src/world/props/`, Räume als Daten in `src/world/levels/`. Danach `npx vitest run tests/world`.

## Feste Regeln

- Kamerabild, Ton und Aufnahmen verlassen nie das Gerät. Gespeichert werden nur Zahlen (Kalibrierung) und die Sprachaufnahmen der Clips, lokal beim Spielstand und löschbar (`src/story/clipDisk.ts`, Tims Wunsch vom 24.12.2026). Bilder nie. Keine Netzaufrufe im Spiel.
- Alles gibt es auf Deutsch und Englisch.
- Look ist die Videokassette von 1979 (`docs/art.md`), stilisiert, nicht fotorealistisch. Stimmen klingen nach Tonband, nicht glatt.
- Zahl der sichtbaren Lichter nie ändern: Lampen über `intensity = 0` ausschalten, nicht über `visible`. Sonst steht das Bild.
- Figuren und Möbel erst nach `updateWorldMatrix(true, true)` vermessen, sonst versinken sie in tiefer liegenden Räumen.
- Keine neue Laufzeit-Abhängigkeit ohne guten Grund. Schriften, Modelle und Töne liegen lokal.
- Ohne echte Kamera, echtes Mikro und Grafikkarte lässt sich hier nicht alles prüfen. In der Beschreibung des Pull Requests sagen, was ungeprüft blieb.

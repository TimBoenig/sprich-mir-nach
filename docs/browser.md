# Start, Geräte und Browser

## Regel (Tims Vorgabe, 22.12.)
**Mikrofon ist Pflicht, Kamera freiwillig, aber empfohlen.** Ohne Mikrofon beginnt das Spiel nicht.

Ablauf: Titel → Einwilligung (`optin`, nur beim ersten Mal) → **Tonprobe** (`micgate`, `src/ui/mic-gate.ts`) → Spiel.
- Die Tonprobe gibt den Start frei, sobald die Stimme zu hören war. Kommt ein Signal an, aber keine erkannte Stimme, geht es nach 8 s trotzdem (leise Mikrofone sperren niemanden aus). Digitale Stille lässt niemanden durch.
- Wer die Probe einmal bestanden hat (`settings.micChecked`), kommt danach ohne Nachfrage durch, solange ein Signal da ist.
- Fällt das Mikrofon im Spiel aus, holt es sich selbst neu. Klappt das 4 s lang nicht, hält das Spiel an und zeigt dieselbe Seite.
- **Stumm mitten im Spiel** (Schalter am Headset): Erst reagiert die Geschichte, nach 20 s hält das Spiel an und zeigt die Tonprobe.
- **Falsches Mikrofon**: Kommt 1,5 s nichts oder 4 s keine Stimme an, hört die Tonprobe an allen anderen Mikrofonen zugleich und nimmt das, in dem man am deutlichsten zu hören ist (`src/sensor/mic/finder.ts`). Nicht in Firefox und Safari, die fragen für jedes Gerät einzeln.
- **Gerätewechsel im Spiel**: abgezogen, wieder eingesteckt oder neues Standardgerät, das Spiel zieht von selbst um.
- **Gerätetest** (`src/ui/device-check.ts`, in der Tonprobe und den Einstellungen): ein Rat zum Mikrofon (übersteuert, laut, leise, Lautsprecher), Kamerabild mit Gesicht, Blinzeln, Lächeln. Nur Rat, nie Bedingung.
- Ohne Mikrofon nur für Entwicklung: `?mock=1` oder `?phase=…` (`sensors.devMock`).

## Kamera oder Tasten
- `ctx.sensors.mode` sagt, ob das **Mikrofon** echt ist, `ctx.sensors.cameraLive`, ob die **Kamera** echt ist. Alles, was Gesicht, Augen oder Lächeln auswertet, muss `cameraLive` fragen, nicht `mode`.
- Ohne Kamera kommen die Werte aus `CAMERA_KEYS` (C, J, N, K, H, 7 bis 0). Wer mit C die Augen schließt, sieht wirklich schwarz (`KeyEyelids`).
- Fällt die Kamera im Spiel aus, übernehmen nach 6 s die Tasten, ohne Strafe. Kommt sie wieder, wird zurückgeschaltet (Ereignis `sensor:camera`).
- **Kamera läuft, findet aber niemanden**, der gerade spielt (`playerActive`): nach 10 s übernehmen die Tasten (`reason: 'unseen'`), bis sie das Gesicht wieder sicher sieht. Eine zugehaltene Linse zählt nicht dazu.
- **Gesichts-Aufgabe klappt 14 s lang nicht**: Die Tasten gelten zusätzlich (`setCameraAssist`, Ereignis `sensor:assist`), die Kamera bleibt an, der Coach sagt es. Wer wissen will, ob Tasten das Gesicht ersetzen, fragt `sensors.faceKeys`.
- „Aufgestanden“ straft nur, wenn auch Tasten und Maus ruhen und das Zimmer nicht zu dunkel ist.

## Browser-Fallen, die behoben sind
- Safari vor 16.4 kennt kein Zurückschauen in Suchmustern (`(?<=…)`): Das ganze Spiel lud nicht. Nicht wieder einbauen, `splitAfter` benutzen.
- Kontaktschatten (`style/post.ts`): Tiefenwerte immer über `snap()` aus der Pixelmitte lesen. Sonst entstehen in der Safari-Engine dunkle Streifen auf Decken und Böden.
- Zwei Geräteanfragen zugleich: Erst Mikrofon, dann Kamera.
- Firefox verbindet Mikrofone nur bei gleicher Abtastrate (Bluetooth-Headset): Der Ton nimmt dann die Rate des Mikrofons.
- `AudioContext.resume()` kann ewig warten: `wake()` in `src/audio/engine.ts` bricht nach 1,5 s ab. Angehaltener Ton startet beim nächsten Klick oder Tastendruck wieder.
- Gesichtserkennung, die beim ersten Bild abstürzt, wurde endlos neu gebaut (Dauerruckeln). Jetzt Probelauf beim Laden und höchstens drei Neuaufbauten.
- Headsets mit Rauschsperre liefern zwischen Worten digitale Stille und galten als stummgeschaltet. Nach vier solchen Lücken zählt erst 25 s Stille als stumm.

## Kürzel, Zoom und Vollbild (`src/core/browser.ts`)
Nur im Browser, in der Desktop-App macht das Electron. Im Debug-Modus sind Vollbild beim Start und Rückfrage aus.
- **Kürzel:** Strg-, Cmd- und Alt-Kombinationen, Rechtsklick-Menü, Seitentasten der Maus und Firefox-Schnellsuche sind gesperrt. Das Spiel bekommt die Tasten weiterhin (Strg ist Ducken). Erlaubt bleiben F5, F12, Kopieren und in Textfeldern das Bearbeiten.
- **Zoom:** Strg+Plus/Minus/0, Strg+Mausrad und die Touchpad-Geste sind aus. Größer wird die Schrift über „Größe der Anzeige“.
- **Vollbild:** Einstellung `fullscreen`, ab Werk an. Beginnt mit dem Spiel und kommt nach jeder Pause wieder. F11, Knopf „Vollbild“ im Titel und in der Pause, Schalter unter „Bild“.
- **Tastatursperre** (`navigator.keyboard.lock`, nur Chrome und Edge, nur im Vollbild): Chrome fragt einmal um Erlaubnis. Danach öffnet Esc die Pause, ohne das Vollbild zu verlassen, und Strg+W kommt beim Spiel an. In Firefox und Safari verlässt Esc immer das Vollbild, die Pause geht trotzdem auf.
- **Strg+W, Strg+T, Strg+N** kann eine Seite ohne Tastatursperre nicht verhindern. Läuft ein Spiel, fragt der Browser deshalb vor dem Schließen nach. Wer im Spiel selbst neu lädt, ruft vorher `shell.leave()` auf.
- Reihenfolge: erst Maus einfangen, dann Vollbild, denn Vollbild verbraucht in Chrome die Erlaubnis der Eingabe.

## Geprüft
Chromium, Firefox 162 und WebKitGTK 2.52 (Safari-Engine) unter Linux mit Testgeräten: Titel bis erster Abschnitt. **Nicht geprüft:** echtes Safari auf dem Mac, echte Geräte, Windows.

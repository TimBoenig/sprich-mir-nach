# Start, Geräte und Browser

## Regel (Tims Vorgabe, 22.12.)
**Mikrofon ist Pflicht, Kamera freiwillig, aber empfohlen.** Ohne Mikrofon beginnt das Spiel nicht.

Ablauf: Titel → Einwilligung (`optin`, nur beim ersten Mal) → **Tonprobe** (`micgate`, `src/ui/mic-gate.ts`) → Spiel.
- Die Tonprobe gibt den Start frei, sobald die Stimme zu hören war. Kommt ein Signal an, aber keine erkannte Stimme, geht es nach 8 s trotzdem (leise Mikrofone sperren niemanden aus). Digitale Stille lässt niemanden durch.
- Wer die Probe einmal bestanden hat (`settings.micChecked`), kommt danach ohne Nachfrage durch, solange ein Signal da ist.
- Fällt das Mikrofon im Spiel aus, holt es sich selbst neu. Klappt das 4 s lang nicht, hält das Spiel an und zeigt dieselbe Seite.
- Ohne Mikrofon nur für Entwicklung: `?mock=1` oder `?phase=…` (`sensors.devMock`).

## Kamera oder Tasten
- `ctx.sensors.mode` sagt, ob das **Mikrofon** echt ist, `ctx.sensors.cameraLive`, ob die **Kamera** echt ist. Alles, was Gesicht, Augen oder Lächeln auswertet, muss `cameraLive` fragen, nicht `mode`.
- Ohne Kamera kommen die Werte aus `CAMERA_KEYS` (C, J, N, K, H, 7 bis 0). Wer mit C die Augen schließt, sieht wirklich schwarz (`KeyEyelids`).
- Fällt die Kamera im Spiel aus, übernehmen nach 6 s die Tasten, ohne Strafe. Kommt sie wieder, wird zurückgeschaltet (Ereignis `sensor:camera`).

## Browser-Fallen, die behoben sind
- Safari vor 16.4 kennt kein Zurückschauen in Suchmustern (`(?<=…)`): Das ganze Spiel lud nicht. Nicht wieder einbauen, `splitAfter` benutzen.
- Kontaktschatten (`style/post.ts`): Tiefenwerte immer über `snap()` aus der Pixelmitte lesen. Sonst entstehen in der Safari-Engine dunkle Streifen auf Decken und Böden.
- Zwei Geräteanfragen zugleich: Erst Mikrofon, dann Kamera.
- Firefox verbindet Mikrofone nur bei gleicher Abtastrate (Bluetooth-Headset): Der Ton nimmt dann die Rate des Mikrofons.
- `AudioContext.resume()` kann ewig warten: `wake()` in `src/audio/engine.ts` bricht nach 1,5 s ab. Angehaltener Ton startet beim nächsten Klick oder Tastendruck wieder.
- Gesichtserkennung, die beim ersten Bild abstürzt, wurde endlos neu gebaut (Dauerruckeln). Jetzt Probelauf beim Laden und höchstens drei Neuaufbauten.
- Headsets mit Rauschsperre liefern zwischen Worten digitale Stille und galten als stummgeschaltet. Nach vier solchen Lücken zählt erst 25 s Stille als stumm.

## Geprüft
Chromium, Firefox 162 und WebKitGTK 2.52 (Safari-Engine) unter Linux mit Testgeräten: Titel bis erster Abschnitt. **Nicht geprüft:** echtes Safari auf dem Mac, echte Geräte, Windows.

# Kamera (src/sensor/camera)

Stand: Version 1. 43 Tests grün (`npx vitest run tests/camera.*`). Echter MediaPipe-Lauf im Headless-Chrome geprüft (siehe unten). **Mit einer echten Webcam und einem echten Gesicht noch nicht getestet**: beim ersten Lauf die Testseite öffnen und Schwellen prüfen.

Alles läuft lokal: getUserMedia + MediaPipe Tasks Vision (FaceLandmarker mit 52 Blendshapes, optional GestureRecognizer). Kein Bild, kein Landmark, keine Zahl verlässt den Browser. Gespeichert wird nur das Kalibrierprofil (reine Zahlen) in `save.data.modules['sensor.camera']`.

## Einbindung

Das Modul dockt selbst an (`src/sensor/camera/index.ts`, default export, Priorität 10). Drei Lesewege:

```ts
ctx.sensors.camera.eyesClosed            // flacher Kern-Zustand (CameraState), wie in architecture.md
const cam = ctx.services.get('camera');  // alle Signale (CameraApi, siehe module.ts)
cam.signals.eyes.closedForMs; cam.signals.expression.grimace; cam.signals.face.count
ctx.bus.on('camera:blink', () => ...);   // Ereignisse, siehe unten
```

- `start()` ruft der Kern erst nach dem Opt-in. Vorher ist `cam.signals.status` `idle`.
- Im Modus `mock` (Trockenlauf, `?mock=1`) kommen `cam.signals` aus dem Tastatur-Ersatz des Kerns (C, J, N, K, 7 bis 0, F6, F8, F10), laufen aber durch **dieselbe** Signalverarbeitung. Mechaniken verhalten sich also gleich, nur ohne Kamera. `cam.isLive` sagt, ob echte Daten kommen.
- `cam.getVideo()` (Live-Bild, z. B. Spiegel/Monitore), `cam.captureStill(320)` (gespiegeltes Standbild, z. B. Lächelfoto, Schlafbild), `cam.getFaceDetail()` (alle Blendshapes plus Rechtecke für linkes Auge, rechtes Auge, Mund und Gesicht im gespiegelten Bild, für das nachahmende Andenken und die „Gesicht in Teilen“-Monitore). Im Trockenlauf geben die ersten beiden `null`. **Vor dem Anzeigen `settings.streamerMode` prüfen.**
- Abhängigkeit: `@mediapipe/tasks-vision` (aktuell 1.5.0) muss in `package.json`. Assets liegen in `public/mediapipe/` (WASM + `face_landmarker.task` 3,7 MB + `gesture_recognizer.task` 8,4 MB). Neu holen: `bash src/sensor/camera/tools/fetch-models.sh`. Kein CDN zur Laufzeit.
- Testseite zum Ausprobieren: `npm run dev`, dann `/src/sensor/camera/demo/index.html` (zeigt alle Werte, Ereignisse, Augen-/Mund-Rahmen, Kalibrierung).

## Was ist verlässlich genug für Mechaniken?

Regel für alle: zuerst `signals.health` prüfen. Ist es `covered`, `frozen` oder `lost`, ist alles andere wertlos und darf nie als Erfolg zählen (Augen-Zustand ist dann `unknown`). Das ist der Haken für „Es ist dunkel bei dir“.

| Signal | Urteil | Hinweise |
|---|---|---|
| Gesicht da / weg (`face.present`, `faceFound/faceLost`) | **verlässlich** | ab ~0,15 s gefunden, nach 0,6 s ohne Gesicht weg. Starkes Gegenlicht oder > 60° Kopfdrehung = weg. Für die Glastür (A1.1) und „Wer aufsteht…“ gut. |
| Kamera abgedeckt (`health: 'covered'`) | **verlässlich** | Hand/Deckel/Schieber (schwarz) nach ~0,4 s, Klebeband/Papier (flach, hell) nach ~1,4 s. |
| Eingefrorenes Bild (`frozen`) | **verlässlich** | Standbild-Kamera (OBS) oder hängender Treiber nach 2 s, nur bei exakt gleichen Bildern. |
| Kamera weg (`lost`) | **verlässlich** | Kabel gezogen, Zugriff im Betriebssystem entzogen. |
| Augen zu gehalten (`eyes.state`, `eyesClosed/eyesOpened`, `closedForMs`) | **verlässlich nach Kalibrierung** | `eyesClosed` feuert nach 0,35 s Geschlossensein (kein Blinzeln). Zwinkern zählt nicht als „zu“. Brillen, Gegenlicht und Blick nach unten machen Augen „zuer“; deshalb gleicht das Modul Kopfneigung und Lächeln aus. Für Blind-Phasen: `state === 'closed'` als Pflicht, `unknown` (kein Gesicht) **nicht** als „offen“ bestrafen, sondern kurz tolerieren. |
| Blinzeln (`blink`, `blinkCount`) | **brauchbar bis verlässlich** | bei 30 fps auch Ein-Bild-Blinzler. Sehr schnelle Blinzler (< 60 ms) können fehlen, sehr schlechtes Licht erzeugt selten Fehl-Blinzler. Für den Blinzel-Raum fair: Rohling rückt pro Blinzler einen Schritt, nicht „sofort tot“. `blinkCount` zählt jedes Schließen. |
| Lächeln (`expression.smiling`, `smileStart/End`) | **verlässlich** | relativ zum kalibrierten Lächeln, 0,25 s Toleranz gegen Zucken. Lächel-Schleuse: `smilingForMs` lesen. Verängstigtes Grinsen zählt, wenn Mundwinkel hochgehen. |
| Wegsehen (`gaze.onScreen`, `lookAway/lookBack`) | **verlässlich für deutliches Wegdrehen** | vor allem Kopfdrehung (> ~28° links/rechts, > 22° hoch, > 30° runter). Augen allein reichen nicht sicher. Gesicht ganz weg zählt nach 1 s auch als weggesehen. Für „Sieh nicht hin“ den Spieler klar den Kopf drehen lassen. |
| Kopfhaltung (`head.yaw/pitch/roll`, Grad) | **verlässlich** | mit 3D-Testgesicht geprüft: Vorzeichen stimmen, Beträge 85 bis 100 % der echten Winkel. Gut für das nachahmende Andenken. |
| Zweites Gesicht (`face.count`, `extraFace`) | **brauchbar** | nach 0,4 s. Poster/Fotos an der Wand können als Gesicht zählen (passt zur Story). Katzen meist nicht. |
| Raumlicht (`scene.brightness`, `lightChange`, `health: 'dark'`) | **brauchbar** | Lampe an/aus wird nach ~0,8 s gemeldet. Kamera-Automatik regelt danach nach, deshalb Ereignis statt Dauerwert nutzen. Abdecken löst kein `lightChange` aus. |
| Grimassen (`expression.grimace`, `grimace` nach 1 s halten) | gemischt | **Zwinkern, Augenbrauen hoch, Mund auf: brauchbar.** **Kussmund: brauchbar.** **Backen aufblasen: schwach** (MediaPipe liefert dafür oft nur 0,2 bis 0,4; Schwelle 0,3). Für die Tür (A4.5) mehrere Grimassen anbieten und nicht nur Backen. |
| Mund offen (`expression.mouthOpen`) | **verlässlich** | für das Andenken im Spiegel. |
| Zucken/Erschrecken (`flinch`) | **brauchbar** | schnelle Kopfbewegung > 200°/s. Nur als Bonus/Atmosphäre, nie als Strafe. |
| Bewegung im Bild (`scene.motion`, `motionSpike`) | **brauchbar** | ganzes Bild, unterscheidet nicht wer sich bewegt. |
| Ruhig halten (`head.stillness`) | **brauchbar** | 1 = Kopf seit ~1 s ruhig. |
| Handgesten (`hand.*`) | **brauchbar, aber aus** | Story braucht sie nicht. Einschalten mit `cam.setFeatures({ hands: true })` kostet zusätzlich Rechenzeit. Erkannt: offene Hand, Faust, Zeigefinger hoch, Victory, Daumen hoch/runter, Finger zählen. |

## Ereignisse auf dem Bus

`camera:face-found`, `camera:face-lost`, `camera:extra-face {count}`, `camera:extra-face-gone`, `camera:eyes-closed`, `camera:eyes-opened {closedForMs}`, `camera:blink`, `camera:smile-start`, `camera:smile-end {smiledForMs}`, `camera:grimace {grimace}`, `camera:look-away {direction}`, `camera:look-back {awayForMs}`, `camera:light-change {direction:'on'|'off', delta}`, `camera:motion-spike`, `camera:flinch`, `camera:health {health, prev}`, `camera:status`, `camera:gesture`, `camera:hand-raised/lowered`. Zusätzlich sendet der Kern selbst `sensor:blink` und `sensor:lost/restored`.

## Kalibrierung

`cam.calibrate(['neutral', 'eyesClosed', 'smile'])` gibt eine Sitzung zurück: `current` (`id`, `progress` 0..1, `problem`: `no_face`, `too_dark`, `covered`, `too_far`, `eyes_open`, `not_smiling`, `moving`), `onProgress(cb)`, `skip()`, `cancel()`, `done` (Promise mit Profil). Gemessen werden nur gute Bilder, also braucht jeder Schritt so lange, bis genug davon da sind (neutral 2 s, Augen zu 1,2 s, Lächeln 0,8 s). Passt zur Story: Lichtstudio (A1.5) „neutral schauen“, „Schlafbild“, „Lächeln halten“, und Lächelfoto am Empfang. Ergebnis wird mit dem Spielstand gespeichert. Ohne Kalibrierung gelten vernünftige Standardwerte. Der Kern-Aufruf `calibrate(sek)` misst nur den neutralen Schritt.

## Schwierigkeit und Feinjustierung

`cam.setDifficulty('visit' | 'donation' | 'full')` folgt von selbst der Einstellung. Nur „Leicht“ erkennt Lächeln und Wegsehen großzügiger, „Schwer“ erkennt wie „Normal“. Alle Schwellen stehen in `DEFAULT_TUNING` (`processor.ts`) und lassen sich mit `cam.setTuning({...})` ändern.

## Tastatur-Ersatz

Im Spiel gelten die Tasten des Kerns (architecture.md). Zusätzlich mit `?debug=1`: Alt+3 dunkler Raum, Alt+4 eingefrorenes Bild, Alt+5 Kamera weg, Alt+1 wieder ok, Alt+L Licht an/aus, Alt+M Bewegungsstoß, Alt+F Zucken. Außerhalb des Spiels (Testseite, Tests) hat `MockCameraSensor` eigene Tasten (siehe Testseite).

## Was geprüft ist

- Logik (Entprellung, Ereignisse, Kalibrierung, Abdecken, Einfrieren, Licht, Grimassen, Kern-Abbildung, Trockenlauf über das Kern-Mock): Unit-Tests.
- Echtes MediaPipe im Headless-Chrome (`src/sensor/camera/tools/realtest/`): MediaPipe-Gesichtsmodell mit Testporträt als 3D-Kopf in bekannten Winkeln gerendert. Gesicht in allen Posen gefunden, Kopfwinkel siehe Tabelle. Lächeln im Porträt 0,95 erkannt, Augen offen. Vier Handgesten-Testbilder alle richtig.
- Ganze Kette über eine Fake-Webcam (Chrome `--use-file-for-fake-video-capture`): 30 fps auf CPU, Gesicht nach 0,2 s, Abdecken nach 0,4 s, flaches Bild nach 1,4 s, saubere Rückkehr, keine falschen Licht- oder Wegseh-Meldungen.

## Offen / Annahmen

- Echte Hardware: Schwellen für Augen zu und Backen aufblasen mit echten Gesichtern (mit und ohne Brille, bei schwachem Licht) nachjustieren.
- GPU-Delegate wird bevorzugt, fällt bei Fehler auf CPU zurück. Auf schwachen Laptops ggf. `fps` senken (`WebcamSensor({ fps: 20 })`), Blinzeln wird dann unzuverlässiger.
- Wird das Spiel im Hintergrund-Tab gedrosselt, sinkt die Messrate. Pausen-Menü abwarten lassen.
- Dev-Override des Kerns (`?debug=1` im Live-Modus) ändert nur `ctx.sensors.camera`, nicht `cam.signals`.

## Änderungen 21.12.2026 (nach Tims Test: Lächeln unzuverlässig)
- **Lächel-Schwelle folgt dem Ruhegesicht:** gelernter Ruhewert (`smileBase`, langsam, nur bei nicht lächelndem Gesicht) + `smileDelta 0,12`, mindestens `smileMin 0,2`, höchstens wie bisher `max(smileMin, Kalibrierung × smileRelative)`. Kleine echte Lächeln zählen, ein freundliches Ruhegesicht nicht. Aktuelle Schwelle: `signals.expression.smileThreshold`.
- `smileOffMs` 250 → 450: kurze Zuckungen beenden kein Lächeln.
- Spiegel: Das Spiegelbild trägt das eigene Webcam-Gesicht (src/world/game/mirrorFace.ts), verzögert; bei `mirror.copy:keepSmiling` bleibt das letzte Lächel-Bild stehen.


## Änderungen 22.12.2026 (gemessen mit MediaPipe an 18 Testbildern, zwei erfundene Personen, eine mit Brille)
Im Spiel ruft niemand `calibrate()` auf, also muss alles ohne Kalibrierung stimmen. Die Bilder zeigten zwei Fehler:
- **Blick nach unten galt als Augen zu** (Lid-Wert 0,42 bei Schwelle 0,40). Jetzt entscheiden zwei Messungen je zur Hälfte: der Lid-Wert und der gemessene Lidspalt (`FaceRaw.lidGap`: offen 0,35, nach unten 0,18 bis 0,28, zu unter 0,05). Beide Ruhewerte lernt das Spiel vom offenen Auge (`RestLevel`).
- **Freundliches Ruhegesicht galt dauernd als Lächeln** (Ruhewert 0,25 bis 0,38, kleines Lächeln schon 0,7), „Hör auf zu lächeln“ ging dann nicht. Ruhewert ist jetzt das untere Fünftel der letzten 90 s, `smileDelta` 0,22, `smileMin` 0,28.
- **Dunkle Räume**: Mindestsicherheit 0,3 statt 0,5. Im fast schwarzen Bild (Helligkeit 0,017) 14 statt 6 von 18 Gesichtern gefunden, ab 0,03 alle. Bild künstlich aufhellen machte es schlechter, nicht wieder versuchen. Falsche Zweitgesichter filtert `countFaces`.
- **Horror-Schicht**: nur noch die Kamera-Auswertung entscheidet, ob die Augen zu sind (vorher zweite Schwelle in `signals.ts`).
- **Lächel-Schleuse**: Findet die Kamera das Gesicht nicht (Licht aus), hält die Zeit bis zu 5 s an, statt zurückzufallen.
- **Kopf nach links/rechts** (A1.5): Vorzeichen war vertauscht, es zählte nur weites Wegdrehen.

## Änderungen 23.12.2026: fremde Webcams
Prüfstand `node tools/sensortest/bild.mjs` (`--only dunkel`, `--v`, `--alle`, `--bilder ordner`): acht erfundene Leute mit offenen und geschlossenen Augen, 19 Bildbedingungen, echtes MediaPipe und echte Auswertung. Spiegelungen, Rauschen und Dunkelheit sind gemalt, die Personen erzeugt.

| Bedingung | Augen zu erkannt, vorher | jetzt |
|---|---|---|
| gut, Abendlicht, Gegenlicht, weit weg, alte Webcam, dicke Brille | 100 % | 100 % |
| nur Bildschirmlicht | 17 % | 100 % |
| sehr dunkel (Helligkeit 0,06) | 0 % | 81 bis 94 % |
| Brille im Dunkeln | 50 % | 77 bis 100 % |
| Brille spiegelt etwas | 44 % | 75 % |
| Brille spiegelt stark, fast schwarzes Bild | 0 % | 0 %, dort helfen die Tasten |

- **Schwelle aus dem eigenen Blinzeln** (`closeThreshold`): Ab drei Lidschlägen weiß das Spiel, wie weit der Wert in diesem Bild wirklich geht. Davor sinkt die Schwelle nur im Dunkeln.
- **Verschmierte Linse**: Offene Augen galten zu 61 % als zu, jetzt 0 %. Die erste Sekunde lehrt das offene Auge immer.
- **Augen zu galt zugleich als Wegsehen** (Lider zu liest MediaPipe als Blick nach unten). Bei geschlossenen Augen zählt nur der Kopf.
- **Webcam neben dem Bildschirm**: Die Mitte des Blicks rückt mit der Gewohnheit der letzten Minute nach (bis 35 Grad).
- **Dunkles Zimmer ist keine verdeckte Linse**: `covered` nur ohne Gesicht und wenn das Bild deutlich dunkler wurde. `CameraState.blind` heißt: zu dunkel, um jemanden zu sehen. Darauf nie strafen.
- **`frozen`** nur noch bei wirklich gleichen Bildern. Glättende Treiber und stille Sitzer galten sonst als Standbild.
- **`learnNeutral()`**: „Neutral schauen“ klappt nicht, dann gilt das Gesicht von jetzt als neutral.

## Spiegelnde Brillen (23.12.2026, zweite Runde)
- Sieht die Kamera das Gesicht, aber 45 s lang kein Blinzeln (`NO_BLINK_S`, `core/sensors.ts`), schaltet das Spiel die Tasten dazu, bevor die erste Augen-zu-Szene kommt. Der Gerätetest sagt es schon nach 12 s.
- Gemessen (acht erzeugte Personen): Augen zu 100 % mit dicker Brille und mit Brille im Dunkeln, 75 % bei leichter, 8 % bei starker Spiegelung. Bei starker Spiegelung wird nie ein Blinzeln erkannt, deshalb greift die Regel dort.

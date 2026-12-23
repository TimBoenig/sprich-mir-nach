# Extras: Das Spiel kennt dich, Andenken-Album

Bereich `src/extras/` (Modul-ID `extras`, Priorität 70). Hängt sich nur über Bus-Ereignisse und Services an und ändert keine Datei der anderen Bereiche. Alle Texte gibt es auf Deutsch und Englisch in `src/extras/lines.ts` und nicht in `story-lines.json`.

## Das Spiel kennt dich („Woher weiß er das?“)
Der Nachhall sagt Dinge, die der Spieler nicht erwartet. Alles stammt aus lokal verfügbaren Daten, nichts wird gesendet.
- **Uhrzeit:** 45 s nach Beginn von Akt 2 ein Satz zur echten Uhrzeit (Nacht, Morgen oder Tag).
- **Fakten** (`facts.ts`): ab Akt 2 alle 2,5 bis 4,5 Minuten einer, höchstens 7 pro Durchgang, jeder nur einmal, nur beim ruhigen Gehen: Ziel ohne Sinnesaufgabe und Regel, keine Horror-Mechanik, seit 3 s keine Story-Zeile. Reihenfolge: kein Internet, Kopfhörer (mit Markenname aus dem Gerätenamen, z. B. „AirPods Pro“), Lächeln nur in Akt 1, Akku unter 35 %, zweiter Bildschirm, letzter Besuch („gestern um 1:05 Uhr“), Augen-zu-Sekunden, Blinzeln, Wegschauen, Sitzdauer ohne Aufstehen, Wochentag, Ladekabel.
- **Alt-Tab:** War das Fenster in Akt 2 bis 4 länger als 4 s weg, sagt der Nachhall die Sekunden (höchstens 3 Mal, +2 % `give.left`).
- **Mitten im Spiel geschlossen:** Beim Weiterspielen sagt er, wie lange es „dunkel“ war. Der Titel flackert dann „DU BIST GEGANGEN. ICH NICHT.“
- **Neuer Durchgang nach einem Ende:** In Akt 1 flüstert er etwas, das zum letzten Ende passt.
- **Eigene Stimme:** In Akt 3 und 4 kommt bis zu 3 Mal eine Aufnahme des Spielers geflüstert von hinten.
- **Titel:** oben rechts „ZULETZT <Datum>“ im Videokassetten-Stil.

Dauerhaft über alle Durchgänge (`localStorage` `sprich.meta.v1`, `meta.ts`): Enden, letztes Ende, Zahl der Durchgänge, letzte Spielzeit, Abbruch. Nur Zahlen und Buchstaben.

## Andenken-Album
In Schreckmomenten (`horror:event` shock, lockdown, Blindphase mit geschlossenen Augen, `horror:scare`, `sensor:scream`) ein Webcam-Standbild, plus ein „Vorher“-Bild in Akt 1. Mindestens 15 s Abstand, nur mit echter Kamera, sichtbarem Gesicht und ohne Streamer-Modus. Bilder liegen nur im Arbeitsspeicher. Beim Ende (`story:ending`) erscheint über dem Abspann ein Album mit bis zu 9 Fotos. „Album speichern“ lädt ein PNG herunter.

## Messwerte für die Statistik
`stats.ts` zählt pro Durchgang: `blinks`, `eyesClosedSec`, `lookAways`, `smilesAct1`, `smilesLater`, `screams`, `loudestDb`, `tabOuts`, `awaySec`, `leftSeat`, `maxFaces`, `playSec`, `startedAt`. Gespeichert im Spielstand unter `modules.extras.stats`.
- Ereignis `extras:stats` `{ stats, ending }` beim Ende, vor dem Abspann.
- Service `playerStats.snapshot()` jederzeit.

## Prüfen
`?debug=1` gibt `window.__extras` (`meta`, `keepsake`, `stats()`, `fact()`, `album()`, `say(key)`). Tests: `tests/extras.test.ts`.

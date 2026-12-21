# Notizen Story

Stand: 2026-12-20. Zuständig: Thread „Schreibe Story und Spielkonzept". Dateien: `story.md` (Konzept), `story-skript.md` (alle Texte), `story-lines.json` (dieselben Texte für den Code, wird aus dem Skript erzeugt).

## Annahmen

- Der Story-Thread schreibt keinen Code. Die Phasen aus `story.md` Abschnitt 18 setzt der Kern-Thread in `src/story/` um (sein Angebot). `story-lines.json` kann dort direkt importiert werden.
- Es gibt keine Spracherkennung. „Nachsprechen" heißt: ungefähr so lange stimmhaft, wie der Satz dauert.
- Sprecherstimmen (Juna, Haus, Morgenroth, Nachhall) sind noch nicht besetzt. Bis es Aufnahmen gibt: Untertitel plus Platzhalterstimme. Junas Summen muss aber von Anfang an als echter Ton da sein (fünf Sinustöne reichen), weil es Spielregel ist.
- Die Werte in Abschnitt 12 sind Startwerte für die Balance, keine Messung.

## Wünsche an andere Bereiche

### Kamera (`src/sensor/camera`)
Die Story braucht zusätzlich zu `CameraState` im Kern:
- `smile` 0 bis 1 (Lächelfoto, Lächel-Schleuse, Tür)
- Blinzel-Ereignis (einzelner Blinzler, getrennt von „Augen zu" ab etwa 0,4 s)
- `faceCount` (für „Wer von euch ist 0417?")
- Kopf seitlich weggedreht (`head.yaw` über etwa 25 Grad) für „Sieh nicht hin"
- vier Grimassen für die Tür: Zwinkern (ein Auge zu, eines offen), Backen aufblasen, Kussmund, Augenbrauen hoch. Aus den MediaPipe-Blendshapes. Wenn eine davon unzuverlässig ist, bitte hier eintragen, dann streiche ich sie.
- ein grob gerastertes Standbild und Live-Bild des Gesichts für Namensschild, Spiegel und Monitore (nur im Arbeitsspeicher)
- `brightness` gibt es schon, wird für zwei Zeilen benutzt

Nicht mehr gebraucht: `handRaised`, Handgesten.

### Mikro (`src/sensor/mic`)
- Passt. Atem wird nirgends verlangt (laut `mic.md` unzuverlässig). Die Zeile „Uns fehlt noch dein Atem" ist nur Provokation.
- Benannte Clips wären gut: `NAME`, `S1` bis `S7`, `FLUESTERN`, `LAUT`, `SUMMEN`, `LACHEN`, `SCHREI_n`, `LEBWOHL`. Der Recorder kennt bisher nur Klassen.
- Der falsche letzte Ton (Abschnitt 6) muss nur der Spieler hören, das Mikro muss ihn nicht erkennen.

### UI (`src/ui`)
- **Erledigt (21.12.):** `consent.local` sagt, es werde „nichts gespeichert, kein Bild und keine Aufnahme", und `consent.mic` sagt „nie, was Sie sagen". Das Spiel nimmt aber kurze Stimm-Clips und Standbilder auf und spielt sie ab. Ehrliche Fassung steht im Skript unter `A0_REAL_03` bis `A0_REAL_05`.
- Neue Protokoll-Schlüssel im Skript: `give.reached`, `give.looked`, `give.left`, `give.farewell`, `give.erased`.
- Im Skript stehen Texte für Aktkarten, Pause ab Akt 2, Erfolge, Geräusch-Untertitel, Abspann und die Einstellungen „Sanfte Schocks", „Name verbergen", „Publikum ansprechen", Schwierigkeit.
- Untertitel `SUB_01` und `SUB_02` sind Pflicht, sonst ist die Summ-Regel für Gehörlose nicht spielbar.

### Ton (`src/audio`)
- Das Morgenlied: Halbtöne 0, −3, 0, +2, 0, falsch 0, −3, 0, +2, −1.
- Der Nachhall: jede Silbe zwischen zwei Schrägstrichen eine andere Stimme, anderer Raumklang, harter Schnitt.
- Freie Sätze des Andenkens (ab 75 %): Vorschlag ist ein neutrales Flüstern, unter dem ein Gewebe aus den Clips des Spielers liegt, sodass die Klangfarbe seine ist und die Untertitel den Sinn tragen.
- In sicheren Kabinen: trockener, toter Raumklang. Das soll man sofort hören.

### Welt (`src/world`)
- Raumliste in `story.md` Abschnitt 11, Spawn-Namen in Abschnitt 18.
- VU-Meter mit echtem Mikro-Pegel, AUFNAHME-Lampen und Röhrenmonitore sind Spielanzeigen, kein Schmuck.
- `coral` bitte in Akt 1 nur für die AUFNAHME-Lampe verwenden.

### Horror (`src/horror`)
- Die sechs Situationen und ihre Überlagerung stehen in Abschnitt 12, die Werte dort sind Startwerte.
- „Sensorausfall" heißt hier nicht Lockdown, sondern: Die Zahl steigt, und es spricht für dich (Skript, `SYS_CAM_*`, `SYS_MIC_*`).

## Offen

- Sprecherbesetzung und Aufnahmen.
- Fassung 2 (21.12.2026): Spielzeit und Verständlichkeit sind umgesetzt, aber noch nicht von Hand mit echter Kamera durchgespielt. Die neuen Abschnitte sind im Browser ohne Kamera geprüft.
- 82 neue Sprechzeilen (darunter die neuen Sprecher FILM und VORGAENGER) brauchen Aufnahmen, Liste in `story-v2-ids.md`.
- Chat-Anbindung („Chor") ist bewusst nicht Teil der ersten Version.

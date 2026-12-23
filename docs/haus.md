# Das Haus spricht nach (`src/haus`)

Anlass: Tim, 22.12.2026: „Ich finde generell, dass das Haus nicht scary ist, wenn es so gruselig sein soll.“ Befund: Nachts war es dasselbe Haus wie am Tag, nur dunkler. Alles symmetrisch, alles an seinem Platz, der Gang sah bei jedem Durchgang gleich aus. Mehr Dunkelheit oder mehr Gestalten ändern daran nichts, es fehlte das Falsche am Haus selbst.

Leitgedanke: Das Haus ist eine Kopie seiner selbst, und Kopien haben Fehler. An sieben Stellen ist **niemand** da, nur das Haus stimmt nicht.

## Regeln

- Jede Stelle gibt es genau einmal. Keine wiederholen, keine als zufälligen Spuk verwenden. Wer mehr will, erfindet eine neue.
- Keine Stelle hält die Geschichte auf, kostet Vollständigkeit oder verlangt etwas. Kein neuer Text außer auf der Wand.
- Große Veränderungen geschehen ungesehen oder im Dunkeln. Der Weg bleibt immer erkennbar und frei.
- Jede Stelle räumt in `ende()` alles auf, auch mittendrin (Abschnittswechsel, Neuladen). `tests/haus.test.ts` vergleicht den Zustand davor und danach.
- Akt 1 und der falsche Morgen (act4.morning, Verfall 0) bleiben heil: Das ist der Kontrast.
- Zahl der Lichter bleibt gleich. Leuchtendes hier sind Flächen, keine Lampen.

## Die Stellen

| Abschnitt | Stelle | Ablauf |
|---|---|---|
| act2.foley | Licht unter der Tür | Unter der Tür zur Regie brennt Licht, zwei Füße stehen davor. Kommt man näher, treten sie weg, das Licht geht aus, einmal bewegt sich die Klinke. |
| act2.darkroom, act2.phone | Tapete hinter dem Glas | Hinter Glastür und Fenstern von Empfang und Wartezimmer ist keine Straße mehr, nur noch die Kreistapete des Sonnengangs, die sonst nirgends hängt. Bis zum Telefon. |
| act3.lures | Die Tapete sieht hin | Muster im Gang öffnen sich zu Augen, aber nur außerhalb des Lichtkegels. Sie folgen dem Spieler und schließen sich im Licht. Vor dem Schneideraum gehen alle auf einmal zu. |
| act3.slides | Schatten ohne Körper | Im Hinterhaus läuft ein Schatten vor dem Spieler her. Bleibt der stehen, macht er zwei Schritte zu viel und dreht sich um. Er geht durch die Lagertür. |
| act3.show (Flucht) | Der Empfang steht kopf | Möbel an der Decke, Lampen am Boden, Boden und Decke vertauscht. Die Möbel sperren nicht. Zurück, sobald der Raum nicht mehr im Bild ist. |
| act3.plan | Etwas in der Wand | Gesicht und Hände drücken von hinten gegen die Tapete, folgen dem Spieler ein Stück und ziehen sich zurück. In Akt 4 ist die Tapete genau dort heruntergerissen. |
| act3.blackout | Der Gang ist länger | Nach dem Stromausfall hört der Gang nicht auf. Ganz hinten dieselbe orange Tür, darunter Licht. Kurz vor dem Lager ein Schlag, eine halbe Sekunde finster, und die Wand steht wieder da. |

Dazu dauerhaft die Requisite `tapetenbahn` (Orte in `levels/einrichtung.ts`, `muster` ist die Tapete des Raums): Ab dem Verfall `ab` hängt eine Bahn herunter, dahinter stehen Größenmarken mit Nummern, Striche, „Hier war meine Tür.“ Sie wechselt nie, solange jemand hinsieht.

## Aufbau

- `stellen.ts`: Ablauf je Stelle, `STELLEN` ordnet sie den Abschnitten zu. `start(umwelt)` gibt `update`, `ende` und wahlweise `cue` zurück.
- `muster.ts`: wo die Muster der Tapete sitzen. Rechnet dieselbe Wellung wie `uSbPatternWarp` in `style/materials.ts`. Wer Maßstab, Lage der Motive oder Rauschen dort ändert, ändert es hier mit.
- `index.ts`: Modul, startet und beendet. Ein Fehler in einer Stelle lässt nur diese ausfallen.
- `src/world/props/haus.ts`: Aussehen (`lichtspalt`, `tapetenwand`, `tapetenaugen`, `wandschatten`, `wandrelief`, `tapetenbahn`). `gangverlaengerung` steht in `src/world/props/flure.ts`, weil sie dieselben Ringe, Läufer und Linien wie der echte Gang braucht.
- Ereignisse: `haus:stelle` {id, an}, `dread:rest` {seconds} (src/dread zeigt so lange nichts). Debug: `__haus.aktiv()`.

Der lange Gang baut den Raum nicht neu: Nordwand, Sockel und Leisten dieser Seite und die Tür `tuer_abgleich` werden nur nicht gezeichnet, die Kollision bleibt. Deshalb muss er zu sein, bevor der Spieler dort ankommt (`GANG_ZU`).

Ungeprüft: Bildrate auf echter Grafikkarte, Klang, Wirkung mit echter Kamera.

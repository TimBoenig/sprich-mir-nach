# Das Haus (src/dread)

Alles Unheimliche **zwischen** den Situationen der Story. Die Situationen selbst (Augen zu, Lauschen, Blinzel-Raum …) gehören `src/horror`. Dieses Modul sorgt dafür, dass man sich auch auf dem Weg dorthin nie sicher fühlt. Kein Text, also nichts zu übersetzen.

Stand: gebaut auf der Testversion, `tests/dread.test.ts` (10 Tests) grün. Im Browser ohne Grafikkarte geprüft (`?debug=1&mock=1&phase=act3.light`, Konsole `__dread.fire('watcher')`). **Nicht von Hand durchgespielt, nicht mit echter Kamera und nicht nach Gehör geprüft**: Abstände und Häufigkeit sind Startwerte.

## Was der Spieler erlebt

| Stufe | Was | Ab Akt |
|---|---|---|
| Kleinigkeit | Stühle, Hocker, Schuhe, Scheinwerfer stehen zu dir gedreht, wenn du wieder hinsiehst | 1 (spät, höchstens 3) |
| Kleinigkeit | Figuren im Raum drehen den Kopf zu dir, aber nur solange du sie nicht im Bild hast | 1 einmalig, ab 2 immer |
| Kleinigkeit | Ein Möbelstück steht ein Stück näher; eine Tür hinter dir steht einen Spalt offen; Licht flackert | 2 |
| Zeichen | Klopfen von einer Tür (ab Akt 3 rüttelt sie danach), Schritte hinter dir, die stehen bleiben, wenn du stehen bleibst, ferne Tür schlägt zu, Kratzen in der Wand | 2 bzw. 3 |
| Erscheinung | **Die Gestalt**: steht weit hinten im Raum, hinter deinem Rücken aufgestellt. Wenn du sie siehst, sackt der Ton weg. Nach einem Moment, beim nächsten Blinzeln (Webcam) oder wenn du näher gehst, ist sie mit einem Bandriss weg. Ab Akt 3 atmet es danach manchmal direkt hinter dir. | 2 |
| Erscheinung | **Der Ausfall**: Taschenlampe stottert und ist 3 bis 4 Sekunden aus, Schritte kommen von vorn näher. Wenn das Licht wiederkommt, steht jemand im Kegel (Akt 2: vier Meter weg und still, ab Akt 3: zwei Meter und mit Schlag). Ein Wimpernschlag später ist er weg. | 2, nur im Dunkeln |

Dazu drei Reaktionen auf Mikro und Webcam (ab Akt 2):

- **Wer spricht, bekommt Antwort.** Nach ein paar gesprochenen Worten klopft es zweimal von der nächsten Tür, ab Akt 3 flüstert es manchmal hinterher.
- **Wer am echten Bildschirm vorbeisieht** (oder die Augen länger schließt), findet beim Zurücksehen etwas im Bild verändert. Ab Akt 3 steht dann manchmal die Gestalt mitten im Raum.
- **Wer im Dunkeln stehen bleibt**, dem rückt die Dunkelheit langsam näher (weicht bei Bewegung sofort), und nach etwa elf Sekunden atmet jemand hinter ihm. Ab Akt 3 steht dort manchmal wirklich jemand, wenn man sich umdreht.

## Takt (`planner.ts`, reine Logik)

- Drei Stufen mit eigenen Uhren je Akt (Tabelle `PLAN`). Erscheinungen haben ein Budget: 3 / 4 / 5 in Akt 2 / 3 / 4.
- Nie in einer Situation, nie wenn die Story den Spieler festhält, nie in sicheren Kabinen (Raum-Tag `sicher`), 8 Sekunden Schonfrist nach jedem Abschnittswechsel.
- Nach einer Erscheinung 30 Sekunden Ruhe, nach einem Schock der Regie (`horror:scare`) 25 Sekunden.
- Nie zweimal dasselbe hintereinander. Was im Raum nicht geht (keine Möbel, kein Platz für die Gestalt), wird nicht gewählt und nicht aufs Budget gezählt.
- Akt 1 bleibt fröhlich: frühestens nach drei Minuten, höchstens drei Kleinigkeiten, kein Ton, keine Erscheinung.

## Einstellungen

- `softShocks`: Gestalt bleibt weiter weg und länger stehen, kein Schlag, kein Auftauchen direkt hinter dem Spieler.
- `reduceFlashes`: kein Lichtflackern, der Ausfall blendet weich ab statt zu stottern.

## Andocken

- Modul-ID `dread`, Priorität 55. Braucht den Dienst `worldStage` (`{ world, style }`), den `src/world/index.ts` bereitstellt. Das ist die einzige Änderung außerhalb von `src/dread`.
- Die Gestalt ist eine Requisite vom Typ `rohling` mit der ID `dread_gestalt`.
- `style.fx.setDarkness` gehört diesem Modul (Ausfall und heranrückende Dunkelheit). Wer es sonst braucht, bitte abstimmen.
- Meldet jeden Spuk als `dread:haunt { id }` auf dem Bus (für Erfolge und Statistik).
- Entwickler: mit `?debug=1` gibt es `__dread.fire(id)` und `__dread.state()` in der Konsole.

## Offen

- Sichtlinie: Die Gestalt wird nach Sichtkegel gestellt, nicht nach Verdeckung durch Möbel.
- Im Treppenhaus (Stufen) erscheint keine Gestalt.
- Schritte hinter dem Spieler brauchen laufenden Ton; im stummen Browser-Test nicht geprüft.

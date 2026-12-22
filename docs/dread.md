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
| Zeichen | **Deine Worte**: ein Satz, den du vor einer Weile wirklich gesagt hast, kommt gedämpft aus dem Nebenraum zurück (nur mit echtem Mikro, nur aus dem Arbeitsspeicher) | 3 |
| Zeichen | **Gleicher Atem**: ein Atem hinter dir, der stockt, sobald du blinzelst oder die Augen schließt | 3 |
| Erscheinung | **In der Tür**: Die Tür, durch die du gekommen bist, steht offen, und jemand steht darin. Ein Moment, dann fällt sie zu. | 2 |
| Erscheinung | **Der Kreis**: Licht aus, nackte Schritte gehen einmal um dich herum. Bleibst du still, sind danach nur die Möbel gedreht. Machst du ein Geräusch, bleiben sie dort stehen, und wenn das Licht kommt, steht jemand da. | 3, nur im Dunkeln |
| Erscheinung | **Der Ausfall**: Taschenlampe stottert und ist 3 bis 4 Sekunden aus, Schritte kommen von vorn näher. Wenn das Licht wiederkommt, steht jemand im Kegel (Akt 2: vier Meter weg und still, ab Akt 3: zwei Meter und mit Schlag). Ein Wimpernschlag später ist er weg. | 2, nur im Dunkeln |

Dazu drei Reaktionen auf Mikro und Webcam (ab Akt 2):

- **Wer spricht, bekommt Antwort.** Nach ein paar gesprochenen Worten klopft es zweimal von der nächsten Tür, ab Akt 3 flüstert es manchmal hinterher.
- **Wer am echten Bildschirm vorbeisieht** (oder die Augen länger schließt), findet beim Zurücksehen etwas im Bild verändert. Ab Akt 3 steht dann manchmal die Gestalt mitten im Raum.
- **Wer im Dunkeln stehen bleibt**, dem rückt die Dunkelheit langsam näher (weicht bei Bewegung sofort), und nach etwa elf Sekunden atmet jemand hinter ihm. Ab Akt 3 steht dort manchmal wirklich jemand, wenn man sich umdreht.

**Das blasse Andenken** (`pale`, ab Akt 3 und erst nach Junas Erklärung in Stimmkabine 2, Flag `mappe_geprueft`): die einzige Erscheinung, die etwas kostet. Wer es länger als 0,9 s ansieht, gibt 1,5 % je Sekunde, und es kommt in Schritten näher. Vier Sekunden wegsehen (Maus, echter Kopf oder Augen zu), und es ist weg. Erreicht es den Spieler: Schreck und +7 %.

## Figuren mit eigenem Verhalten (`wesen.ts`, 22.12.)

Hier wird nur der Ort in kleinen Schritten versetzt, Gang und Übergänge macht der Körper selbst (`docs/figuren.md`, Bewegung). Immer nur eine Figur zugleich, Requisite `dread_wesen`. Solange sie da ist, schweigt der Rest des Moduls.

| Id | Was | Ab Akt | Preis |
|---|---|---|---|
| `follower` | **Der Nachgänger** geht einem auf der eigenen Spur nach, durch Türen und Räume, aber nur ungesehen. Hinsehen hält ihn an, ein Lidschlag ist ein Schritt, langes Ansehen (2,6 bis 4,6 s) vertreibt ihn. Geschlossene Türen halten ihn auf, er klopft und öffnet. Ist er da, atmet er erst: Wer sich dann umdreht, erschrickt nur. | 2 | Berührung: in Akt 2 nur Schreck, ab Akt 3 +4 % |
| `peek` | **Um die Ecke:** Jemand sieht um den Türrahmen und zieht sich ruckend zurück, sobald man ihn bemerkt. Dahinter ist niemand. | 2 | |
| `corner` | **Die Kauernde** sitzt mit dem Rücken zum Raum in der Ecke. Kommt man näher als 2,7 m, dreht sich nur der Kopf nach hinten. | 2 | |
| `mimic` | **Der Nachahmer** spiegelt mit einem Drittel Sekunde Verzug jeden Schritt, jedes Ducken und mit Kamera die Kopfneigung. Dann tut er etwas, das man nicht getan hat. | 3 | |
| `skitter` | **Auf allen vieren:** Das Licht setzt kurz aus, etwas läuft quer durch den Kegel oder (nicht mit `softShocks`) direkt auf den Spieler zu. Vor der Berührung ist es dunkel und weg. | 3, nur im Dunkeln | |
| `ceiling` | **Unter der Decke:** Das Knarren kommt von oben. Sieht man hin, hängt dort jemand und läuft an der Decke davon. | 3 | |

Merksatz zum blassen Andenken: Das dunkle muss man ansehen, das blasse darf man nicht ansehen.

- `nachgaenger.ts`: Regeln und Spur des Nachgängers als reine Logik, Werte je Akt in `NACHGAENGER`. Wer normal weitergeht, wird nie eingeholt (Test).
- `sicht.ts`: Sichtlinie gegen die Quader der Kollision. Gilt jetzt auch für die Gestalt und das blasse Andenken: Hinter Wand oder Schrank zählt nichts als gesehen.
- Der Taktgeber zieht Erscheinungen vor, die noch nicht dran waren.
- Tests: `tests/dread.wesen.test.ts`. Konsole: `__dread.fire('follower')`, `__dread.state().where`.

## Szenen, die das Modul zeigt

- **Nahbild** (`closeup.ts`): In Augen-zu-Phasen und bei der Inventur steht die Gestalt wirklich dort, wo die Schritte zu hören sind (`horror:event` `entity` mit `<id>_unseen`, Winkel und Abstand). Zuschauer sehen sie. Wer die Augen zu früh öffnet (`lunge`), hat sie für 0,9 s direkt vor sich.
- **Überwachungsbild** (`cctv.ts`, Dienst `cctv`): Ein Monitor zeigt den aktuellen Raum von der Decke, zwei Bilder pro Sekunde. Wo der Spieler steht, steht eine Schlafende. Die Figuren sind nur während der Aufnahme sichtbar, im Raum ist nie jemand. Aufruf aus der Story: `src/story/extras/night.ts`.
- `story:cue` `situation.on[:name]` / `situation.off[:name]`: Eine Story-Szene will Ruhe, solange gibt es keine Vorfälle und keine Zwischenrufe.

## Takt (`planner.ts`, reine Logik)

- Drei Stufen mit eigenen Uhren je Akt (Tabelle `PLAN`). Erscheinungen haben ein Budget: 7 / 12 / 11 in Akt 2 / 3 / 4.
- Nie in einer Situation, nie wenn die Story den Spieler festhält, nie in sicheren Kabinen (Raum-Tag `sicher`), 8 Sekunden Schonfrist nach jedem Abschnittswechsel.
- Nach einer Erscheinung 30 Sekunden Ruhe, nach einem Schock der Regie (`horror:scare`) 25 Sekunden.
- In Situationen und Gesprächen laufen die Uhren halb so schnell weiter, aber nur bis zwölf Sekunden vor die Auslösung. Vorher standen sie ganz, dadurch kam im Durchlauf des Testspielers nur etwa eine Erscheinung je zehn Minuten.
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

- Im Treppenhaus (Stufen) und auf Podesten erscheint keine Gestalt, der Nachgänger gibt dort auf.
- Schritte hinter dem Spieler brauchen laufenden Ton; im stummen Browser-Test nicht geprüft.

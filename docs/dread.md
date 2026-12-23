# Das Haus (src/dread)

Alles Unheimliche **zwischen** den Situationen der Story. Die Situationen selbst (Augen zu, Lauschen, Blinzel-Raum …) gehören `src/horror`. Dieses Modul sorgt dafür, dass man sich auch auf dem Weg dorthin nie sicher fühlt. Kein Text, also nichts zu übersetzen.

**Seit 23.12. gilt: wenige, die man behält.** Vorher kamen bis zu 35 zufällige Erscheinungen je Durchgang, viele nach demselben Muster („Licht aus, dann steht jemand da“). Jetzt gibt es eine feste Liste von höchstens 13 Auftritten, jeder an seiner Stelle. Gestrichen: Die Gestalt am Raumende, In der Tür, Der Ausfall, Der Kreis, die Pflicht-Erscheinung in finsteren Räumen und die Gestalt hinter dem Rücken.

## Was der Spieler erlebt

| Stufe | Was | Ab Akt |
|---|---|---|
| Kleinigkeit | Stühle, Hocker, Schuhe, Scheinwerfer stehen zu dir gedreht, wenn du wieder hinsiehst | 1 (spät, höchstens 2) |
| Kleinigkeit | Figuren im Raum drehen den Kopf zu dir, aber nur solange du sie nicht im Bild hast | 1 einmalig, ab 2 immer |
| Kleinigkeit | Ein Möbelstück steht ein Stück näher; eine Tür hinter dir steht einen Spalt offen; Licht flackert | 2 |
| Zeichen | Klopfen von einer Tür (ab Akt 3 rüttelt sie danach), Schritte hinter dir, die stehen bleiben, wenn du stehen bleibst, ferne Tür schlägt zu, Kratzen in der Wand | 2 bzw. 3 |
| Zeichen | **Deine Worte**: ein Satz, den du vor einer Weile wirklich gesagt hast, kommt gedämpft aus dem Nebenraum zurück (nur mit echtem Mikro, nur aus dem Arbeitsspeicher) | 3, einmal im Spiel |
| Zeichen | **Gleicher Atem**: ein Atem hinter dir, der stockt, sobald du blinzelst oder die Augen schließt | 3, einmal im Spiel |

Dazu drei Reaktionen auf Mikro und Webcam (ab Akt 2):

- **Wer spricht, bekommt Antwort.** Nach ein paar gesprochenen Worten klopft es zweimal von der nächsten Tür, ab Akt 3 flüstert es manchmal hinterher.
- **Wer am echten Bildschirm vorbeisieht** (oder die Augen länger schließt), findet beim Zurücksehen etwas im Bild verändert.
- **Wer im Dunkeln stehen bleibt**, dem rückt die Dunkelheit langsam näher (weicht bei Bewegung sofort), und nach etwa elf Sekunden atmet jemand hinter ihm. Zu sehen ist nie jemand.

**Das blasse Andenken** (`pale`, ab Akt 3 und erst nach Junas Erklärung in Stimmkabine 2, Flag `mappe_geprueft`): die einzige Erscheinung, die etwas kostet. Wer es länger als 0,9 s ansieht, gibt 1,5 % je Sekunde, und es kommt in Schritten näher. Vier Sekunden wegsehen (Maus, echter Kopf oder Augen zu), und es ist weg. Erreicht es den Spieler: Schreck und +7 %.

## Die Kopie: der rote Faden (`kopie.ts`, 23.12. abends)

Sie ist kein Wesen des Hauses. Jeder Auftritt kommt einmal und zeigt, was sie seit dem letzten gelernt hat. Vier davon haben beliebige Figuren ersetzt (die Ecke in Akt 2, den Nachahmer, den Nachsprecher, jemanden im Rücken), es sind also nicht mehr geworden.

| Wann | Auftritt | Was sie jetzt kann | Wo |
|---|---|---|---|
| Akt 1, Schluss | Das Spiegelbild lächelt weiter | lächeln | Story, `act1.mirror` |
| Akt 2, `blanks` bis `foley` | `kopie_augen`: zwei Punkte weit hinten im Taschenlicht. Nach knapp zwei Sekunden gehen sie aus, und wer hingeht, findet niemanden. Kein Ton, kein Schreck. Man darf es übersehen. | sehen | `kopie.ts` |
| Akt 3, `tv` | Sie sitzt auf dem Sofa neben einem, mit denselben geschlossenen Augen wie eben im toten Fernseher | da sein | Story, `sofaPlatz` in `extras/util.ts` |
| Akt 3, `lures` bis `fakejuna` | `kopie_gang`: Sie macht jeden Schritt nach wie ein Spiegel. Dann dreht sie sich um, geht allein davon und sieht über die Schulter zurück. | gehen | `kopie.ts` |
| Akt 3, `decoy` bis `boiler` | `pale`: das blasse Andenken, siehe oben. Das einzige Mal, dass Hinsehen kostet. | sich den Blick holen | `index.ts` |
| Akt 3 | Neben einem im Stromausfall, Bett 0417, der Anruf zu Hause, der Gang, der Spiegel | fragen, lügen | Story |
| Akt 4, `memory` und `archive` | `kopie_worte`: Sie sagt mit der eigenen Stimme des Spielers, was er sagt, und kommt mit jedem Satz näher (`nachsprecher.ts`). Wer 6,5 s schweigt, wird sie los. | sprechen | `kopie.ts` |
| Akt 4, `return` | `kopie_tuer`: Die Lampe setzt aus, und sie steht an der Tür, durch die man muss, und hält sie einem auf. Geht man hindurch, schließt sie ab, und dann kommen Schritte nach. | Gastgeber sein | `kopie.ts` |
| danach | Lichtstudio, Verfolgung, Ausgangstür | du sein | Story |

- Diese Zeilen haben in `AUFTRITTE` das Zeichen `faden`: Sie sind vor allen anderen an der Reihe und warten nach ihnen nur 50 statt 90 Sekunden.
- `kopie_tuer` hängt an einer bestimmten Stelle, deshalb bittet die Story darum: `ctx.bus.emit('dread:wunsch', { id })`. Er kommt bei der ersten Gelegenheit im selben Abschnitt, ohne auf Pausen zu warten, und nur, wenn er noch nicht da war. Sie hält nur die Tür auf, durch die der Weg zum laufenden Ziel führt (`waypoint`).
- Wegsehen wird sie jedes Mal los. Außer `pale` kostet keiner etwas.
- Requisite `dread_kopie`. Ab 50 % trägt sie das Webcam-Gesicht (`updateKopie` in `GameWorld.ts`). Die zwei Punkte sind winzige Kugeln an den Augen (`setLeuchten` in `zubehoer.ts`), keine Lichter. Im Lichtstudio (`act4.erase`) leuchten sie ab 2,6 m wieder, solange die Kamera frei ist: So sieht man sie kommen, und mit der Hand vor der Kamera gehen sie aus.
- Ansehen: `node tools/playtest/spuk.mjs kopie_tuer sonnengang --dark --at 1.5,1.5,180 --ziel zone.blanks --turn 0.6 --near 1.7 --times 2,3.4 --phase act4.return`. Tests: `tests/dread.kopie.test.ts`.

## Figuren mit eigenem Verhalten (`wesen.ts`, 22.12.)

Hier wird nur der Ort in kleinen Schritten versetzt, Gang und Übergänge macht der Körper selbst (`docs/figuren.md`, Bewegung). Immer nur eine Figur zugleich, Requisite `dread_wesen`. Solange sie da ist, schweigt der Rest des Moduls.

| Id | Was | Ab Akt | Preis |
|---|---|---|---|
| `follower` | **Der Nachgänger** geht einem auf der eigenen Spur nach, durch Türen und Räume, aber nur ungesehen. Hinsehen hält ihn an, ein Lidschlag ist ein Schritt, langes Ansehen (2,6 bis 4,6 s) vertreibt ihn. Geschlossene Türen halten ihn auf, er klopft und öffnet. Ist er da, atmet er erst: Wer sich dann umdreht, erschrickt nur. | 2 | Berührung: in Akt 2 nur Schreck, ab Akt 3 +4 % |
| `peek` | **Um die Ecke:** Jemand sieht um den Türrahmen und zieht sich ruckend zurück, sobald man ihn bemerkt. Dahinter ist niemand. | 2 | |
| `corner` | **Die Kauernde** sitzt mit dem Rücken zum Raum in der Ecke. Kommt man näher als 2,7 m, dreht sich nur der Kopf nach hinten. | 2 | |
| `skitter` | **Auf allen vieren:** Das Licht setzt kurz aus, etwas läuft quer durch den Kegel oder (nicht mit `softShocks`) direkt auf den Spieler zu. Vor der Berührung ist es dunkel und weg. | 3, nur im Dunkeln | |
| `ceiling` | **Unter der Decke:** Das Knarren kommt von oben. Sieht man hin, hängt dort jemand und läuft an der Decke davon. | 3 | |

Merksatz zum blassen Andenken: Das dunkle muss man ansehen, das blasse darf man nicht ansehen.

- Jede hat einen eigenen Körper (`KOERPER` in `wesen.ts`, Aussehen in `docs/figuren.md`, „Die Erscheinungen“): Nachgänger = Pförtner mit Türgesicht, Um die Ecke = Mann aus der Tapete, auf allen vieren und unter der Decke = Kameramann.
- `nachgaenger.ts`: Regeln und Spur des Nachgängers als reine Logik, Werte je Akt in `NACHGAENGER`. Wer normal weitergeht, wird nie eingeholt (Test).
- `sicht.ts`: Sichtlinie gegen die Quader der Kollision. Gilt jetzt auch für die Gestalt und das blasse Andenken: Hinter Wand oder Schrank zählt nichts als gesehen.
- Tests: `tests/dread.wesen.test.ts`. Konsole: `__dread.fire('follower')`, `__dread.state().where`.

## Besuch, der auf den Spieler antwortet (`besuch.ts`, 22.12. abends)

Tims Wunsch: gruseliger, von 6 auf 8 von 10. Diese Erscheinungen benutzen, was der Spieler schon kennt oder gerade tut. Requisiten `dread_besuch…`, werden danach ganz abgebaut.

| Id | Was | Ab Akt |
|---|---|---|
| `gast_leer` | **Der Gast:** Der Mann im braunen Anzug, der in Akt 1 auf den Ruf des Spielers winkt (`story/extras/gaeste.ts`), winkt wieder, jetzt leer. Erst aus sieben Metern, dann fünf, dann dreieinhalb. Ab dem zweiten Mal wird es kurz dunkel, und er winkt direkt vor einem. Kommt zweimal: Ende Akt 2 und in Akt 4. | 2 |
| `lockvogel` | **Der Lockvogel:** Vorn geht langsam eine Tür auf, dahinter ist niemand. Dann atmet es im Rücken. Wer sich umdreht, sieht ihm ins Gesicht. Wer nicht, hört nur die Tür zuschlagen. | 2 |
| `versammlung` | **Die Versammlung:** Die Lampe setzt aus. Danach stehen drei bis fünf Leute im Halbkreis im Licht. Sie setzt noch einmal aus, und alle sind auf zwei Meter heran. | 3, nur im Dunkeln |

Dazu zwei Regelbrüche:

- **Der Nachgänger rennt** (`breaksRule` in `wesen.ts`, einmal, Akt 4): Bis dahin hält Ansehen ihn an. Einmal lächelt er nur und rennt los. Kostet nichts.
- **Gesicht am Bildschirm** (`away:face`, einmal im ganzen Spiel, ab Akt 3): Wer länger als 1,3 s am echten Bildschirm vorbeisieht oder die Augen schließt, hat beim Zurücksehen jemanden direkt vor sich.

Nichts davon kostet Prozente. Mit `softShocks` stehen alle weiter weg, die zweite Stufe der Versammlung, das Rennen und das Gesicht am Bildschirm entfallen.

**Ansehen:** `node tools/playtest/spuk.mjs lockvogel sonnengang --at 1.5,6,0 --times 2,4.3 --turn 4` macht Bilder einer einzelnen Erscheinung. Kopf der Datei erklärt die Zusätze. Der Testspieler nennt in seiner Ausgabe, welcher Spuk wie oft kam.

Tests: `tests/dread.besuch.test.ts`.

## Szenen, die das Modul zeigt

- **Nahbild** (`closeup.ts`): In Augen-zu-Phasen und bei der Inventur steht die Gestalt wirklich dort, wo die Schritte zu hören sind (`horror:event` `entity` mit `<id>_unseen`, Winkel und Abstand). Zuschauer sehen sie. Wer die Augen zu früh öffnet (`lunge`), hat sie für 0,9 s direkt vor sich.
- **Überwachungsbild** (`cctv.ts`, Dienst `cctv`): Ein Monitor zeigt den aktuellen Raum von der Decke, zwei Bilder pro Sekunde. Wo der Spieler steht, steht eine Schlafende. Die Figuren sind nur während der Aufnahme sichtbar, im Raum ist nie jemand. Aufruf aus der Story: `src/story/extras/night.ts`.
- **Filmbild** (`cctv.start({ film })`): dieselbe Kamera als Kinofilm oder Röhrenbild. Sie steht auf Augenhöhe in einer Ecke, zeigt die Spielfigur statt einer Schlafenden, malt über `male` eigene Schrift ins Bild und gibt die Miene vor (`miene`, `spricht`). `gast` stellt jemanden dazu, den es nur im Bild gibt, `nurImBild` ändert den Raum nur für die Dauer der Aufnahme (die Tür ist im Film offen, im Raum zu). `leer` lässt den Spieler weg. Genutzt in `act2.foley` und `act3.smilegate`.
- `story:cue` `situation.on[:name]` / `situation.off[:name]`: Eine Story-Szene will Ruhe, solange gibt es keine Vorfälle und keine Zwischenrufe.

## Takt (`planner.ts`, reine Logik)

- **Der Spannungsbogen entscheidet** (`src/horror/bogen.ts`): Zeichen und Auftritte nur in Abschnitten der Stufe `aufbau`, Kleinigkeiten auch in der `erholung`, in `ruhe` und `spitze` gar nichts. Akt 1 ist ausgenommen, dort läuft alles heiter.
- **Auftritte** stehen in `AUFTRITTE`: von welchem bis zu welchem Abschnitt, und wer. Bei mehreren Namen kommt einer, der im Raum geht und noch nicht da war. Mindestens 90 Sekunden Abstand (die Kopie 50), 5 bis 11 Sekunden ungestörtes Gehen davor, 45 Sekunden Ruhe danach. Ergibt sich im Fenster keine Gelegenheit, entfällt der Auftritt; erzwungen wird nichts. Merker `auftritt_<key>` und `auftritt_war_<id>` im Spielstand.
- **Kleinigkeiten und Zeichen** kommen nach Uhr (Tabelle `PLAN`), nie zweimal dasselbe hintereinander. In Situationen und Gesprächen laufen die Uhren mit 85 % weiter, aber nur bis fünf Sekunden vor die Auslösung.
- Nie in einer Situation, nie wenn die Story den Spieler festhält, nie in sicheren Kabinen (Raum-Tag `sicher`), 5 Sekunden Schonfrist nach jedem Abschnittswechsel, 40 Sekunden Ruhe nach jedem Schreck der Story, auch nach den leisen.
- **Neuer Auftritt:** Zeile in `AUFTRITTE`, nicht in `HAUNTS`. Vorher fragen, welcher andere dafür geht.

## Einstellungen

- `softShocks`: Figuren bleiben weiter weg und länger stehen, kein Schlag, kein Gesicht am Bildschirm.
- `reduceFlashes`: kein Lichtflackern, Schwärze blendet weich.
- Taschenlampe und Deckenlampe antworten auf Zeichen und Figuren von selbst (`src/grusellicht`, `docs/grusellicht.md`). Hier muss dafür nichts ausgelöst werden.

## Andocken

- Modul-ID `dread`, Priorität 55. Braucht den Dienst `worldStage` (`{ world, style }`), den `src/world/index.ts` bereitstellt. Das ist die einzige Änderung außerhalb von `src/dread`.
- Die Gestalt ist eine Requisite vom Typ `rohling` mit der ID `dread_gestalt` und `wer: 'tapetenmann'`.
- `style.fx.setDarkness` gehört diesem Modul (kurze Schwärze der Figuren und heranrückende Dunkelheit). Wer es sonst braucht, bitte abstimmen.
- Meldet jeden Spuk als `dread:haunt { id }` auf dem Bus (für Erfolge und Statistik).
- Entwickler: mit `?debug=1` gibt es `__dread.fire(id)` und `__dread.state()` in der Konsole.

## Offen

- Im Treppenhaus (Stufen) und auf Podesten erscheint keine Gestalt, der Nachgänger gibt dort auf.
- Schritte hinter dem Spieler brauchen laufenden Ton; im stummen Browser-Test nicht geprüft.

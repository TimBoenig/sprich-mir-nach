# Spielwelt: Studio Morgenrot

Bereich `src/world` (ohne `src/world/style`, der gehört dem Grafik-Thread). Tests: `tests/world.test.ts`.
Stand: Welt läuft im Spiel mit Kern, Story, Horror und dem Stil „Band 1979“. Geprüft im Browser (Chrome ohne Grafikkarte) über `?debug=1&mock=1&phase=…`, nicht mit echter Kamera und nicht von Hand durchgespielt.

## Aufbau

| Ordner | Inhalt |
|---|---|
| `index.ts` | Spielmodul `world` (Priorität 20). Startet den Stil, baut die Welt, stellt den Dienst `world` bereit |
| `game/GameWorld.ts` | Anbindung an Kern, Story und Horror (Signale, Sitzen, Figuren, Taschenlicht, Monitore) |
| `game/surroundings.ts` | Die Straße vor dem Haus: Kulisse, Himmel, Nacht und Gestalten (siehe „Draußen“) |
| `game/names.ts` | Alle Namen von außen: Objekte, Zonen, Türen, Lampen, Sitzplätze, Zustand je Story-Abschnitt |
| `levels/studioMorgenrot.ts` | Der Schauplatz als Daten: 19 Räume des alten Hauses, Türen, Requisiten, Varianten, Startpunkte |
| `levels/neueRaeume.ts` | Westflügel und Untergeschoss: acht weitere Räume (siehe „Westflügel und Untergeschoss“) |
| `levels/einrichtung.ts` | Kleinkram in den alten Räumen (Rohre, Kabel, Plakate, Pfützen), ids beginnen mit `deko_` |
| `levels/sendesaal.ts` | Der Sendesaal: Maße, Plätze, Wandstücke (siehe „Sendesaal“) |
| `levels/architektur.ts` | Bauliche Gestalt je Raum: Decken, Balken, Bögen, Sockel, Geländer, Tiefenarchiv (siehe „Architektur“) |
| `levels/bausteine.ts` | Kurzschreibweisen (`wall`, `rohling`, `speaker` …) für beide Raumlisten |
| `game/setpieces.ts` | Stille Vorfälle in den neuen Räumen, schweigt während `situation.on` |
| `World.ts` | Baut Räume aus Daten, Sichtbarkeit, Licht, Veränderungen, Speichern |
| `build/` | Wände, Böden, Treppen (`roomShell.ts`), Grundformen und Schilder (`shapes.ts`) |
| `props/` | Requisiten: Möbel, Studiotechnik, Stationen, Story-Dinge. Neue Art: `registerProp('name', (b) => …)` |
| `interact/`, `stations/` | Türen, tragbare Dinge, Stationen (Platz, Schalter, Regler, Ablage, Halten, Tasten) |
| `core/` | Datentypen, Kollision (reine Rechnung), Ereignisse, Brücke zum Stil |
| `player/` | Eigene Steuerung nur für Tests ohne Kern. Im Spiel steuert der Kern |

Achsen: X Osten, Z Süden, Y oben. Räume sind Rechtecke, Requisiten stehen in Raumkoordinaten (Ecke Nordwest = 0,0). Drehung in Grad, Blickrichtung 0 = Norden, 90 = Westen.

## Dienst `world` (für den Kern)

`getColliders()` (nur Quader im Umkreis von 3 m um den Spieler, im Sitzen leer), `getFloorHeight(x, z)` (Treppe ins Archiv), `getSpawn(id)`, `getObject(name)`.
Im Entwicklermodus liegt die Welt zusätzlich unter `window.__world`.

Startpunkte: `forecourt, reception, waiting, hall, booth1, control, light, kitchen, mirror, backhouse, blanks, cutting, booth2, gate, gate_out, stairs, archive, juna`.

`getObject` kennt alle Namen aus `docs/story-impl.md` (Tabelle `OBJECTS` in `game/names.ts`), dazu jede Requisiten-ID und Tür-ID direkt. Zonen `zone.*` sind unsichtbare Quader (Tabelle `ZONES`).
`booth.tape` ist das Tonband der Kabine, in der man steht. `lure.door1` ist die Lagertür im Gang, `lure.door2` die Tür zum Lichtstudio.

## Ereignisse auf dem Bus

Die Welt sendet: `world:room {room, from}`, `world:door {id, state, by}`, `world:trigger {id, room, inside}`, `world:light {room, on, by}`, `world:station {id, state, value}`, `world:item {id, action, target}`, `world:changed {id}`, `world:flashlight {on}`, `weather:state {rain}`, `weather:thunder {far, angle}`.

Die Welt hört auf:
- `phase:change`: stellt Türen, Licht und Raumvarianten für den Abschnitt her (Tabelle `PHASES`). Springt die Story zurück, wird die Welt auf Anfang gesetzt und bis dorthin neu aufgebaut. Ab `act2.blind1` ist Nacht, das Hauslicht aus und das Taschenlicht an.
- `story:cue`: Türen (`door.open:*`, `hatch.open:*`), AUFNAHME-Lampen (`lamp.on|off:*`), `lamp.click:hall`, `lights.out:all`, `light.on|off`, `radio.on`, `headphones.on|off`, `stool.moved:light`, `mirror.copy:*`, `mirror.broken`, `monitor.completeness:on`, `monitors.face:parts`, `monitor.blankOnYourSeat`, `frame0417:sleepPhoto`, `phone.ring|pickup`, `lure:*`, `blank.behindDoor`, `blank.lens`, `eye.open|close`, `memento.*`, `morgenroth.eyesOpen`, `juna.song:start`, `fake.crash`, `dawn.outside`, `ending.b:outside`, `player.sitDown:archive.seat`. Reine Tonsignale (`sfx:*`, `ambience:*`) und `safe.*` ignoriert die Welt.
- `story:sign`: nur die Schilder, die sich ändern (Namensschild aus dem Drucker, Prozentanzeige, Liste im Schneideraum, Karteikarte, Etiketten). Alle festen Schilder stehen schon im Level.
- `horror:event`: `entity` (`blanks.*` rücken nach `progress` auf den Spieler zu, `copy` kommt im Gang von hinten näher, `blank_lens` steht in der Schleuse), `lamp` (`hall.*`, `record`), `door` (`smile_lock`, `exit`, `control`, `control_hatch`), `eye_sign`, `mirror` (`show`, `intrude`, `hide`), `eyelid`, `breath`, `glitch`, `flash`, `decay`, `meter noise` (Pegelanzeigen).
- `decay:set`: geht an `style.setDecay`.
- `interact:use`: Bei `light.stool`, `mirror.chair`, `cutting.chair`, `archive.seat` setzt die Welt den Spieler hin. Er steht auf, sobald die Story `movementLocked` wieder freigibt.

Tasten der Welt: F Taschenlicht (Aktion `flashlight`), Q Gegenstand ablegen.

## Kamera und Mikro

Nur gelesen, nie gespeichert oder verschickt: Augen zu (Welt darf sich dann verändern), Kopfhaltung (Spiegelbild im Abgleichraum, mit Verzögerung), Pegel (Zeigerinstrumente an den Wänden). Das eigene Kamerabild erscheint in Stücken auf den sechs Monitoren im Schneideraum und als Schlafbild im Rahmen 0417. Im Streamer-Modus bleibt beides aus.

## Leitsystem und Wegführung (21.12.)

- Die Türen der Stationen in Akt 1 sind zu und öffnen der Reihe nach (`PHASES` in `names.ts`): Stimmkabine 1 ab `act1.waiting`, Lichtstudio ab `act1.booth`, Teeküche ab `act1.light`, Abgleich ab `act1.tea`. So läuft niemand in Räume, in denen noch nichts passiert.
- Über jeder Gangtür hängt ein Fahnenschild (Requisite `raumschild`, quer zur Wand, beidseitig lesbar). Die Welt hört auf `story:goal` (Zielanzeige, `src/guide`): Liegt das Ziel in einem Raum aus `GUIDE` (`names.ts`) und ist dessen Tür offen, leuchtet das Schild grün („▸ Stimmkabine 1“). Bei `hiddenWay` (Rätselwege in Akt 3) bleibt es dunkel.
- Türschilder sind wieder lesbar (vorher leer, weil das Stil-Material die Schrift nicht annahm).
- Wegweiser im Gang zwischen Lichtstudio und Teeküche.

## Schilder und Ständer (21.12., Korrektur)

Geprüft im Browser (Screenshots) und per Strahl: jedes Schild muss an einer Fläche hängen (Wand, Tür, Möbel), nicht über einem Fenster oder in der Luft.
- Archiv: „Platz frei.“ sitzt auf der Vorderseite der Rückenlehne (vorher schwebte es vor dem Sessel).
- Teeküche: Zettel „Liebe Gäste“ an massiver Wand neben dem Fenster (vorher über dem Fenster).
- Vorplatz: Begrüßungsschild zwischen Glastür und rechtem Fenster, Sonnenlogo über dem linken Fenster.
- Treppenhaus: „Archiv ↓“ über der Tür (vorher auf dem Türblatt).
- Fotokamera (`buildCamera`, auch an den Stationen): Dreibein stand umgekehrt; die Füße sind jetzt außen, die Spitzen unter dem Gehäuse.
- Noch nicht geprüft: alle Monitor-Ständer und Türschilder von Hand im Spiel.

## Westflügel und Untergeschoss (Nacht 21./22.12.)

Zwei Rundwege, die am alten Haus hängen. Bild: `docs/world/neue-raeume.jpg`.

- **Westflügel:** `empfang` –`tuer_foyer`– `foyer` –`tuer_saal`– `sendesaal` –`tuer_buehne`– `maske` –`tuer_maske`– `schneideraum`. Vom Foyer geht `tuer_geraeusch` in die `geraeuschkammer`.
- **Untergeschoss:** `rohlingslager` –`tuer_keller`– `kellertreppe` –`tuer_heizung`– `heizungskeller` –`tuer_schlafsaal`– `schlafsaal` –`tuer_hoftreppe`– `hoftreppe` –`tuer_hof`– `innenhof` –`tuer_hof_tee`– `teekueche`.

Alle diese Türen sind zu Beginn verschlossen. `tuer_hof_tee` ist zugemauert und erscheint erst in `act3.dorm`, sobald niemand hinsieht: `PHASES[].connections: { tuer_hof_tee: true }`. Startpunkte heißen wie die Räume, Zonen `zone.<raum>`, dazu `zone.sendesaal.stage`. Objekte `foley.*`, `mask.*`, `show.*`, `boiler.*`, `dorm.*` stehen in `game/names.ts`.

Raumdaten können seitdem mehr: `platforms` (Bühne, ringsum eine 25-cm-Rampe; Requisiten darauf heben sich von selbst), Lampen mit `kind: 'point'` und `always: true` (brennt auch bei ausgeschaltetem Raumlicht, etwa Ofenglut und Notausgang).

Requisiten mit eigener Bewegung (über `api`, `prop.on:<name>`, `prop.text:<name>` oder `prop.play:<name>`):

| Requisite | Was sie kann |
|---|---|
| `anzeigetafel` | `setText`, `setOn`, `setChase` (Lauflicht) |
| `lichtschacht` | `setOn`: sichtbarer Lichtkegel, keine echte Lampe |
| `geraeuschtuer`, `donnerblech`, `schluesselbrett` | `play` führt die Bewegung vor, dazu `knock`, `swing`, `shake`, `jingle` |
| `gipsmaske` | `setOpen(true/false/null)`. Von selbst: Augen kurz nach dem Wegsehen offen, dreht sich im Rücken zum Spieler (ab Verfall 0,3) |
| `schminkplatz` | `setText` schreibt mit Lippenstift auf den Spiegel |
| `schlaefer` | Schlafende im Bett: Decke hebt sich, Atem stockt in der Nähe. `params.pose: 'sitzen'` oder `setUp(1)` richtet sie auf |

Stille Vorfälle (`game/setpieces.ts`): Frisierstühle drehen sich um, die freistehende Tür geht auf, die Orgel spielt aus der Ferne, der Rollwagen steht woanders.

**Wege:** `tests/world.wege.test.ts` rechnet nach, dass man bei offenen Türen vom Vorplatz jeden Startpunkt und jede benannte Requisite erreicht, auch mit den Figuren der Nacht. Wer Möbel oder Figuren stellt, lässt diesen Test laufen.

**Aufwand je Bild** (Zeichenaufrufe / Dreiecke, alle Durchgänge, Abschnitt `act2.blanks`, 21.12.): Empfang 587/69k (vorher 728/69k), Gang 385/32k (583/41k), Regie 212/29k (300/24k), Lager 927/226k (1433/361k), Sendesaal 768/183k, Foyer 903/184k, Heizungskeller 260/61k, Schlafsaal 235/67k. Bildrate auf echter Grafikkarte nicht gemessen.

## Heizungskeller (Neubau 22.12.)

Alles in `props/kessel.ts`. Der Kessel ist ein Tier und zeigt die Regel der Ventil-Aufgabe selbst. `story/extras/boiler.ts` schaltet mit `mood()` den ganzen Raum um, jede beteiligte Requisite hat dafür `setState`:

| Zustand | Kessel (`ofen`) | Hörrohre (`hoerrohre`) | Ventile (`ventil`, `setLoud`) |
|---|---|---|---|
| `idle` | Ledersäcke atmen ruhig | hängen herunter | leises Zischen |
| `loud` (taub, drehen) | Säcke pumpen, Feuer hoch, Dampf | zappeln, Deckel klappern zu | gelbe Lampe an, Dampf aus jedem offenen Ventil |
| `still` (lauscht, warten) | hält die Luft an, Pupillen folgen dem Spieler | drehen sich zum Spieler, Deckel auf | Lampe aus |
| `scream` (Aufnahme brennt) | alles auf einmal | schreien mit Dampf | |

- `ofen` dazu: `setGlow`, `openDoor`, `setOn`, `setLevel` (Manometer), `getLight` (Stärke der Feuerlampe, von `setpieces.ts` jedes Bild gelesen). `ventil`: `setClosed` (Schild ZU, kein Dampf mehr). `waermeschrank`: die Spulen drehen sich mit, der Platz 0417 ist leer. `druckanzeige`: `setText`, `setLevel`.
- Feuer, Dampf und der Schein der Gitterstäbe auf dem Boden sind Shader ohne eigene Lampe, die Zahl der Lichter bleibt gleich. `dampf(b, gruppe, düsen)` ist auch für andere Requisiten brauchbar.
- Der Testspieler (`tools/playtest/hands.js`) erkennt das Dröhnen an `setGlow` 0,75. Wer den Wert ändert, ändert ihn dort mit.
- Zwischen Kellertür und Kessel bleibt frei: Der erste Blick muss auf den Kessel fallen (`tests/world.kessel.test.ts`).

## Wartezimmer (Neubau 22.12.)

Alles in `props/aquarium.ts`. In der Raummitte (`MITTE` im Level, Achse des Durchgangs vom Empfang) steht eine Aquariumsäule vom Boden bis zur Decke, darum konzentrisch Rundsofa (`rundsofa`), Teppichringe, Holzringe und Milchglaskranz (`lichtkranz`). Oben an den Wänden läuft eine Wasserlinie (`wellenband`, Breite in ganzen Metern, dann passt sie über die Ecken).

| | Akt 1 | nach dem Kippen (Variante `nachhall`, `params.starr`) |
|---|---|---|
| Wasser | türkis, Lichtnetze auf Decke und Boden | trübgrün, leuchtet ohne Hauslicht weiter |
| Schwarm (88 Fische) | zieht Kreise. Spricht jemand, malt er ein Lächeln | hängt reglos, alle Nasen zeigen auf den Spieler. Spricht jemand oder sieht er länger als etwa drei Sekunden hinein, wird daraus ein Auge. Es blinzelt eine halbe Sekunde nach dem Spieler |
| Herr Schuppe | kommt an die Scheibe, wenn man davorsteht, und sieht einen an | schwimmt nicht mehr, hängt aber nach jedem Wegsehen auf der Seite des Spielers |

- `aquarium` bekommt den Mikro-Pegel wie die Pegelanzeigen von `GameWorld.ts` (`setLevel`). Weitere api: `stare`, `setFishVisible`, `form()`, `offen()`.
- Fische, Pflanzen, Sand und Wasser sind Shader ohne Lampe (`uLicht`, `uStarr`). Das Taschenlicht wirkt auf sie nicht.
- Mund und Sonne gehören dem Empfang nebenan, hier bitte keine.
- Um das Sofa muss man rundherum gehen können, der Durchgang bleibt zur Säule hin frei (`tests/world.wartezimmer.test.ts`).

## Empfang (Neubau 22.12.)

Alles in `props/empfang.ts`. Hinter dem runden Tresen geht eine Sonne auf, ihre Strahlen laufen als Balken über die Decke und als Bänder über den Teppich durch den ganzen Raum. Mittelpunkt ist `EMPFANG_MITTE` (`levels/studioMorgenrot.ts`).

- **Tag:** Wer spricht, lässt die Sonne steigen, und seine Stimme läuft als Lichtwelle durch die Lichterketten in den Raum hinaus. Stimmen aus den Lautsprechern tun dasselbe. In der Einleitung steigt sie mit der Stimme vom Band.
- **Nacht:** Im Dunkeln steht sie zuerst noch richtig. Hat man sie gesehen und dreht sich weg, hängt sie kopfüber unter dem Horizont und ist ein Mund. Die Birnen glimmen rot, das Licht läuft auf ihn zu, und wenn es da ist (rund eine Sekunde), spricht er stumm nach. Zwei Birnen fehlen.
- **Falscher Morgen** (`act4.morning`, Variante `falsch`): alles hell und freundlich, nur die Sonne hängt verkehrt herum. **Finale:** von Anfang an kopfüber.
- `morgensonne`: `setMund(true | false | null)` erzwingt die Lage, `isMund`, `getAuf`. `morgensonne` und `strahlendecke` bekommen von der Welt `setLevel` (Mikro) und `setTalk` (Lautsprecher spricht), Liste `PEGEL_REQUISITEN` in `game/GameWorld.ts`.
- Dinge auf dem Tresen stellt `tresen(winkel, abstand)` auf den Bogen. Der Blick durch den Bogen ins Wartezimmer (z 1,9 bis 4,1) bleibt frei. Beides prüft `tests/world.empfang.test.ts`.
- Leuchten, Birnen und Schein sind keine echten Lampen. Der Raum hat drei: zwei an der Decke, eine vor der Sonne.
- Die Farbe `tinte` ist das dunkle Petrol des Teppichs. Unter den Lampen wirken Böden viel heller als Wände.

## Rohlingslager (Neubau 22.12.)

Alles in `props/lager.ts`. Das Lager bewahrt Menschen als Hohlform auf, die Rohlinge stehen dazwischen.

- `koerperform`: mannshohe Gussformen an Süd- und Ostwand. Geschlossene (`zu`) zeigen den Körper, der sich durch den Gips drückt. In drei offenen steht noch jemand (`lager_r_margit`, `lager_r_form1`, `lager_r_form2`): Sie treten heraus, sobald die übrigen Rohlinge rücken. Die eine freie Form (`frei`, `lager_form_0417`) leuchtet. Der Schein steht so hoch wie die Vollständigkeit (`setLevel`, aus `GameWorld.fillForm`), ihr Licht ist die `always`-Lampe des Raums (Stärke `getLight`, gelesen in `setpieces.ts`). Im Stromausfall ist sie aus, bis die Sicherung „Studio“ sitzt.
- `gesichterwand`: 56 Gesichtsabgüsse, nach innen gewölbt. Hohle Gesichter liest das Auge als volle, dadurch scheinen sie dem Spieler nachzusehen. `setOut(0..1)` lässt einen Anteil wirklich heraustreten, aber nie, während jemand hinsieht. Im Blinzel-Raum folgt er dem Fortschritt der Rohlinge, sind die Rohlinge fort (`lager(s, false)`), sind alle Gesichter draußen.
- `foerderbahn` (`bau_lager_bahn`): Haken und Gipshände an der Schiene. `ruck()` bei jedem Schritt der Rohlinge, `setRun(m/s)` im Marsch. Der Verlauf der Schiene gehört zu `WEG` in `story/extras/marsch.ts`.
- Zwischen Eingangstür und Form 0417 bleibt eine Gasse frei: Der erste Blick fällt auf sie (`tests/world.lager.test.ts`).
- Gipsgrau statt Weiß: Reines Weiß brennt im Taschenlicht aus.

## Schlafsaal (Neubau 23.12.)

Alles in `props/nachtsaal.ts`, Szene `story/extras/dorm.ts`. Ein Kinderzimmer für Erwachsene: Alle Zurückgebrachten liegen unter **einer einzigen Decke**, zusammengenäht aus den Decken ihrer Familien. Im Gang steht ein **Nachtlicht**, dessen Schatten über Wände und Tonnengewölbe wandern. Sie erzählen, wie ein Andenken abgeholt wird, zu Hause am Tisch sitzt, nachts am Kinderbett steht und zu zweit zurückgetragen wird. Der Raum zeigt die Regel der Aufgabe selbst:

| `setState` | Nachtlicht | Schlafende |
|---|---|---|
| `schlaf` | dreht sich, warm | atmen, die Decke hebt sich |
| `wach` | bleibt stehen, wird fahl, alle Schatten haben Augen | alle halten den Atem an, einer sitzt (`auf(nr, an)`, dazu `setUp` am `schlaefer`) |
| `aus` | dunkel | |
| `leer` | dreht sich, aber alle Bilder sind weg | |

- **Etwas kriecht mit** (`beule(true)`, nach dem ersten Traum): eine Beule unter der Ostdecke folgt dem Spieler. Sieht er genau hin, liegt sie still und wird flach. Nach dem Namensschild läuft sie zu Bett 0417 und füllt es (`insBett`).
- **Schatten ohne Besitzer** (`geist`): Nach dem Stromausfall ist Bett 0417 leer, sein Schatten sitzt noch an der Südwand (`sitzt`), steht dann auf und geht zur Hoftür (`geht`). Die Südwand bleibt dafür frei.
- **Licht:** `nacht()` rechnet Trommel, Sterne und den Schatten des Spielers im Shader, ohne Schattenkarte. Nur Material aus `saalMaterial` bekommt es ab. Figuren und Möbel beleuchtet die mittlere Lampe des Raums (`always`, Stärke `getLight`, gelesen in `setpieces.ts`); heller gestellt, wäscht sie die Schattenbilder aus.
- Maße in `SAAL`, Plätze in `SCHLAEFER`. In `VERSTECKT` liegen Hügel ohne Kopf. Das Schild 0416 liegt im `schlafnest`, dort ist der ganze Platz zum Anfassen da.
- Neben dem Nachtlicht bleibt der Gang auf beiden Seiten frei (`tests/world.schlafsaal.test.ts`).
- Die Taschenlampen-Ausfälle aus `src/dread` ruhen hier, weil das Nachtlicht weiterbrennt.

## Abgleichraum (Neubau 22.12.)

Räume und Maße in `levels/abgleich.ts`, Requisiten in `props/schirmspiegel.ts`, Bewegung in `game/spiegelreihe.ts`. Der Spiegel hat die Form eines Bildschirms mit Leuchtröhren im Gehäuse, und der Raum sieht aus wie eine Kamera, die ihren eigenen Bildschirm filmt: Schirm im Schirm, jeder ein Stück weiter verdreht, auf Teppich, Decke und im Glas. Keine Sonne und keine Birnen, die gehören dem Empfang. Hinter dem eigenen Bild hängt ein zweiter Spiegel, darin sitzt man noch einmal, und noch einmal: fünf Figuren in einer Reihe, die nach links wegbiegt.

- **Aufbau:** Das Glas ist ein Fenster ohne Scheibe in den Raum `abgleich_spiegel`, der kürzer ist als der echte (3,7 m), damit die Reihe nah genug sitzt. Seine Nordwand ist ausgeblendet, `spiegelreihe` baut dort den zweiten Rahmen und die sieben Räume dahinter (Lage in `REIHE`), nur von innen sichtbar. Jeder Rahmen hängt um `KIPPEN` schiefer als der davor.
- **Nachahmen:** Was `spiegelbild` mit dem Kopf tut, läuft als Welle nach hinten (0,32 s je Figur), egal ob die Kamera oder die Story es bewegt. Jede zweite Figur zeigt anfangs den Rücken.
- **Kippen in Akt 1:** `mirror.copy:turnRound` dreht die Abgewandten von hinten nach vorn um, dabei sieht man, dass sie aus Tonband sind. `mirror.copy:fadeOut` löscht die Rahmen von hinten nach vorn, danach geht auch der große Schirm Röhre für Röhre aus (`setRest`).
- **Fassungen:** `leer` (nach dem Kippen, einer sitzt noch in der Reihe), `verlassen` (nach dem Nachabgleich, `mirror.broken:verlassen`). In `act3.reverse` schauen alle zum Spieler (`PHASES[].reihe`), am Schluss stehen fünf dicht hinter dem Glas.
- **Handspiegel** in Schirmform an den Wänden, für jeden Gast einer mit Nummer. Ab Verfall 0,45 stehen Gesichter darin, gewechselt wird nur ungesehen.
- Die Röhren eines Rahmens sind ein `InstancedMesh` ohne eigene Lampe. Das Licht der Reihe sind zwei Punktlampen (Nummer 2 und 3 des Spiegelraums).
- Auf dem Stuhl zieht sich das Blickfeld langsam auf 80 % zusammen (`SEATS[].zoom`, `player.zoom`).

## Lichtstudio (Neubau 23.12.)

Raum in `levels/studioMorgenrot.ts`, Requisiten in `props/lichtstudio.ts`, Blitze in `story/extras/studioblitz.ts`. **Idee:** Die Hohlkehle ist mit Nachleuchtfarbe gestrichen. Nach jedem Blitz leuchtet sie grün nach, und wer davorstand, bleibt als Schatten darauf stehen.

- `leuchtwand`: `blitz(renderer, objekte, leute)` belichtet einen Schattenriss (`build/schattenriss.ts`) von der Linse aus. Figuren aus `leute` werfen einen Schatten, auch wenn im Raum niemand steht. Das Leuchten ist Eigenlicht im Material, keine Lampe.
- In der Fassung `nachhall` (`params.geist`) hängt noch der Schatten vom Nachmittag. Jedes Mal, wenn man ihn angesehen und dann weggesehen hat, steht er näher (`SCHRITTE`), zum Schluss fehlt er.
- `st_platz` mit `visual: 'atelier'`: große Plattenkamera. Die Blende schließt sich, wenn der Spieler die Augen schließt. Auf der Mattscheibe hinten steht der Raum auf dem Kopf, in `nachhall` sitzt dort jemand (`params.besetzt`).
- `blitzfluegel` (zwei Rahmen mit je 28 Schalen, ein `InstancedMesh`), `farbrollen`, `messlinie`, `leuchtschrift_studio`.
- Schlafbild (`act1.light`): Nach dem Augenöffnen stehen zwei Schatten auf der Wand. Gruppenbild (`act3.light`): Auf dem ersten Bild sitzt ein Schatten auf dem leeren Hocker, auf dem letzten ist niemand zu sehen, aber die Schatten der Gruppe sind da.
- Die Einleitungsfahrt zeigt die Musterfigur vor den Farbrollen und fährt danach auf die Linse zu (`story/extras/einleitung.ts`, feste Weltpunkte). Nach dem Verschieben von Kamera oder Rollen `npm run fahrt -- act1.start --at 18,28,31` ansehen.

## Dunkelkammer (Neubau 23.12.)

`levels/dunkelkammer.ts` und `props/dunkelkammer.ts`, südlich vom Foyer, ohne Fenster, nur Rotlicht (brennt auch ohne Hauslicht). Tür `tuer_dunkel` geht erst über das Zahlenschloss auf, ab `act2.phone` ist sie offen. `foyerDunkel` legt Kamera, Zettel und Schloss ins Foyer. **Idee:** Ein lebensgroßer Abzug steht in seinem Bad und entwickelt sich von selbst.

- `wandabzug`: Das Bild kommt in `ENTWICKLUNG` Sekunden, im Taschenlicht schneller. `fertig()` springt fast ans Ende, `leer()` lässt die Figur verschwinden, aber nur, solange niemand hinsieht. Dann bleiben ein weißer Umriss und nasse Fußspuren zur Tür. Ab `act2.phone` steht der Raum in der Fassung `leer`.
- `abzugdach`: 24 Abzüge auf Leinen unter der Decke. Im Strahl der Taschenlampe werden sie schwarz, nur die Augen bleiben.
- `entwicklerbank` (drei Schalen, Oberfläche als eigener Shader), `filmtrockner`, `vergroesserer`, `rotlicht` (hängt an der Decke, Lage in `ROT`).
- Rechts neben der Entwicklerbank darf keine Lücke bleiben, dort klemmt man fest.

## Kulisse 0417 (Fassung 4)

`src/world/levels/deinPlatz.ts`: ein nachgebautes Zimmer neben Junas Zimmer, Tür `tuer_platz` vom Archiv, verschlossen bis `act4.place`. Zonen `zone.place`, `zone.place.desk`. Objekte `place.desk`, `place.screen`, `place.monitor`, dazu `reception.printer`.

## Sendesaal (Neubau 23.12.)

Maße, Plätze und Requisitenliste in `levels/sendesaal.ts`, Requisiten in `props/orgel.ts`. **Idee:** Der Saal ist das Innere einer Kinoorgel, und das Publikum ist ihre Klaviatur. Aus der Windlade hinter der Bühne steigen 32 Pfeifen, laufen über die Decke und enden als Schalltrichter über je einem Platz.

| Requisite | Was | api |
|---|---|---|
| `pfeifenwerk` (`saal_pfeifen`) | alle Pfeifen, Trichter mit Licht. Die 33. ist dünn und krumm, hängt über dem Mikrofon und gehört Juna | `gast(n)` Licht läuft in `LAUFZEIT` zu `saal_r_<n>`, der Trichter bleibt rot; `puls(reihe, platz)`, `summ()`, `platz(an)`, `alle(an)`, `still()`, `rot()` |
| `spieltisch` (`saal_orgel`) | Hufeisen mit Registern, drei Manualen und Glassäulen, die mit jeder Stimme steigen. Auf den Pedalen steht ein Paar Schuhe | `press(an)`, `saeulen()` |
| `schwellwerk` (`SCHWELLWERKE`, drei Stück) | Seitenwände aus Klappen. Spricht der Spieler, drehen sie sich von der Bühne her auf, und dahinter ist es rot | `setZwang(0..1 oder null)`, `setBesetzt(an)`, `setNah(0..1)`, `setMund(an)`, `setSeite(1 oder -1)`, `offen()` |
| `stimmbogen` (`saal_bogen`) | Leuchtstäbe um die Anzeigetafel, von EINER bis ALLE: Anteil des Publikums, der schon steht | `setWert(0..1)` |

- **In der Sendung** (`story/extras/show.ts`): Summt Juna, leuchtet ihre Pfeife golden, aber nur in den ersten sechs Runden. Danach zählt allein das Ohr. Ein Fehler läuft als rotes Licht über den Spieler hinweg zu einem Gast, der dann aufsteht. In der Publikumsrunde gehen die Wände einen Spalt auf, im Chor ganz, und die Leute dahinter sprechen mit. Nach dem Dunkel stehen sie offen, und niemand ist mehr da.
- **Im Lichtbildvortrag** ist hinter den Wänden noch niemand. Es leuchtet nur der Trichter über dem reservierten Platz.
- **Ende „Bleiben“:** Wände offen, alle Plätze besetzt.
- Die Leute hinter der Wand sind gerechnet: ein Viereck je Wand, dessen Shader (`HINTEN`) vier Reihen auf zwei Rängen mit echter Verschiebung zeigt. Wer dort steht, wechselt nur bei geschlossener Wand.
- `TRICHTER_Y` und die Lage der Rohre (4,24 m) lassen die Leinwand vom reservierten Platz aus frei und passen unter das Portal (`tests/world.saal.test.ts`).
- `zone.sendesaal.stage` liegt nur um das Mikrofon, und die Szene dreht den Blick zum Publikum. Vorher konnte man hinter dem Seitenvorhang festgehalten werden.
- Aufwand: höchstens etwa 12 % mehr Dreiecke als vorher, gleich viele Lampen. Bildrate auf echter Grafikkarte nicht gemessen.
- Für den Lichtbildvortrag stehen `leinwand`, `platzkarte` in `props/vortrag.ts`, `diaprojektor` in `props/geraete.ts`. Das letzte Dia `public/dia/saal.webp` zeigt diesen Raum und muss mitgeändert werden.

## Hallraum (Neubau 22.12.)

`levels/hallraum.ts` und `props/schallkammer.ts`, Szene `story/extras/echo.ts`. Hinter `tuer_hall` (Archiv, erst ab `act4.echo` offen) liegt ein roher Vorraum mit den Resten der Mauer, dahinter eine runde Kammer aus dunkelrotem Wachs. **Idee:** In Wachs schnitt man die ersten Tonaufnahmen, hier haben sich die Stimmen selbst eingeschnitten. Rillen laufen durch die Wände, der Boden ist schwarz wie eine Schallplatte, drei Schallmuscheln sind voller Münder. Der Raum zeigt die Regel der Aufgabe selbst:

- Jede Stimme des Spielers läuft als **Lichtwelle** über Boden, Wände und Decke. Trifft sie eine offene Muschel, gehen dort die Münder auf und werfen sie röter zurück. Hinter einem zugezogenen Vorhang kommt nichts mehr.
- Weiß ist der Spieler, rot der Nachhall (die Welle beginnt dort, wo er steht), gold das Band mit Junas Stimme.
- **Nachklang:** Ein einziger Mund auf Augenhöhe in der dritten Muschel spricht elf Sekunden weiter, wenn alle anderen schon schweigen (`NACHKLANG`, dieselbe Zahl steht auf der Tafel am Eingang).
- Kein Gips, keine 416 und kein leerer Platz 0417: Das gehört dem Rohlingslager und dem Archiv.

| Requisite | Was | api |
|---|---|---|
| `schallkammer` (`hall_kammer`) | Wand, Decke, Boden, Muscheln, Münder, Wellen, Kollision | `stimme(x, z, stärke)`, `welle(x, z, stärke, art)`, `zu(nr, an)`, `still()`, `wellen()` |
| `schallvorhang` (`hall_vorhang_1` bis `3`) | Filz auf gebogener Schiene, Ursprung ist der rote Griff, Nummer in Leuchtfarbe | `close(zu)` |
| `hallanlage` (`hall_anlage`) | drei Trichter, Pult mit Hebel, ein endloses Band an der Decke | `run(an)` (aus: Band sackt herunter), `spricht(sekunden)` |
| `mauerrest` | Ziegelstümpfe und Haufen neben der Tür | |
| `stimmlicht` (`hall_licht`, in `vortrag.ts`) | einzige Lampe im Raum, leuchtet von unten, damit die Lippen Schatten werfen | `set(x, z, stärke)` |

- Maße in `KAMMER`, `MUSCHELN`, `SCHIENE`. `KREIS` in `echo.ts` ist dieselbe Mitte in Weltkoordinaten (`tests/world.hallraum.test.ts` vergleicht).
- Die Wellen rechnet der Shader (`wachs()`), höchstens zehn gleichzeitig, ohne eigene Lampe. Die Zahl der Lichter bleibt gleich.
- Die Vorhangschienen gehören zur Kammer: Hingen sie am Vorhang, läge dessen Mitte für Blick und Testspieler unter der Decke.
- Die Vorhänge lassen sich in beliebiger Reihenfolge zuziehen, der Wegweiser zeigt auf den nächsten offenen.
- Unterirdische Räume enden unter 0,3 m, sonst stehen draußen Bäume darin (`tests/surroundings.test.ts`).
- Aufwand: höchstens rund 90.000 Dreiecke und 30 bis 40 Zeichenaufrufe mehr als vorher. Bildrate auf echter Grafikkarte nicht gemessen.

## Rückweg in Akt 4

Treppe hoch, Schleuse, Gang. Vier Rohlinge versperren den Gang nach Süden (Variante `rueckweg` des Sonnengangs). Durch die Lagertür ins Rohlingslager (Blinzel-Raum), Ausgang ist jetzt die Tür `tuer_lager_studio` ins Lichtstudio, von dort zurück in den Gang und nach Süden zur Tür `tuer_empfang`. Die war vorher ein offener Bogen; jetzt ist sie eine Tür, die beim Rückweg zu ist und vom Stimmschloss geöffnet wird (`horror:event door` `reception`).
Dafür liegen in `act4.*` zwei Zonen woanders (`PHASES[].zones`): `zone.blanks.exit` vor der neuen Tür, `zone.hall.end` am Südende des Gangs. `getObject` liefert immer die aktuelle Lage.

## Archiv: der Raum als Bandmaschine (22.12.)

Das ganze Archiv ist eine einzige Bandmaschine und Morgenroth ihr Tonkopf (`props/bandwerk.ts`). 416 offene Spulen hängen in den Regalen und drehen sich gemeinsam, ein Platz ist leer und rot umrandet (0417). Über dem Sessel geht ein runder Schacht voller Spulen nach oben, darin wickelt eine große Spule das Band auf, in dem er steckt. Die Lampe hängt über ihr, darum wandern ihre Speichen als Schatten durch den Raum.

| Requisite | Zweck |
|---|---|
| `spulenregal` | offenes Gestell, `stirn` (Blech am Ende), `frei` (leerer Platz mit Ring) |
| `bandwerk` | zeichnet alle Spulen (zwei `InstancedMesh`), Schacht, große Spule, Lämpchen |
| `grossmaschine` | Südwand, zwei mannshohe Spulen vor Glut, Zeiger, in der Mitte der Monitor |
| `bodenskala` | 417 Striche um den Sessel, der rote Zeiger steht auf dem freien Platz |

- **Steuern:** `archiv_bandwerk` und `archiv_maschine` haben `lauf(Umdrehungen je Sekunde, Sekunden)` (negativ rückwärts, 0 steht) und `glut(0..1, Sekunden)`. Die Vater-Szene schaltet beide über `werk()` in `story/extras/vater.ts`. Spricht der Spieler, laufen sie schneller (`setLevel`).
- **Maße** stehen in `SCHACHT` und `FACH`. Loch in der Decke: `RoomDef.deckenloch`. Enger Lichtkegel: `LampDef.angle`. Lampe 1 bleibt auf Stärke 3, sie leuchtet aus fast sieben Metern Höhe. Lampe 3 ist der Schein der Spulen auf seinem Gesicht, nur in den Nahaufnahmen an (`schein()` in `vater.ts`).
- **Aufwand:** Jedes Dreieck einer Spule zählt gut 600-mal. Flansche sind darum von Hand gebaut, Kartons in den Rollregalen haben keine Rückwand.
- Große Spulen nie mit drei breiten Fenstern: Das sieht aus wie ein Warnzeichen.
- Prüfen: `tests/world.archiv.test.ts`.

## Rollregale und Haken (22.12.)

`props/rollregale.ts`: `rollregale` (drei fahrbare Regale zwischen zwei festen, `roll(p)`: bei 1 ist der südliche Gang offen, bei 0 der nördliche, bewegliche Kollisionen, `gitter`) und `regalrad` (`drehen`). Maße in `ROLL`, Lage in `regalZ(k, p)`. `bahnhaken` (`props/architektur.ts`) ist der Haken mit Nummernschild an der Förderbahn. `rohling` kennt `zustand: 'heil' | 'leer'`, wenn ein Gast unabhängig vom Verfall aussehen soll.

## Kleinigkeiten (22.12.)
- `levels/kleinigkeiten.ts` füllt jeden Raum: `immer`, `tag` (weg in Fassungen mit `lightsOn: false`), `nacht` (nur dort). Neue Dinge einfach in die Liste schreiben, Ids `klein_…`.
- Fabriken in `props/kleinkram.ts`, `papier.ts` und `tischkram.ts`. Jede Liste wird eine `sammlung` und kostet nur einen Zeichenaufruf je Material. Nur für Dinge ohne Bedienung.
- Es bewegt sich etwas, wenn man wegsieht: Teddy (ab Verfall 0,15) dreht den Kopf zum Spieler, Schaukelpferd (ab 0,25) schaukelt, Bauklötze legen ein neues Wort.
- `sonnenlicht` malt Fensterlicht auf den Boden und verschwindet mit dem Verfall.
- Prüfen: `tests/world.kleinigkeiten.test.ts` und `tests/world.wege.test.ts`.

## Architektur (22.12.)
- `levels/architektur.ts` legt je Raum in der Tabelle `BAU` Decke, Wandmaterial, Sockel und feste Bauteile fest (Ids `bau_…`, Fabriken in `props/architektur.ts`). Maße, Türen und Namen der Räume bleiben, wie sie sind.
- **Regel:** Oben ist das Haus aus Holz und Tapete, hinten und unten aus Mauerwerk (`ziegel`) und Sichtbeton (`schalung`). Man soll am Baustoff merken, wo man ist.
- **Farbringe im Gang** (`gangschlund`) stehen bei `GANGBOEGEN`. Wer dort etwas an die Wand hängt oder eine Tür verschiebt, hält 10 cm Abstand (`tests/world.architektur.test.ts`).
- **Balken** (`deckenraster`) laufen zwischen den Lampen durch, nicht darüber. Lage in Raumkoordinaten.
- **Leuchtschrift** auf dem Dach (`dachschrift`): Mit dem Verfall fallen Buchstaben aus, bis nur noch „ROT“ leuchtet.
- **Tiefenarchiv:** Raum `tiefenarchiv` hinter dem Durchbruch `fenster_tiefe` im Archiv (Verbindung vom Typ `window` mit `glass: false`: offen, aber kein Durchgang). Neun Meter unter dem Erdgeschoss, dreißig Meter lang, nie zu betreten. Auf dem zweiten Steg steht jemand. Die Lämpchen (`tiefenlichter`) hängen am Archiv und bekommen den Mikro-Pegel: Die eigene Stimme läuft als Lichtwelle nach hinten und kommt leiser zurück.
- `RoomPatch.wainscotMaterial`: eigenes Material für den Sockel (Fliesen, Ölfarbe).
- Flache Wandbilder über einem Sockel rückt `vorSockel()` in `levels/kleinigkeiten.ts` von selbst nach vorn.

## Flure und Treppen (23.12.)

Jeder Weg hat eine eigene Idee, damit man ihn wiedererkennt. Fabriken in `props/flure.ts`, aufgestellt in `levels/architektur.ts`, Tests `tests/world.flure.test.ts`. Keine neuen Lichter, keine neue Kollision.

| Ort | Idee | Requisiten |
|---|---|---|
| Sonnengang | Ringe von Nacht nach Morgen, Läufer mit Farblinien in jede Tür. Nachts atmen die Ringe, und wer verstummt, dessen Stimme schluckt der Gang als Welle nach Norden. Dazu wächst ungesehen ein Tonband bis zur Archivtür | `gangschlund`, `leitlinien` |
| Hinterhaus | Rückseite der Kulissen, Standmarken der Gäste. **Südwand glatt lassen**, dort läuft der Schatten (`haus.md`) | `kulissenwand`, `standmarken` |
| Schleuse | Messlatte für das Lächeln, 0 bis 417 Prozent | `laechelskala` |
| Archivtreppe | Alle Bänder des Hauses laufen hinunter und schwingen bei der Stimme. Die Stufen sind gezählt, nach der Zwölf kommt die Zwölf | `bandharfe`, `stufenzahlen` |
| Kellertreppe | rußiger Klinker, Rinne, in der Spulen zum Ofen rollen | `bandrutsche`, `steigrohre` |
| Hoftreppe | dunkler Klinker mit Kreidebild. Es leuchtet nach, wo die Taschenlampe war, und zeigt dann mehr als im Licht | `leuchtkreide`, `Leuchtspeicher` |

- **Neue Tür am Gang oder Tür verschoben:** `GANGLINIEN` in `levels/architektur.ts` nachziehen, der Test vergleicht Linie und Tür.
- In der Fassung `geteilt` (act3.dontlook) liegt rechts Teppich, links Fliesen, wie im Text. Deshalb bleibt unter dem Läufer der Schachbrettboden.
- `gangschlund` und `bandharfe` bekommen den Mikro-Pegel (`PEGEL_REQUISITEN` in `game/GameWorld.ts`), `leuchtkreide` den Zustand der Taschenlampe.
- Lampen haben jetzt die Bauart `fixture: 'ceiling' | 'oval' | 'none'`.
- Bilder von fester Stelle: `node tools/playtest/rundgang.mjs --phase act1.waiting --cam "sonnengang:1.5,17>1.5,0;hoftreppe:0.6,1.1>10,1.1@-0.35" --stat` (Raum: Standort > Blickpunkt @ Neigung, `--stat` nennt Dreiecke und Aufrufe). `--tun "js"` läuft vor jedem Bild, um etwas auszulösen.

## Welt verändern

- Raumvariante: `world.setRoomVariant('wartezimmer', 'nachhall', 'unseen')`. Varianten stehen im Level unter `variants` (Requisiten dazu, weg, verändert, Licht).
- Einzelnes Ding: `world.changeProp('studio_hocker', { x: 5.25 }, 'eyesClosed')`, `spawnProp`, `removeProp`. `removeProp` vergisst auch die Änderungen an einem zur Laufzeit gestellten Ding. `actor.place` mit einem anderen Raum stellt die Figur dort neu auf.
- Zeitpunkt: `now`, `unseen` (Raum nicht sichtbar), `offscreen` (nicht im Bild), `eyesClosed` (Augen zu, erfüllt alles).
- Vorhandene Varianten: Empfang `nachhall`, `finale`. Wartezimmer, Teeküche, Innenhof, Lichtstudio `nachhall`. Sonnengang `geteilt`, `nachhall`. Spiegelraum `leer`.

## Draußen

Der Vorplatz reicht über die ganze Front (Empfang und Wartezimmer), mit Hecken an den Seiten und einer Dachkante. Die Fassade ist weiß überstrichener Ziegel mit Klinkersockel, umlaufenden Farbstreifen, Markisen, Sprechstelle und Kugelleuchten (`props/fassade.ts`, aufgestellt in `levels/kleinigkeiten.ts`, dort alles eine `sammlung`). Die Südfenster von Empfang und Wartezimmer sind Verbindungen zum Vorplatz, man sieht also wirklich hinaus und hinein. Die Markisen stehen höchstens 36 cm vor, damit die Enden von oben in die Fenster schauen können.

Um das Haus steht eine Vorstadtstraße von 1979 (`game/surroundings.ts`, Bauteile in `draussen/`, Tests `tests/surroundings.test.ts`):

| Datei in `src/world/draussen/` | Inhalt |
|---|---|
| `plan.ts` | Lageplan als Daten: `HOUSES`, `TREES`, `LAMPS`, `AUTOS`, `STREET`, Baukörper des Studios (`STUDIO`), `SONNE`, `WATCHER_STAGES`. Neues steht außerhalb von `HOUSE_KEEPOUT` |
| `mesher.ts` | Sammelt alles in einem Mesh, Farbe und Oberfläche (`ART`) je Eckpunkt. `profil` zieht einen Seitenriss auf |
| `material.ts` | Ein Material für alles: Pfannen, Klinker, Putz, Asphalt, Hecke, Holz, Kies und Autolack werden im Shader gerechnet. Dazu Nässe, Dunst, Laternenlicht auf Flächen und die Fensterscheiben mit Gardinen |
| `haeuser.ts`, `autos.ts`, `strasse.ts` | Nachbarhäuser, vier Autotypen, Fahrbahn, Laternen, Haltestelle, Telefonzelle, Litfaßsäule, Gärten, Ferne |
| `studio.ts` | Das eigene Haus von außen: Außenwände, Kiesdächer, Lichtkuppeln, Lüftung, Sirene, Foyer, Sendemast. Neue Räume über der Erde brauchen dort einen Baukörper in `STUDIO` |
| `tafeln.ts` | Alles Bedruckte auf einem Bild. Jedes Plakat gibt es heil und verfallen |
| `schatten.ts`, `himmel.ts` | Gemalte Schatten auf dem Boden; Wolken, Sonne, Mond, Sterne, Lichtkegel |

- Reine Kulisse ohne Kollision: Der Spieler kommt nicht über den Vorplatz hinaus (die versteckte Südwand hält ihn).
- Aufwand: 14 bis 15 Zeichenaufrufe, rund 160 000 Dreiecke, davon 65 000 in Baumkronen. Keine echten Lichtquellen: Laternenlicht ist gerechnet, Fenster leuchten über Eckpunktfarben. Sichtbar nur in Räumen mit Tageslicht (nicht in `NO_SUN`).
- Das echte Schattenbild reicht nur 14 m um die Kamera. Weiter draußen liegen die Schatten als Bild auf dem Boden: Rot ist der Schlagschatten der Sonne, Grün der weiche Schatten unter allem, was steht.
- Steht eine Filmkamera vor dem Haus, zeichnet `World.cullRooms` innen nur, was man durch Tür und Fenster sehen kann, und lässt dort weit entfernte Kleinigkeiten weg.
- Ansehen: `node tools/playtest/draussen.mjs --view haus,strasse,luft --mode tag` (auch `nacht`, `morgen`, `--decay`, `--cam "x,y,z>x,y,z@fov"`, `--stat`).
- Drei Zustände, gesetzt von `GameWorld.ts`: `day`, `night` (ab `act2.blind1`), `dawn` (Signal `dawn.outside` und `ending.b:outside`).
- Tag: Mit dem Verfall wird der Himmel fahl.
- Nacht: Fenster der Nachbarn leuchten und gehen mit steigendem Verfall aus, bis nur das Giebelfenster gegenüber bleibt (ab 0,7 steht dort ein Umriss) und ein Fernseher flimmert. Die Laternen fallen der Reihe nach aus, die letzte gegenüber der Tür stottert. Das Mastlicht blinkt rot, ab 0,9 leuchtet es dauernd. Ab 0,5 kippen die Plakate eines nach dem anderen, nie im Blick: Aus dem Tanztee wird „SIE TANZEN NOCH“.
- Gestalten (schwarze Umrisse, nehmen auch das Taschenlicht nicht an): ab Verfall 0,65 eine unter der Laterne gegenüber, ab 0,8 eine am Gartentor, ab 0,92 mehrere am Zaun und je eine vor den Seitenfenstern. Sie ziehen nur um, wenn weder der alte noch der neue Platz im Bild ist oder die Augen zu sind.
- Morgenrot: roter Himmel, die Straße als dunkler Umriss davor, niemand mehr da.

## Wetter (22.12., `game/weather.ts`)

- **Ablauf als Daten:** `WEATHER` sagt je Abschnitt, wie stark es regnet (`rain`), wie dicht die Wolken sind (`cloud`) und wie sehr es gewittert (`storm`). Es gilt bis zum nächsten Eintrag und zieht in rund 20 Sekunden nach. Der Tag beginnt sonnig, nach 35 Sekunden kommen die ersten Tropfen. Nachts am Telefon und auf dem Weg durch den Innenhof steht das Gewitter über dem Haus. Der falsche Morgen (`act4.morning`) ist knochentrocken, am echten Ende hat es aufgehört.
- **Regen:** Streifen in einem Kasten um die Kamera, Aufschläge am Boden, Tropfen und Rinnsale an allen Scheiben nach draußen (`outerPanes`). Drei Zeichenaufrufe, alles im Shader. Unter Dächern regnet es nicht: `roofMask` rechnet das aus den Räumen, neue Räume sind von selbst dabei. Die Maske reicht von x −20 bis 28 und z −44 bis 12.
- **Nässe:** `uSbRain` in den Materialien des Stils macht Vorplatz und Innenhof dunkel und glänzend, mit Pfützen. Auf der Straße spiegeln sich die Laternen (`draussen/material.ts`), die Ferne verschwindet im Dunst.
- **Blitz:** höchstens drei Schläge, danach mindestens rund 10 Sekunden Ruhe. Er leuchtet über das Sonnenlicht (`StyleLights.weather`), wirft also echte Schatten durch die Fenster; die Zahl der Lichter bleibt gleich. Nahe Schläge zeigen einen Ast am Himmel und lassen das Hauslicht absacken. Mit „weniger Lichtblitze“ bleibt ein einziges langsames, schwaches Aufhellen.
- **Donner:** kommt nach `delay` als `weather:thunder`. In den Situationen aus `QUIET` (Augen zu, Lauschen, Stimmschloss, Inventur) blitzt und donnert es nicht, weil dort das Mikro misst.
- Im Debug-Modus: `__stage.weather.fire(0.1)` löst einen nahen Blitz aus.

## Stil „Band 1979“

Wände: oben die Wand des Ortes (`levels/waende.ts`, `docs/art.md` „Wände“), unten Holz bis 0,90 m mit Leiste (`RoomDef.wainscot`, `false` für Beton, Akustik und Studio). Formen eckig (`rbox` rundet nicht mehr). Deckenlicht als Leuchtstoffkasten. Schilder nehmen das Raumlicht an. Rohlinge in dunkler Kleidung mit bleichem Kopf, Maße wie `createRohling` des Stils, aber mit beweglichen Armen und Sitzhaltung.

## Abweichungen und offene Punkte

- Der Sonnengang hat keine Fenster. Junas Zimmer liegt am Nordende des Archivs hinter einer Kulisse.
- Der Spiegel im Abgleichraum ist ein Fenster in einen gespiegelt gebauten Raum, in dem die Kopie sitzt.
- `mirror.copy:keepSmiling` und `copy_expression` haben noch keine Wirkung: Rohlinge haben kein Gesicht, das lächeln könnte. `<id>_unseen` (Figur nur bei geschlossenen Augen) wird nicht gezeigt, weil das Bild dann schwarz ist.
- Die Tür zur Regie ist in Akt 1 abgeschlossen (Personal). Sie öffnet mit dem Stimmschloss in Akt 2.
- Die Bedienung prüft keine Wände. Eigene Dinge der Welt sind deshalb nur im eigenen Raum benutzbar.
- Helligkeit: Nah an den Leuchtstoffkästen überstrahlen Wände leicht. Raumlampen laufen mit Stärke 0,7.
- Kollision und Bodenhöhe sind getestet, ein Durchlauf von Hand mit echter Maus steht aus.

## Dunkle Stellen (22.12.)

`game/finster.ts`: In elf Räumen sieht man nachts fast nur, was die Taschenlampe trifft (Hinterhaus, Rohlingslager, Geräuschkammer, Schneideraum, Maske, Kellertreppe, Heizungskeller, Schlafsaal, Hoftreppe, Treppenhaus, Archiv). Der Rest des Hauses wird in Stufen dunkler (`HOUSE`), am deutlichsten nach dem Stromausfall ab `act3.boiler`. Akt 1, der falsche Morgen und Räume mit Tag `sicher` bleiben, wie sie sind.

Stand 23.12.: Die Stufen in `HOUSE` sind dunkler (0,35 / 0,5 / 0,6 / 0,8). Dazu spielt das Licht in gruseligen Momenten mit, siehe `docs/grusellicht.md`.

- **Neuer finsterer Raum:** Eintrag in `FINSTER` und Tag `finster` im Level (`tests/world.finster.test.ts` vergleicht beides).
- **Brennt das Raumlicht, ist es nicht finster.** Szenen, die Licht brauchen, schalten es über `room.lights:<raum>` ein. Der Blick (`story/extras/blick.ts`) lässt es an, deshalb löschen `act3.light` (Gang) und `act4.room` (Archiv) es wieder.
- **Einzelne Lampe** im finsteren Raum: `world.setLamp(raum, nummer, an, { level, fade })`. Sie hält auch, wenn der Raum neu sichtbar wird, und gilt, bis das Raumlicht wechselt. `handle.setOn` direkt aufzurufen reicht nicht, die Welt schaltet dann wieder aus.
- **Ohne Taschenlampe** gewöhnen sich die Augen in drei Sekunden ans Dunkel, dann ist das Restlicht wie früher da. Niemand steht vor einem schwarzen Bild.
- **Wirkung:** `StyleLights.finster` und `adapted` in `style/lights.ts`: engerer Kegel, kürzere Reichweite, weniger Streulicht, kaum Grundhelligkeit. Die Zahl der Lichter bleibt gleich.

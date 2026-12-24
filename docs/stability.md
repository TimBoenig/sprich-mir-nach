# Stabilität und Leistung

## Wenn etwas abbricht (`src/core/crash.ts`, Verdrahtung in `game.ts`)
- **Grafikkontext weg** (Treiber-Neustart): Spiel pausiert und läuft von selbst weiter, sobald das Bild zurück ist. Nach 8 s ohne Bild kommt die Tafel „Bandriss“.
- **Gesichtserkennung** hat einen eigenen Grafikkontext. Nach einem Ausfall wirft MediaPipe keinen Fehler, sondern findet nie wieder ein Gesicht. `webcamSensor.ts` baut sie deshalb bei `webglcontextlost` neu, beim zweiten Mal ohne Grafikkarte.
- **Story-Abschnitt wirft einen Fehler** (`game:stuck`): Tafel, dann neu ab diesem Abschnitt. Beim zweiten Mal an derselben Stelle ab dem letzten Checkpoint.
- **Kernteil scheitert 2 s am Stück**: Tafel, dann Neuladen. Fehler einzelner Module halten das Spiel nicht an.
- **Tab oder Browser abgestürzt**: Beim nächsten Start erscheint die Tafel statt des Titels.
- „Fehlerbericht kopieren“ enthält Abschnitt, Grafikkarte, Stufe, die letzten 12 Fehler und den Technik-Bericht. Er liegt nur in localStorage (`horrorgame.report.v1`) und wird nirgends hingeschickt.
- **Ziel lässt sich nicht greifen**: `s.interact` und `s.offer` fragen die Welt in jedem Bild nach dem jetzigen Gegenstand. Baut sie ihn zwischendurch neu (Raumvariante), wäre ein gemerktes Objekt für immer unerreichbar. Eigene `interaction.add`-Aufrufe deshalb mit `get object()`. Als Fangnetz zählt es auch, wenn jemand viermal in 8 s die Taste drückt, im selben Raum direkt davor steht und hinsieht, ohne dass etwas im Fadenkreuz liegt (`graspAnyway`, steht dann als „Fangnetz“ im Technik-Bericht).

## Technik-Bericht (`src/core/report.ts`)
Knopf „Technik-Bericht kopieren“ in der Pause, unter Einstellungen → Bild und auf der Tafel „Bandriss“. Der Text enthält Fassung (Name des gebauten Skripts), Grafikkarte, Stufe, Auflösung, Kerne, Speicher, Startdauer, je Abschnitt Bildrate, langsamstes Prozent und Rechenzeit, dazu Hänger ab 200 ms, Schritte der Automatik und Fehler. Keine Namen, keine Gerätenamen. Das Spiel sendet nichts von selbst. Eigene Zeilen: Bus-Ereignis `report:note`.

So liest man ihn: Ist die Rechenzeit fast so lang wie das ganze Bild (bei 40 Bildern/s sind das 25 ms), bremst der Prozessor, sonst die Grafikkarte.

## Speichern
`save.data.resume` wird zu Beginn jedes Story-Abschnitts gesichert; dort geht „Weiterspielen“ weiter. `checkpoint` bleibt der Rücksetzpunkt nach einem Scheitern.

## Grafikstufen (`src/core/quality.ts`, Einstellungen → Allgemein)
| | Niedrig | Mittel | Hoch | Ultra |
|---|---|---|---|---|
| Bildzeilen der Szene | 420 | 540 | 800 | 1200 |
| Ausgabe höchstens | 720 | 1080 | 1440 | 2160 |
| Kantenglättung | aus | 4x | 4x | 4x |
| Schatten | aus | 1024 | 1024 | 2048 |
| Lampen gleichzeitig (Decke/Punkt) | 5/3 | 10/6 | 10/6 | 14/9 |
| Kontaktschatten, sichtbarer Lichtkegel (Schritte) | aus | 10/8 | 12/14 | 20/26 |
| Spiegelungen auf dem Boden | aus | aus | an | fein |
| Staubkörner | 0 | 420 | 700 | 1200 |
| Texturen | 256 | 512 | 1024 | 1024 |
| Gesichtserkennung pro Sekunde | 20 | 30 | 30 | 30 |

Die Werte stehen in `src/world/style/quality.ts`. „Automatisch“ rät die Startstufe aus dem Namen der Grafikkarte (`guessLevel`) und misst danach. Liegt das Bild zweimal 5 s lang unter 48 fps, rechnet sie zuerst nur die Szene kleiner (85 %, dann 72 % der Bildzeilen, `SCALES`), das kostet keine neuen Shader. Reicht das nicht und liegt es unter 38 fps, geht sie eine Stufe herunter. Ein Schritt, der nichts bringt, wird zurückgenommen: Dann bremst der Prozessor, und das Bild soll nicht umsonst schlechter werden. Gespeichert in `graphicsFound` und `graphicsScale`. Ultra wählt nur der Spieler selbst. Alte Chip-Grafik (Intel UHD, HD, Iris ohne Xe) beginnt auf Niedrig.

**Erster Start**: Bevor das Titelbild erscheint, zeichnet das Spiel es bis zu 40-mal (höchstens 0,4 s) und nimmt das schnellste Bild. Passt die geratene Stufe nicht dazu, gilt gleich die nächste (`measuredLevel`), statt erst nach 10 s Ruckeln. Ultra wählt es nie. Das Ergebnis steht als „Startstufe“ im Technik-Bericht. Die Grenzen sind gerechnet, nicht auf schwachen PCs erprobt.

**Stufe wechseln im Spiel** (`Style.setQuality`): Andere Lampen und Schatten brauchen andere Shader. Sie werden nebenher übersetzt, so lange gilt die alte Stufe. Texturen folgen eine nach der anderen.

## Gemessen auf echter Hardware (23.12.2026, RTX 5070, Windows, Mittel, 1080p, Stand vor diesen Änderungen)
Die Grafikkarte brauchte im Schnitt 1 bis 6 ms je Bild, der Prozessor 6 bis 14 ms, auch in leeren Räumen. Ruckler von 100 bis 700 ms kamen von Shadern, die erst beim ersten Blick entstanden. Der Prozessor ist also der Engpass:
- `src/core/matrices.ts`: three.js rechnete in jedem Bild die Lage aller rund 12.400 Objekte neu. Jetzt nur noch, wenn sich Lage, Drehung, Größe oder Elternteil geändert hat. Wer eine `matrix` von Hand setzt, muss wie bisher `matrixAutoUpdate = false` und `matrixWorldNeedsUpdate = true` setzen. Unsichtbare Räume und Türen schlafen (`setAsleep`), reihum wacht je Bild ein Raum auf.
- Durchsichtige Materialien mit `DoubleSide` brauchen `forceSinglePass: true`, sonst prüft three.js den Shader in jedem Bild zweimal neu.
- Ein Material nie zugleich für `Mesh` und `InstancedMesh` benutzen, es wechselt sonst in jedem Bild den Shader.

## Regel für Lichter
Die Zahl sichtbarer Lichter muss gleich bleiben, sonst übersetzt three.js alle Shader neu (Standbild). Lichter über `intensity = 0` ausschalten, nicht über `visible`.

## Laden
- `index.html` zeigt sofort die Ladeanzeige `#laden` (DE/EN, eigenes Skript, läuft auch in alten Browsern und meldet, wenn das Spiel nicht geladen werden kann). `src/core/loading.ts` setzt den Fortschritt und nimmt sie nach dem ersten Bild weg.
- **Ladebildschirm**: Kassette mit drehenden Spulen, links Titel, Balken und wechselnde Sätze, an derselben Stelle wie im Hauptmenü. Er steckt ganz in `index.html`, damit er vor dem Spiel da ist. Das Spiel rechnet beim Start mehrere Sekunden am Stück, deshalb nur `transform` und `opacity` bewegen, alles andere bliebe stehen. Für lange Rechenstücke `loadingProgress(ziel, sekunden)` vorher aufrufen, der Balken läuft dann weiter. Nach 8 s öffnet der Aufkleber die Augen. Wer schneller durchs Menü klickt, sieht ihn noch einmal mit eigenem Satz (`loadingAgain`). Neue Sätze dort im Skript, immer Deutsch und Englisch.
- **Bilder nach Bedarf** (`src/world/build/lazyTexture.ts`): Schilder, Plakate, Flecken und Muster werden erst gemalt, wenn die Grafikkarte sie braucht, und danach aus dem Hauptspeicher geworfen. Die Malfunktion muss mehrfach laufen können und immer dasselbe ergeben (Zufall nur mit festem Startwert). Neue gemalte Bilder über `label`, `picture` oder `lazyTexture` anlegen, nicht mit einer eigenen Zeichenfläche.
- **Vorausmalen** (`src/world/game/warmup.ts`): je Durchlauf ein Bild für Räume bis zwei Türen weiter, höchstens 12 % der Zeit. Die Muster (Holz, Putz, Fliesen) malt ein eigener Thread (`style/malerWorker.ts`), das Ergebnis ist Punkt für Punkt gleich. Geht der Thread nicht, malt das Spiel selbst.
- **Wandschrift und Ähnliches**: Kostet ein Bild mehr als etwa 8 ms, malt es sich in kleinen Stücken: `paint` als Generator schreiben, mit `yield` nach je ein bis zwei Millisekunden, und `lazyTexture(…, 'stueckweise')` angeben (Beispiel: `gekritzel`, das vorher 20 bis 67 ms am Stück brauchte).
- **Shader in zwei Schritten** (`style/vorab.ts`): Erst nur, was im Titelbild zu sehen ist (`ctx.render.prepare`), dann das Titelbild zeigen und den Rest des Hauses in Stücken von wenigen Millisekunden hinter dem Menü übersetzen (`ctx.render.prepareRest`). Wer schneller durchs Menü ist, sieht die Ladeanzeige noch einmal (`Game.startGame`). Kann der Browser nicht nebenher übersetzen (`KHR_parallel_shader_compile` fehlt) oder springt man mit `?phase=` in einen Abschnitt, kommt alles vor dem Titel. Schluss ist erst nach 20 s ohne Fortschritt oder nach 2 Minuten (`whileMoving`). Der Technik-Bericht nennt beide Zeiten.
- Übersetzt werden auch Schatten (`orderShadows`), Figuren aus der Ferne ohne Mimik (`ohneMimik`), die eigenen Shader der Räume (`holdShaders`) und Requisiten, die erst später hingestellt werden (`game/spaeter.ts`). Vorher entstanden 17 Shader erst mitten im Spiel, jetzt in keinem der 52 Abschnitte mehr einer. Die Kamera muss dafür schon am Startplatz stehen, sonst gilt der falsche Blick.
- `vercel.json`: Stimmen, Filme und Modelle bleiben eine Stunde im Browser-Speicher.

**Materialien, die erst später auftauchen** (Bildschirme, Schein um Lautsprecher, Flecken, Sonnenlicht), stehen als Muster in `laterMaterials()` in `src/world/style/index.ts` und werden beim Start mit übersetzt. Kommt eine neue Art Material dazu, die erst mitten im Spiel in die Szene gelangt, dort ein Muster ergänzen. Material, Form (Normalen, UV) und `receiveShadow` müssen übereinstimmen, sonst ist es ein anderer Shader. `keepPrograms()` hält alles einmal Übersetzte fest, sonst wirft three.js einen Shader weg, sobald kein Material ihn gerade benutzt, und übersetzt ihn beim nächsten Mal neu.

**Stand die Seite kurz**, meldet das Mikrofon keinen Ausfall mehr (`MicAnalyzer.tick`): Die Töne warten dann nur in der Schlange. Bleiben sie danach noch eine halbe Sekunde aus, gilt es als Ausfall.

## Zeichenaufrufe
- `World.cullRooms()` blendet beim Zeichnen Räume aus, die durch keine Tür im Blickfeld liegen. `RoomRuntime.visible` (Licht, Veränderungen hinter dem Rücken) ändert sich dadurch nicht. Räume mit Requisiten außerhalb ihrer Wände bleiben stehen. Das gilt auch für Filmkameras vor dem Haus und für Türen zwischen zwei ausgeblendeten Räumen.
- Zweite Stufe (`World.hookScene`, `core/portals.ts`): In Nachbarräumen fällt jedes Mesh weg, das neben der Türöffnung hinter der Wand liegt, und die Kulisse vor dem Haus (`World.kulisse`) wird nur durch Fenster und Türen ins Freie gezeichnet. Das läuft über `layers`, nicht über `visible`, und endet vor den Schatten. Wer Dinge baut, die weit über ihre Hüllkugel hinausragen (eigener Shader, Animation), setzt `frustumCulled = false`, dann bleiben sie stehen.
- Neue Öffnungen brauchen einen Eintrag in `connections` oder `windows`, sonst ist dahinter nichts zu sehen.
- Gemessen am 23.12. auf Niedrig über alle Abschnitte: 15 % weniger Zeichenaufrufe, 9 % weniger Dreiecke, im besten Fall 37 % (act3.reverse) und 48 % (act1.tea). Das Bild ist gleich, nur durch die Ritzen geschlossener Türen scheint kein Tageslicht mehr.
- **Sammler** (`core/sammler.ts`): Fasst stehende Dinge eines Raums je Material zu einem Mesh zusammen und alles, was Schatten wirft, zu einem Schattenkörper. Die Originale bleiben im Raum, liegen aber auf Ebene 30 (`core/layers.ts`), die keine Kamera zeichnet. Vor jedem Bild wird verglichen: Was sich bewegt, versteckt, ausgehängt oder umgefärbt wurde, steigt im selben Bild aus. Man muss dafür nichts tun. Zwei Regeln: Strahlen zum Greifen oder Zielen über `greifStrahl()` anlegen, sonst treffen sie Gesammeltes nicht. Und `castShadow` ist bei Gesammeltem aus, ob es Schatten wirft, sagt dann `userData.imSchatten`.
- Gemessen auf Mittel gegen den Stand davor: vollster Blick in act1.start 909 und 573 Zeichenaufrufe, act4.door 983 und 672, act4.corridor 660 und 356. Im Schnitt über fünf schwere Abschnitte sind es rund 30 % weniger, die Rechenzeit im Spielfaden sinkt aber nur um etwa 9 %, weil teure Wechsel zwischen verschiedenen Materialien bleiben. Der Abgleich selbst kostet rund 0,1 ms je Bild. Auf Niedrig war kein klarer Gewinn an Rechenzeit messbar.
- `bake()` gibt Requisiten aus vier oder mehr Materialien einen gemeinsamen Schattenkörper (unsichtbares Mesh `nur-schatten`).
- Teuer bleiben die Figuren: rund 19 Meshes je Figur, im Schatten noch einmal so viele.

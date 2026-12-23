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
- **Bilder nach Bedarf** (`src/world/build/lazyTexture.ts`): Schilder, Plakate, Flecken und Muster werden erst gemalt, wenn die Grafikkarte sie braucht, und danach aus dem Hauptspeicher geworfen. Die Malfunktion muss mehrfach laufen können und immer dasselbe ergeben (Zufall nur mit festem Startwert). Neue gemalte Bilder über `label`, `picture` oder `lazyTexture` anlegen, nicht mit einer eigenen Zeichenfläche.
- **Vorausmalen** (`src/world/game/warmup.ts`): je Durchlauf ein Bild für Räume bis zwei Türen weiter, höchstens 12 % der Zeit. Die Muster (Holz, Putz, Fliesen) malt ein eigener Thread (`style/malerWorker.ts`), das Ergebnis ist Punkt für Punkt gleich. Geht der Thread nicht, malt das Spiel selbst.
- **Shader** werden während der Ladeanzeige übersetzt (`Style.prepare`), solange es vorangeht: Schluss ist erst nach 20 s ohne Fortschritt oder nach 2 Minuten (`whileMoving`). Nach 6 s sagt die Anzeige, dass nur der erste Start so lange dauert. Auch die Schatten-Shader (`warmShadows`) und die eigenen Shader der Räume (`holdShaders`) entstehen hier. Kommt ein Material erst später dazu, kostet es beim ersten Blick wieder einen Ruckler: Materialarten möglichst schon beim Bau der Welt anlegen.
- `vercel.json`: Stimmen, Filme und Modelle bleiben eine Stunde im Browser-Speicher.

**Materialien, die erst später auftauchen** (Bildschirme, Schein um Lautsprecher, Flecken, Sonnenlicht), stehen als Muster in `laterMaterials()` in `src/world/style/index.ts` und werden beim Start mit übersetzt. Kommt eine neue Art Material dazu, die erst mitten im Spiel in die Szene gelangt, dort ein Muster ergänzen. Material, Form (Normalen, UV) und `receiveShadow` müssen übereinstimmen, sonst ist es ein anderer Shader. `keepPrograms()` hält alles einmal Übersetzte fest, sonst wirft three.js einen Shader weg, sobald kein Material ihn gerade benutzt, und übersetzt ihn beim nächsten Mal neu.

**Stand die Seite kurz**, meldet das Mikrofon keinen Ausfall mehr (`MicAnalyzer.tick`): Die Töne warten dann nur in der Schlange. Bleiben sie danach noch eine halbe Sekunde aus, gilt es als Ausfall.

## Zeichenaufrufe
- `World.cullRooms()` blendet beim Zeichnen Räume aus, die durch keine Tür im Blickfeld liegen. `RoomRuntime.visible` (Licht, Veränderungen hinter dem Rücken) ändert sich dadurch nicht. Räume mit Requisiten außerhalb ihrer Wände bleiben stehen. Das gilt auch für Filmkameras vor dem Haus und für Türen zwischen zwei ausgeblendeten Räumen.
- Zweite Stufe (`World.hookScene`, `core/portals.ts`): In Nachbarräumen fällt jedes Mesh weg, das neben der Türöffnung hinter der Wand liegt, und die Kulisse vor dem Haus (`World.kulisse`) wird nur durch Fenster und Türen ins Freie gezeichnet. Das läuft über `layers`, nicht über `visible`, und endet vor den Schatten. Wer Dinge baut, die weit über ihre Hüllkugel hinausragen (eigener Shader, Animation), setzt `frustumCulled = false`, dann bleiben sie stehen.
- Neue Öffnungen brauchen einen Eintrag in `connections` oder `windows`, sonst ist dahinter nichts zu sehen.
- Gemessen am 23.12. auf Niedrig über alle Abschnitte: 15 % weniger Zeichenaufrufe, 9 % weniger Dreiecke, im besten Fall 37 % (act3.reverse) und 48 % (act1.tea). Das Bild ist gleich, nur durch die Ritzen geschlossener Türen scheint kein Tageslicht mehr.
- `bake()` gibt Requisiten aus vier oder mehr Materialien einen gemeinsamen Schattenkörper (unsichtbares Mesh `nur-schatten`).
- Teuer bleiben die Figuren: rund 19 Meshes je Figur, im Schatten noch einmal so viele.

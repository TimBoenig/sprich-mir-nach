# Stabilität und Leistung

## Wenn etwas abbricht (`src/core/crash.ts`, Verdrahtung in `game.ts`)
- **Grafikkontext weg** (Treiber-Neustart): Spiel pausiert und läuft von selbst weiter, sobald das Bild zurück ist. Nach 8 s ohne Bild kommt die Tafel „Bandriss“.
- **Gesichtserkennung** hat einen eigenen Grafikkontext. Nach einem Ausfall wirft MediaPipe keinen Fehler, sondern findet nie wieder ein Gesicht. `webcamSensor.ts` baut sie deshalb bei `webglcontextlost` neu, beim zweiten Mal ohne Grafikkarte.
- **Story-Abschnitt wirft einen Fehler** (`game:stuck`): Tafel, dann neu ab diesem Abschnitt. Beim zweiten Mal an derselben Stelle ab dem letzten Checkpoint.
- **Kernteil scheitert 2 s am Stück**: Tafel, dann Neuladen. Fehler einzelner Module halten das Spiel nicht an.
- **Tab oder Browser abgestürzt**: Beim nächsten Start erscheint die Tafel statt des Titels.
- „Fehlerbericht kopieren“ enthält Abschnitt, Grafikkarte, Stufe und die letzten 12 Fehler. Er liegt nur in localStorage (`horrorgame.report.v1`) und wird nirgends hingeschickt.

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

Die Werte stehen in `src/world/style/quality.ts`. „Automatisch“ rät die Startstufe aus dem Namen der Grafikkarte (`guessLevel`) und geht eine Stufe herunter, wenn das Bild zweimal 5 s lang unter 38 fps liegt. Bringt das keine 12 %, geht es zurück. Die gefundene Stufe wird gespeichert (`graphicsFound`). Ultra wählt nur der Spieler selbst. Bildraten sind auf echten Grafikkarten nicht gemessen.

## Regel für Lichter
Die Zahl sichtbarer Lichter muss gleich bleiben, sonst übersetzt three.js alle Shader neu (Standbild). Lichter über `intensity = 0` ausschalten, nicht über `visible`.

## Laden
- `index.html` zeigt sofort die Ladeanzeige `#laden` (DE/EN, eigenes Skript, läuft auch in alten Browsern und meldet, wenn das Spiel nicht geladen werden kann). `src/core/loading.ts` setzt den Fortschritt und nimmt sie nach dem ersten Bild weg.
- **Bilder nach Bedarf** (`src/world/build/lazyTexture.ts`): Schilder, Plakate, Flecken und Muster werden erst gemalt, wenn die Grafikkarte sie braucht, und danach aus dem Hauptspeicher geworfen. Die Malfunktion muss mehrfach laufen können und immer dasselbe ergeben (Zufall nur mit festem Startwert). Neue gemalte Bilder über `label`, `picture` oder `lazyTexture` anlegen, nicht mit einer eigenen Zeichenfläche.
- **Vorausmalen** (`src/world/game/warmup.ts`): je Durchlauf ein Bild für Räume bis zwei Türen weiter.
- **Shader** werden während der Ladeanzeige übersetzt (`Style.prepare`), höchstens 20 s lang. Kommt ein Material erst später dazu, kostet es beim ersten Blick wieder einen Ruckler: Materialarten möglichst schon beim Bau der Welt anlegen.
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

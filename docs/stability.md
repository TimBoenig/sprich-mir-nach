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
| | Niedrig | Mittel | Hoch |
|---|---|---|---|
| Bildzeilen der Szene | 420 | 540 | 720 |
| Ausgabe höchstens | 720 | 1080 | 2160 |
| Schatten, Lichthöfe, Kantenglättung | aus | an | an |
| Lampen gleichzeitig (Decke/Punkt) | 5/3 | 10/6 | 10/6 |
| Gesichtserkennung pro Sekunde | 20 | 30 | 30 |

„Automatisch“ beginnt mit Mittel und geht auf Niedrig, wenn das Bild zweimal 5 s lang unter 38 fps liegt. Bringt das keine 12 %, geht es zurück.

## Regel für Lichter
Die Zahl sichtbarer Lichter muss gleich bleiben, sonst übersetzt three.js alle Shader neu (Standbild). Lichter über `intensity = 0` ausschalten, nicht über `visible`.

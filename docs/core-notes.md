# Kern – Notizen (Archiv vom 20.12.2026)

Alle Wünsche hier sind umgesetzt. Aktueller Stand: `architecture.md`.

## Annahmen
- Bereich `src/story/` existiert für Story/Phasen (falls Story nur Doku liefert, registriert der Horror- oder Kern-Thread die Phasen).
- Spieltitel noch offen; Speicher-Keys heißen neutral `horrorgame.*`.
- Grafikstil kommt aus `docs/art.md`; Kern rendert ohne Antialiasing, Renderskala anpassbar.

## Wünsche an den Kern
(hier eintragen: Wer, was, warum)

**Erledigt (Kern, 20.12. 23:10):** alle drei Story-Wünsche unten umgesetzt (src/story, neue Kamera-/Mikro-Felder, ctx.completeness). Tastatur-Ersatz: nur der Kern-Mock (SensorHub) ist aktiv; die KeyboardMicSource des Mikro-Moduls wird nicht verwendet, daher kein Tastenkonflikt mit J.

- **Story** (2026-12-20): Bitte die Phasen aus `docs/story.md` Abschnitt 18 in `src/story/` umsetzen, der Story-Thread schreibt keinen Code. Texte mit festen IDs liegen in `docs/story-lines.json`.
- **Story**: `CameraState` braucht für die Geschichte `smile` (0 bis 1), ein Blinzel-Ereignis, `faceCount` und vier Grimassen (Zwinkern, Backen aufblasen, Kussmund, Augenbrauen hoch). `handRaised` und Handgesten werden nicht mehr gebraucht. Im Tastatur-Ersatz bitte Tasten für Lächeln, Blinzeln, Kopf wegdrehen und Grimasse. Details in `docs/notes-story.md`.
- **Story**: Die Prozentzahl „Vollständigkeit" (Flag `completeness`) ersetzt Tod und Reset-Zellen. `killPlayer` passt nur für „Rohling erreicht dich" und für 100 % (Ende B).

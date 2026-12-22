# Bilder im Haus

Fotos, Porträts, Plakatmotive, Postkarten und Kinderzeichnungen liegen als WebP in `public/bilder/` (zusammen rund 1 MB). Alle Menschen darauf sind erfunden. Erzeugt mit ElevenLabs (Modell gpt-image-2.5-sunburst), eingebaut am 22.12.2026.

## Wie es im Spiel läuft

- `src/world/build/bilder.ts` lädt jede Datei einmal, nebenbei und mit niedriger Priorität. Bis sie da ist, hängt das gemalte Bild aus `gemalt.ts`. Fehlt eine Datei, bleibt es dabei. Nichts wartet auf ein Bild.
- Ein Verweis ist der Dateiname, bei Bögen mit Feldnummer: `'ausflug'`, `'stimmen:8'`. Bögen stehen in `BOEGEN`.
- `FASSUNGEN` legt fest, ab welchem Verfall eine andere Fassung hängt. `wechselBild()` in `props/registry.ts` tauscht nur, wenn der Spieler gerade nicht hinsieht.
- Alles wird beim Malen abgedunkelt (`abdunkeln`), weil das Taschenlicht helle Abzüge ausfrisst.
- In der Mappe zeigt `showDoc(titel, text, bild)` das Foto auf dem Blatt. Welches Fundstück welches Bild hat: `DOC_BILD` in `src/story/extras/clues.ts`.

## Was es gibt

| Datei | Motiv | Wo |
|---|---|---|
| `stimmen`, `stimmen_leer` | Gäste 0408 bis 0416, heil und mit leeren Gesichtern | Wand „Unsere Stimmen“, Akte 0416 |
| `gaeste`, `gaeste_leer` | weitere Porträts, Feld 8 bleibt frei | Requisite `foto` mit `art: 'bildnis'` |
| `ausflug`, `_2`, `_3`, `_4` | Betriebsausflug, jedes Mal ist einer mehr da | Flure |
| `chor`, `chor_2` | Chor, später ohne Gesichter | Foyer |
| `kinderfunk`, `_2`, `juna` | Juna am Mikro und als Porträt | Wartezimmer, Junas Zimmer, Zeitung |
| `kinder`, `kinder_2` | sechs Kinderzeichnungen, später falsch | Requisite `zeichnung` |
| `haus`, `haus_2` | Ansichtskarte vom Studio | Einladung, Foyer |
| `landschaft`, `ruhe` (je mit `_2`) | Gemälde und Plakat, die sich ändern | Wände |
| `konzert`, `stimme`, `sonni` | Plakatmotive, Schrift kommt zweisprachig aus dem Code | Foyer und Flure |
| `titel`, `kontaktbogen`, `technik`, `weihnacht`, `doppelt` | Zeitschrift, Kontaktabzüge, Gruppenfotos | verteilt |
| `gaeste_wand` | 32 Passbilder erfundener Gäste, 8 mal 4 | Finale „Die Wand“ (`src/film/wand.ts`) |

`docs/art/titelbild.jpg` ist ein Werbebild für die Steam-Seite und wird im Spiel nicht geladen.

## Neues Bild

1. Rohbild erzeugen. Keine Schrift ins Bild, sie muss zweisprachig aus dem Code kommen.
2. Rohbild in einen Ordner legen, in `tools/bilder/build.sh` eine Zeile ergänzen, `bash tools/bilder/build.sh <rohordner> [Name …]` aufrufen (braucht ImageMagick).
3. In `levels/kleinigkeiten.ts` als `foto`, `bild` oder `zeichnung` mit `bild: 'name'` aufhängen.
4. `npx vitest run tests/bilder tests/world` und ein Bild ansehen, auch im Taschenlicht.

Erfahrungen: Mehrere Menschen auf einem Bogen (3 mal 3) in einem Bild zu erzeugen ist am günstigsten und bleibt einheitlich. Für eine Nachtfassung das fertige Bild bearbeiten lassen statt neu zu erzeugen, dann stimmt alles andere überein. Ein neues Bild kostet rund 40 Credits, eine Bearbeitung rund 160 (Listenpreis). Auf Symbole achten, die an den Nationalsozialismus erinnern könnten, zum Beispiel schwarze Sonnen mit Strahlen.

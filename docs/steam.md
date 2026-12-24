# Steam-Seite: Texte, Bilder, Trailer

Alles für die Seite entsteht aus dem Spiel selbst und lässt sich nach jeder Änderung neu aufnehmen. Texte zum Einfügen: `tools/steam/texte/`. Entwurf mit Zeitplan: https://claude.ai/artifact/5s71D4eckw7LJCpAVWiSVb

```bash
npx vite build                                                        # einmal, danach überall --no-build
node tools/steam/texte.mjs   --out <ordner>                           # Texte mit eingesetztem Titel
node tools/steam/bilder.mjs  --out <ordner> --no-build                # Werbebilder, Logo, Symbole, Screenshots
node tools/steam/trailer.mjs --out <ordner> --no-build --lang en      # Trailer in 1920x1080 (seit 23.12. nur Deutsch: --lang de)
```

`--nur <name>` nimmt nur einzelne Bilder oder Szenen auf, `trailer.mjs --nur-schnitt` schneidet ohne neuen Dreh, `--nur-ton` mischt nur den Ton neu. `trailer.mjs` überspringt fertige Szenen: nach Änderungen am Spiel `--neu` oder einen leeren Ordner nehmen.

| Datei | Inhalt |
|---|---|
| `tools/steam/titel.json` | **der Spieltitel**, einzige Stelle. Schriftzug, Bilder, Trailer und Texte ziehen ihn von hier. Der Titel im Spiel selbst (Menü, Schild im Sendesaal) steht in `src/i18n/en.ts` und `docs/story-lines.en.json` |
| `szenen.mjs` | Szenen: Abschnitt, Zeitpunkt, Kameraweg |
| `schnitt.mjs` | Schnittliste, Einblendungen, Stimmen, Musik. 80 s: Vorspiel, fröhliche Werbung von 1979, Kipp-Moment, ab 31 s Montage auf Schlag, ab 54 s die Inventur, ab 70 s Titel |
| `musik.py` | Musik des Trailers, selbst gerechnet (keine ElevenLabs-Musik, Lizenz), auf die Zeiten in `schnitt.mjs` komponiert. Das Motiv kommt aus `tools/sound/nachsprechen.py`, wie die Schlussmusik des Spiels. Braucht `numpy` und `scipy`. Wer Schnittzeiten ändert, ändert sie dort mit |
| `aufnahme.mjs` | dreht Bild für Bild, unabhängig vom Tempo des Rechners |
| `schrift.mjs` | Schriftzug und Stil |

## Regeln von Steam (geprüft 23.12.2026)
- Werbebilder: nur Titel und Bild, kein weiterer Text. Deshalb blendet die Szene `plakat` alle Schilder aus. Das große Bibliotheksbild (`bibliothek_hero`) trägt gar keine Schrift.
- Screenshots: mindestens fünf, 1920x1080, nur echtes Spiel. Der erste Trailer soll vor allem Spiel zeigen und ohne Ton verständlich sein.
- Beschreibung ohne Links. Bilder darin unter 5 MB, zusammen unter 15 MB.
- Quellen: [Bilder](https://partner.steamgames.com/doc/store/assets/standard), [Bibliothek](https://partner.steamgames.com/doc/store/assets/libraryassets), [Regeln](https://partner.steamgames.com/doc/store/assets/rules), [Trailer](https://partner.steamgames.com/doc/store/trailer), [Texte](https://partner.steamgames.com/doc/store/page/description), [Fragebogen](https://partner.steamgames.com/doc/gettingstarted/contentsurvey).

## Drehen
- `hell` in einer Szene ist die Bildhelligkeit aus den Einstellungen des Spiels (höchstens 1.5). Dunkle Szenen brauchen sie, auf Steam sieht man sie klein und bei Tageslicht.
- Figuren stellt `T.put`, `T.gehe` versetzt sie jedes Bild ein Stück, dann laufen sie von selbst. `{ zustand: 'leer' }` zeigt Gäste gekippt, `{ color: 'paper' }` ist die Kopie.
- Vorher klein ansehen (640x360, drei Bilder je Szene), dann erst groß drehen: 1920x1080 kostet mit vier Arbeitern rund eine Sekunde je Bild, der ganze Trailer etwa 40 Minuten.

## Kurze Hochkant-Clips
```bash
node tools/steam/trailer.mjs --clip stimme --lang de --size 1080x1920 --out <ordner> --no-build   # zum Ansehen reicht 540x960
```
- Clips stehen in `clips.mjs` (Felder wie `schnitt.mjs`, dazu `KARTEN` und `BALKEN`): `stimme`, `hinterdir`, `augenzu`, `blinzeln`, `laecheln`, `inventur`, `aufruf`. Ideen, Texte zum Posten und Zeitplan: https://claude.ai/artifact/TzxytXHc8JzhwTEh95RCef
- Das stärkste Bild und der erste Satz stehen ab dem ersten Bild da, der Titel kommt erst am Schluss. Schrift bleibt zwischen 17 und 77 % der Höhe, darunter und darüber liegen die Knöpfe der Apps. Gesichter nicht verdecken: `lage: 'unten'`.
- Hochkant sieht man seitlich nur etwa ein Drittel: Figuren mittig stellen, bei verteilten Lichtern schwenken (`abzaehlen` statt `inventur`).
- Beim ersten Anblick einer Figur gibt die Taschenlampe nach (`grusellicht.md`). `anlauf` lässt das vor dem ersten Bild vorbeigehen.
- Alle Clips werden auf -14 LUFS gebracht. 540x960 schafft ohne Grafikkarte etwa 3 bis 5 Bilder je Sekunde.

## Beim Nachführen
- Behauptungen in `texte/` müssen im Spiel stimmen (Enden, Schwierigkeitsgrade, Bedienung, was gespeichert wird). Steam prüft die Version gegen die Beschreibung.
- Neue KI-Inhalte (Stimmen, Bilder, Videos) in der KI-Angabe nachtragen, in beiden Sprachen.
- Die Anzeige zeigt im Testmodus „Tasten“ hinter Kamera und Mikro. Die Aufnahme schreibt dort „an“, wie es mit echten Geräten aussieht.

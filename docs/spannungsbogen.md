# Spannungsbogen und das eigene Gesicht (23.12.)

Tims Auftrag: von 6,5 auf 8 von 10. Lieber wenige unvergessliche Schrecks als viele. Jeder Abschnitt hat einen Platz in der Kurve (`src/horror/bogen.ts`), sieben volle Schläge tragen das ganze Spiel: der Spiegel kippt, Margit in der Küche, das letzte Dia, das Gruppenbild, das Glas, der eigene Platz, der Morgen reißt. Dazwischen wird es still.

**Im toten Glas (`act3.tv`).** Statt eines Knalls: Der Fernseher geht aus, und man sieht sich selbst darin, wie in jedem schwarzen Bildschirm. Das Spiegelbild hängt etwas nach, dann immer mehr, dann folgt es nicht mehr. Es hat die Augen zu, während man es ansieht. Es kommt näher und sagt mit der eigenen Stimme den Satz vom Telefon: Ich bin gleich bei dir. Hinter ihm sitzt jemand. Schwarz. Mit der Lampe sitzt er wirklich da: die Kopie, auf dem Sofa, mit denselben geschlossenen Augen.

**Die drei Bilder (`act4.morning`).** Im hellen, falschen Morgen, wenn man fast fertig ist, hängen in den drei Rahmen eigene Bilder: vorn das Lächeln vom ersten Tag, dahinter zwei der Momente, in denen man erschrocken ist, mit der echten Uhrzeit. Niemand sagt etwas dazu. Es ist ein Fehler im Gang wie jeder andere, man muss umkehren.

**Die Kopie als roter Faden.** Zwischen diesen Szenen sieht man sie wenige Male, jedes Mal anders, und jedes Mal kann sie mehr: erst zwei Augen im Dunkeln, dann sitzt sie neben einem, geht wie man selbst, holt sich den Blick, spricht mit der eigenen Stimme und hält einem zuletzt die Tür auf. Die Reihenfolge steht in `docs/dread.md`. Sie ersetzt dafür vier beliebige Figuren.

**Drei Momente mit eigener Stimme und eigenem Gesicht (`act2.foley`, `act3.blindwalk`, `act3.smilegate`).** Seit Fassung 10, siehe `docs/story.md`, Abschnitt 32. Ihre Schrecks `film_schrei`, `zahl_hier`, `bild_ernst` und `bild_hinten` sind in `bogen.ts` als `loch` eingetragen: Der Ton zieht sich zurück, statt zu knallen. Laut ist dabei nur der Spieler selbst.

## Technik

- Stufen, Schläge und Regie: `docs/horror.md`. Auftritte der Figuren: `docs/dread.md`.
- `extras/spiegelung.ts` (Schluss von `act3.tv`): Der tote Fernseher spiegelt den Spieler. Zeiten in `ABLAUF`, `nachlauf` lässt das Bild unmerklich zurückfallen, `Nachbild` hält die letzten sechs Sekunden und findet das Bild mit geschlossenen Augen. Ohne Kamera und im Streamer-Modus ein Schattenriss, der Maus und Stick folgt. Alle Flächen werden im `finally` verworfen. Test: `tests/story.spiegelung.test.ts`.
- `act4.morning`, `eigeneBilder`: Beim Stand 2 hängen einmal die Schreckbilder des Spielers in den drei Rahmen (Dienst `andenken`, Requisite `bild` hat dafür `setTexture`). Richtig ist umkehren. Ohne Kamera kommt stattdessen ein gewöhnlicher Fehler.
- Schrecks in Szenen weiter mit `shock(s, id, stärke)`. Ob es knallt, entscheidet `src/horror/bogen.ts` nach der id.

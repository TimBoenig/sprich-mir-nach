# Entscheidungen, Zurückspulen, die erste Aufnahme (`src/weichen`)

Gründe, nach dem Abspann noch einmal zu spielen, ohne Szenen zu strecken. Alles hängt an Bus-Ereignissen und Diensten. Keine Szene, kein Raum und keine Sprechzeile gehört hierher.

## Entscheidungen

- 14 Stellen in `defs.ts`. Jede liest beim Verlassen ihres Abschnitts die Schalter, die die Geschichte ohnehin setzt (`entschieden`). Es zählt nur, wer weitergeht: Scheitern, Zurückspulen, Hauptmenü und 100 % zählen nicht.
- Übersicht im Hauptmenü ab dem ersten Ende und nach jedem Ende (nach dem Album, vor dem Protokoll). Gesehenes steht mit Folge da, Ungesehenes nur als Andeutung, nicht Erreichtes als `???`. In der Pause gibt es sie absichtlich nicht.
- **Neue Entscheidung in der Geschichte:** Zeile in `WEICHEN` und Texte (DE, EN) in `lines.ts`. Nur eintragen, was wirklich eine Folge hat. Wird ein Schalter umbenannt, hier nachziehen, sonst fehlt die Stelle still.
- Gibt es keine echte Wahl, gehört sie nicht hinein: Margit kommt immer frei, deshalb fehlt sie.

## Zurückspulen

- Zu Beginn jeder Entscheidung wird der Spielstand aufgehoben (`sprich.band.v1.<Spielstand>`), gebunden an den Durchgang. Ein neues Spiel überspielt das Band.
- Nach dem ersten Ende steht an jeder erreichten Stelle „Hierhin zurückspulen“ (zweimal drücken). Danach geht es wie bei „Weiterspielen“ weiter. Kalibrierung, Schwierigkeit und gesehene Enden bleiben von heute.

## Die erste Aufnahme

- `spur.ts` schreibt in den Abschnitten aus `AUFTRITTE` mit, wo der Spieler geht (Zeit und Ort, nur Zahlen, nur auf dem Gerät). Mit dem Ende wird das zur „ersten Aufnahme“.
- Beginnt danach ein neues Spiel, erscheint der eigene Körper als Bandbild (`gestalt.ts`), geht ein Stück des alten Wegs, sieht den Spieler an und legt einen Zettel hin. Der Text richtet sich nach der letzten Wahl an der nächsten Entscheidung. Ohne passende Aufzeichnung sucht sie sich einen freien Weg.
- Sie kommt nur, wenn Ruhe ist (keine Situation, keine Sprechzeile, kein Menü, Platz im Bild), höchstens zweimal je Zettel. Sie ist nicht fest, kostet nichts und hält niemanden auf. Beginnt eine Situation, löst sie sich auf.
- Ab fünf von acht Zetteln steht sie an der Tür neben dem Spieler (Andenken −10 %) und geht in Ende A mit hinaus.

## Prüfen

- `npx vitest run tests/weichen.test.ts`
- `npm run playtest -- --mode zweit`: zweiter Durchgang, unter „Spuk“ steht `ich_n3` (Auftritt) und `zettel_n3` (liegt).
- `node tools/playtest/ich.mjs act3.tv --at wartezimmer,2,5,0`: Bilder eines Auftritts. `window.__weichen` im Debug-Modus.

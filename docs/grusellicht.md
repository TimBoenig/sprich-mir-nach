# Licht in gruseligen Momenten (`src/grusellicht`, 23.12.)

Tims Wunsch: Das Licht soll das Spiel viel gruseliger machen. Ziemlich dunkel, mit Flackern, und Figuren nicht „so komplett im Hellen“. Was wichtig ist, muss man trotzdem erkennen. Akt 1 und der falsche Morgen bleiben hell, davon lebt der Kontrast.

## Was der Spieler sieht

- **Figuren im Halbschatten:** Das Taschenlicht streift sie nur, von rechts unten aus der Hand. Ab vier Metern sind sie ein Umriss vor der hellen Wand, aus der Nähe liegt eine Gesichtshälfte im Dunkeln. Nur das Taschenlicht ist betroffen: Hauslicht, Sonne und der Blitz der Sofortbildkamera zeigen sie ganz.
- **Auftritt:** Sieht man eine Figur zum ersten Mal, sinkt die Lampe ab, und hinter ihr springt dreimal kurz eine tote Deckenlampe an. Danach zwei Sekunden Halbdunkel, dann erholt sich das Licht. Höchstens alle 40 Sekunden, je Figur und Abschnitt einmal.
- **Schrecks:** nach einem `schlag` ganz dunkel, dann fängt sich die Lampe mühsam. `stich` ist ein kurzer Einbruch, beim `loch` sackt das Licht ohne Flackern weg.
- **Zeichen** (Klopfen, Schritte, Kratzen): Die Lampe zögert einmal. In Abschnitten der Stufe `aufbau` hat sie dazu alle 27 bis 63 Sekunden einen Wackelkontakt.
- **Das Haus** ist nachts insgesamt dunkler (`HOUSE` in `world/game/finster.ts`).

## Regeln

- Kurven stehen in `MOMENTE`, das Grundlicht je Stufe des Spannungsbogens in `GRUND` (`regie.ts`, reine Rechnung).
- Läuft eine Situation (Augen zu, Lauschen, `situation.on`), gibt es weder Auftritt noch Zeichen noch Wackelkontakt. Nur Schrecks dürfen dort ans Licht.
- Aus in Akt 1, am Tag, in den Enden und in Räumen mit Tag `sicher`. In finsteren Räumen bleibt die Lampe fast voll.
- Nie mehr als drei Lichtsprünge nach oben je Sekunde (Test).
- **„Flackern und Blitze reduzieren“** (`reduceFlashes`, Einstellungen, Reiter „Komfort“): Statt zu flackern, wird das Licht einmal langsam dunkler und wieder heller, keine zuckende Deckenlampe, kein Wackelkontakt. Auch die Röhren des Verfalls (`lampFlicker`) stehen dann still. Wirkt sofort, ohne Neustart.

## Technik

- `style.lights`: `fackel` und `hauslicht` (Anteile, 1 normal), `scheu` (0 bis 1, Halbschatten der Figuren), `ruhig`. Nur dieses Modul schreibt sie.
- Halbschatten: `SCHEU` in `style/figurShader.ts`. Erkannt wird die Taschenlampe am Abfall von genau 1 (`LIGHTS_PARS` in `materials.ts`). Gilt für alle Materialien mit `figur: true`. Ausgenommen sind die Augen der Kopie (`sbAuge`): Sie werfen das Taschenlicht zurück, der Blick steht auch im dunklen Gesicht.
- Die Deckenlampe ist eine vorhandene Lampe des Raums (`Lamp.setZucken`), sie kommt also immer aus einer sichtbaren Leuchte, und die Zahl der Lichter bleibt gleich. `lampeHinter` sucht sie aus. Passt keine, gibt nur die Taschenlampe nach.
- Räume gelten während eines Moments weiter als dunkel oder hell wie vorher (`roomLightsOn`), Spielregeln ändern sich nicht.
- Ansehen: `node tools/playtest/licht.mjs`, im Debug-Modus `__licht.moment('auftritt')`. Tests: `tests/grusellicht.test.ts`.

## Offen

Bilder stammen aus dem Rechner ohne Grafikkarte. Wirkung auf echten Bildschirmen, Bildrate und das Zusammenspiel mit dem Ton sind nicht geprüft.

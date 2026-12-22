# Figuren (Fassung 4, 22.12.)

Tims Urteil über Fassung 3 (Puppe im Kittel mit Gipsmaske): schlechtes Modell, und schon vor dem Kippen eine Horrorfigur. Seither gibt es echte menschliche Körper in zwei Zuständen. Bild: `docs/art/figuren-fassung4.jpg`.

| Zustand | Wann | Aussehen |
|---|---|---|
| **heil** | Verfall unter 0.3, also Akt 1 | Gäste von 1979: Herr im braunen Anzug, Dame im petrolfarbenen Kleid. Freundliches Gesicht, ruhige Haltung, kein Nummernschild |
| **leer** | ab Verfall 0.3, also ab dem Kippen | Dieselben Leute: grau, hager, nasses Haar vor dem Gesicht, weiße Augen, verdreckte Kleidung, lange Finger, 7 % größer, Schild „ANDENKEN“ |

Gewechselt wird nur, wenn der Spieler wegsieht, blinzelt, weit weg ist oder den Raum gerade betritt. Starrt er neun Sekunden lang, geschieht es vor seinen Augen. Passt zur Geschichte: Die Rohlinge waren Gäste.

## Im Code

- `src/world/style/figur.ts`: lädt `public/figur/*.bin` und `*.webp`, Klasse `Figur` (ein Netz mit 20 Gelenken, Füße inbegriffen, vier Gesichtsformen `zu`, `offen`, `laecheln`, `schrei`). Ab 5 m wird ein grobes Netz mit rund 6 000 statt 24 000 Dreiecken gezeichnet.
- `src/world/style/gestalten.ts`: `createGestalt(materials, { wer, leer, variant, pose … })`, Haltungen `POSES`, `HEILE_POSES` für vorher, `STANDING_POSES` für nachher. `variant: 'verhuellt'` legt ein Laken darüber.
- `src/world/style/gestaltMotion.ts`: Bewegung, Mimik und der Wechsel heil/leer (Abschnitt Bewegung). `setFace('zu' | 'offen' | 'schrei' | null)`: `offen` ist aufgerissene Augen und Grinsen, `schrei` der ausgerenkte Kiefer.
- `src/world/style/gang.ts`: Beine aus Fußzielen und die Schrittbilder, reine Rechnung (`tests/gang.test.ts`).
- Requisiten `rohling` (Parameter `wer: 'herr' | 'dame'`, sonst nach der ID) und `schlaefer`.
- Links (`shoulderL` …) liegt bei -X, die Figur schaut nach +Z. Gelenke haben in Ruhe keine Drehung, die Arme hängen.
- Testszene: `/src/world/style/demo/gestalten.html?wer=dame&decay=0.9&pose=haengend&shot=nah`, mit `decay=0.05` heil.

## Morgenroth

Tims Urteil vom 22.12.: Der Vater im Keller sah aus wie jeder andere Geist. Seither hat er einen eigenen Körper (`wer: 'morgenroth'`, `public/figur/morgenroth.*`): alter Mann, weißes Haar und Bart bis auf die Brust, Strickjacke mit Mottenlöchern, wie er auf dem Titelbild der Zeitschrift aussah, nur Jahrzehnte später. Er wird nie `leer` und trägt kein Schild.

- `src/world/props/morgenroth.ts`: Requisite `morgenroth` (api: `kopf`, `kopfhoerer`, `mitsprechen`, `hand`, `finger`, `traene`, `wach`) und `gespinst`, das Tonband um Mann und Sessel mit dem Stamm in den Schacht (`world.md`, „Archiv“). Der ganze Raum läuft und steht mit der Szene (`werk()` in `vater.ts`).
- Haltung `versunken`. Er kippt nie nach dem Spieler und schaut ihn nie an, bis er in Ende C die Augen öffnet.
- In `vorlagen.py`: `bart`, `alt` (Falten, Flecken), `strick`, und bei der Frisur `frei` (hält Strähnen vom Gesicht weg).

## Einmalige Figuren

Tims Wunsch vom 22.12. nach der Vater-Szene: viel mehr davon, nichts, was sich wiederholt. Wichtige Figuren bekommen nie das Standardmodell. Neben Morgenroth haben vier einen eigenen Körper:

| Figur | Aussehen | Was es erzählt | Im Code |
|---|---|---|---|
| **Margit** (0416) | leer: über Augen und Nase ist glatte Haut gewachsen, ein halber Mund ist übrig, am Rand Gips, die Brille hängt an der Kette. heil: Lehrerin um die 60 mit Dutt, Brille, Strickjacke, Karorock | Das Haus hat ihr Gesicht. Wer ihr Maske und Namen gibt, bekommt sie zurück | `wer: 'margit'`, api `maske(an)`, Geste `mahnen` |
| **Die Kopie** (0417) | Kapuzenpullover wie jemand von heute, unter 30 % aus Vorspannband und Tonband gewickelt, unter 50 % halb fertig, darüber ganz. Ab 50 % trägt sie das Webcam-Bild des Spielers | Man sieht, wie viel man schon hergegeben hat | `wer: 'kopie'` oder `color: 'paper'`, `kopieStand.prozent` in `zubehoer.ts` |
| **Der Lauscher** (`act3.decoy`) | glatte Haut statt Augen, vernähter Mund, vier Hörtrichter aus Messing | Er ist blind. Die Trichter klappen dorthin, wo es laut war, auf ihn selbst schaut er nie | `wer: 'lauscher'`, api `horche(x, z, sekunden)` |
| **Der Nachhall** (`act4.echo`) | Stamm aus Tonband, 2,4 m, elf Gesichter und sechs Arme stecken darin. Er gleitet | Was von allen übrig ist. Auf jeden lauten Ton gehen die Münder nacheinander auf, wie ein Echo | Requisite `nachhall`, api `rufe(stärke)` |

- Fester Zustand (`EIGEN` in `gestalten.ts`): Lauscher und Kopie sind immer `leer`, Morgenroth immer `heil`. Margit wechselt wie die Gäste, in ihren Szenen bestimmt `setZustand('heil' | 'leer' | null)`.
- Juna sagt über die Kopie „blass wie Papier“, und im Spiel darf man genau sie nicht ansehen. Sie muss deshalb in jeder Stufe hell bleiben.
- Das Webcam-Bild auf der Kopie läuft über `MirrorFace` wie im Spiegel: nur im Grafikspeicher, nie gespeichert, nicht im Streamer-Modus, ohne Kamera gemaltes Gesicht.
- Bauen: `zugewachsen` (Haut über dem Gesicht), `dutt`, `kapuze`, `band` (Stufen, je ein Bild `_band`, `_halb`) in `vorlagen.py`. Zubehör wie Brille, lose Bänder und Trichter entsteht in `src/world/style/zubehoer.ts`.

## Bewegung

Tims Wunsch vom 22.12.: bessere Animationen, auch bei den Horrorfiguren. Vorher sprangen sie zwischen starren Haltungen.

Je Bild: Haltung als Ziel, dann Federn für den Übergang (Hüfte zuerst, Hände zuletzt), dann der Gang, dann Atem, Gesten und Zucken, zuletzt die Beine aus den Fußzielen. Die Füße stehen also fest, während der Körper darüber atmet oder das Gewicht verlagert.

| | Verhalten |
|---|---|
| **heil** | atmet, blinzelt, wechselt das Standbein, sieht sich um und den Spieler an, nickt oder winkt einmal zum Gruß. Gesten: `uhr`, `kragen`, `kinn`, `winken`, dazu `gruss` mit hohem Arm nur von außen (`setGeste`) |
| **leer** | steht fast still: flacher Atem mit Pausen, kriechende Finger, Kopf dreht sich unmerklich nach. Wer lange hinsieht, sieht das Grinsen wachsen. Selten reißt es Kopf und Schulter. Kauernde schluchzen |

**Gang.** Niemand spielt eine Gehanimation ab. Versetzt jemand die Requisite um weniger als 1,7 m, läuft der Körper der neuen Stelle nach, und der wirklich zurückgelegte Weg treibt die Schritte. Weitere Sprünge gelten sofort, ebenso alles bei geschlossenen Augen (außer mit gesetzter Gangart). `setGang`: `gehen` (heile Gäste, Nachahmer), `schleppen` (leer, zieht das rechte Bein nach), `kriechen`. Ab rund 2,3 m/s wird daraus von selbst `rennen` (Verfolger in `flucht.ts`). Zieht die Requisite in einen anderen Raum um, wird sie neu gebaut, der Schritt läuft weiter (`laeufe`). Wer sich nach dem Nachgänger umdreht, sieht noch das Ende seines Schritts, dann bleibt er mitten darin stehen.

Neue Erscheinung: Ort in kleinen Schritten versetzen (`changeProp(…, 'now')`, etwa 20-mal je Sekunde), Gangart und Haltung setzen, fertig.

**Ansehen.** `npm run dev`, dann `node tools/figur/film.mjs <ordner> [szene …]`: macht aus der Testszene kleine Filme und Bildfolgen (Gehen, Schleppen, Kriechen, Gesten, Haltungen, Decke …).

## Neu bauen

`tools/figur/` macht aus der MakeHuman-Grundform fertige Dateien. Körpermaße, Kleidung, Frisuren und Farben stehen in `vorlagen.py`, Schnitt und Gewichte in `bauen.py`, die gemalte Oberfläche in `malen.py`, das grobe Netz in `vereinfachen.py`. Aufruf steht oben in `bauen.py`, rund zehn Sekunden je Figur. Danach `npx vitest run tests/figur.test.ts`.

Eine weitere Figur: Eintrag in `vorlagen.py`, Name in `FIGUREN` (`figur.ts`).

## Herkunft und Lizenz

Körper, Gesichtsformen und Gelenkgewichte: MakeHuman-Grundform „hm08“ und Formziele, von den Rechteinhabern im September 2020 ausdrücklich als **CC0** freigegeben (steht im Kopf von `base.obj` und in `mpfb2/LICENSE.md`). Bezogen aus dem PyPI-Paket `anny` 0.6.2, dessen eigener Code (Apache 2.0) nicht benutzt wird. Kleidung, Haare und Oberflächen sind selbst gemacht.

## Lehren

- Das Taschenlicht kommt von vorn und brennt aus. Die leere Haut ist in der Datei viel dunkler, als sie im Spiel wirkt.
- Dünne Flächen brauchen eine eigene Rückseite. Teilen sich beide Seiten die Punkte, ist die Normale null und das Bild wird dort schwarz oder gleißend.
- Das Netz wird beim Anklicken als Quader geprüft. Ganz ohne Treffer ließe sich Margit an der Tür nicht ansprechen.
- Bewegung nur als Film beurteilen. Einzelbilder der Haltungen sahen gut aus, das Springen dazwischen nicht.
- Bei geneigtem Rumpf (Kriechen, Kauern, Zupacken, Decke) muss der Kopf im Raum gerechnet werden, sonst sieht man statt des Gesichts den Scheitel.

# Figuren (Fassung 5, 23.12.)

Tims Urteil über Fassung 3 (Puppe im Kittel mit Gipsmaske): schlechtes Modell, und schon vor dem Kippen eine Horrorfigur. Seither gibt es echte menschliche Körper in zwei Zuständen. Fassung 4 hatte davon zwei, Herr und Dame. Fassung 5 hat zehn Gäste. Bild: `docs/art/gaeste.jpg`.

| Zustand | Wann | Aussehen |
|---|---|---|
| **heil** | Verfall unter 0.3, also Akt 1 | Zehn Gäste von 1979 in Sonntagskleidung. Freundliches Gesicht, ruhige Haltung, kein Nummernschild |
| **leer** | ab Verfall 0.3, also ab dem Kippen | Dieselben Leute: grau, hager, nasses Haar vor dem Gesicht, weiße Augen, verdreckte Kleidung, lange Finger, 7 % größer, Schild „ANDENKEN“ |

Gewechselt wird nur, wenn der Spieler wegsieht, blinzelt, weit weg ist oder den Raum gerade betritt. Starrt er neun Sekunden lang, geschieht es vor seinen Augen. Passt zur Geschichte: Die Rohlinge waren Gäste.


Wie jede Figur klingt, steht in `audio.md`, Abschnitt „Figuren“. Es geschieht von selbst nach `wer`.

## Die zehn Gäste

| Name | Wer | Woran man ihn erkennt |
|---|---|---|
| `herr` | Mitte 30 | brauner Nadelstreifen, Streifenkrawatte, Einstecktuch |
| `oma` | über 70, 1,60 m | graue Dauerwelle, Brille, Blümchenkleid, Spitzkragen, Perlenkette |
| `student` | 20 | kurzes krauses Haar, Schnauzer, Ringelpulli, Jeans mit Schlag |
| `sekretaerin` | Ende 20 | Turmfrisur, Hornbrille, Bluse mit Kreisen, Tweedrock |
| `opa` | über 70 | Glatze, Hornbrille, Pullunder mit Rauten |
| `maedel` | 18 | glattes blondes Haar mit Mittelscheitel, Sommersprossen, Rollkragen, Cordhose mit Schlag |
| `vertreter` | 45 | Halbglatze, Walrossbart, Koteletten, Karosakko, breite Krawatte |
| `dame` | Mitte 30 | Pagenkopf, petrolfarbenes Kleid mit Punkten und Schluppe |
| `lehrer` | 40 | zurückgekämmte Locken, Vollbart, Nickelbrille, grünes Cordsakko über Rollkragen |
| `mutter` | 30 | dunkle Locken, langes rotes Blumenkleid |

**Stehendes Lächeln und Beifall.** `setFace('laecheln')` hält ein freundliches Lächeln ohne Lidschlag, `setGeste('klatschen', Sekunden)` klatscht im Takt `KLATSCH`, `setGeste('')` lässt die Hände sinken. Benutzt in `src/story/extras/gaeste.ts`.

**Wer wo steht.** Ohne `wer` entscheidet `gastFuer(id)` in `figur.ts`: Der Name vor der Zahl gibt den Anfang, die Zahl zählt weiter. `gang_r_1` bis `gang_r_4` sind also vier verschiedene Leute, und dieselbe ID ist immer dieselbe Person. Neue Gruppen deshalb durchnummerieren und `wer` weglassen. `wer` nur setzen, wenn es genau dieser Mensch sein muss (Gruppenbild, der Gast in `dread/besuch.ts`).

**Ansehen.** `/src/world/style/demo/gaeste.html?wer=oma,opa&leer=1&shot=ganz|kopf|hand|seite|hinten&pose=sitzen&fern=1`.

## Im Code

- `src/world/style/figur.ts`: lädt `public/figur/*.bin` und `*.webp`, Klasse `Figur` (ein Netz mit 20 Gelenken, Füße inbegriffen, vier Gesichtsformen `zu`, `offen`, `laecheln`, `schrei` aus der Datei, dazu zwei Augengelenke und `rund`, `brauen`, `sorge`, die `mimik.ts` beim Laden ausrechnet). Ab gut 4 m wird ein grobes Netz mit 4 700 bis 7 000 statt 22 000 bis 33 000 Dreiecken gezeichnet. Wer sein Netz schon hat, erscheint sofort und wartet nicht auf die übrigen. Die Bilder werden neben dem Spiel ausgepackt, auf Niedrig in halber Breite, und `warmup.ts` lädt die Leute der Nachbarräume vorab auf die Grafikkarte.
- `src/world/style/gestalten.ts`: `createGestalt(materials, { wer, leer, variant, pose … })`, Haltungen `POSES`, `HEILE_POSES` für vorher, `STANDING_POSES` für nachher. `variant: 'verhuellt'` legt ein Laken darüber.
- `src/world/style/gestaltMotion.ts`: Bewegung, Mimik und der Wechsel heil/leer (Abschnitt Bewegung). `setFace('zu' | 'offen' | 'schrei' | null)`: `offen` ist aufgerissene Augen und Grinsen, `schrei` der ausgerenkte Kiefer.
- `src/world/style/gang.ts`: Beine aus Fußzielen und die Schrittbilder, reine Rechnung (`tests/gang.test.ts`).
- Requisiten `rohling` und `schlaefer`, beide nach der ID (siehe oben).
- Links (`shoulderL` …) liegt bei -X, die Figur schaut nach +Z. Gelenke haben in Ruhe keine Drehung, die Arme hängen.
- Testszene: `/src/world/style/demo/gestalten.html?wer=dame&decay=0.9&pose=haengend&shot=nah`, mit `decay=0.05` heil.

## Morgenroth

Tims Urteil vom 22.12.: Der Vater im Keller sah aus wie jeder andere Geist. Seither hat er einen eigenen Körper (`wer: 'morgenroth'`, `public/figur/morgenroth.*`): alter Mann, weißes Haar und Bart bis auf die Brust, Strickjacke mit Mottenlöchern, wie er auf dem Titelbild der Zeitschrift aussah, nur Jahrzehnte später. Er wird nie `leer` und trägt kein Schild.

- `src/world/props/morgenroth.ts`: Requisite `morgenroth` (api: `kopf`, `kopfhoerer`, `mitsprechen`, `hand`, `finger`, `traene`, `wach`, `moment`) und `gespinst`, das Tonband um Mann und Sessel mit dem Stamm in den Schacht (`world.md`, „Archiv“). Der ganze Raum läuft und steht mit der Szene (`werk()` in `vater.ts`).
- Haltung `versunken`. Er kippt nie nach dem Spieler und schaut ihn nie an, bis er in Ende C die Augen öffnet.
- Seit dem 23.12. läuft er über `tracht`, `teile` und `fell` wie die Gäste: langes Haar aus Strähnenkarten (`WEISS`), kurzer Bart im Gesicht (`bartform('greis')`), darunter der lange Bart (`langbart` in `haar.py`, hängt am Kopf und geht unten in den Rumpf über), Strickjacke mit Mottenlöchern (`loecher` in `stoffe.py`).
- `zorn` (0 bis 1) in `vorlagen.py` sagt, wie tief die Zornesfalten gemalt werden. Alte Leute sahen ohne diese Grenze böse aus.
- Spricht Juna vom Band, läuft sein Mund genau zu ihrer Aufnahme (`stelle` in `voiceSource.ts`). In Ende C sprach er bis zum 23.12. ohne Lippen, weil der Ton sie am leeren Sessel suchte.
- **Licht:** Die Lampe im Schacht steht so steil, dass sein Gesicht in Nahaufnahmen schwarz war. Dafür gibt es Lampe 3 im Archiv, den Schein der Spulen, nur von `schein()` in `vater.ts` geschaltet.

## Einmalige Figuren

Tims Wunsch vom 22.12. nach der Vater-Szene: viel mehr davon, nichts, was sich wiederholt. Wichtige Figuren bekommen nie das Standardmodell. Neben Morgenroth haben vier einen eigenen Körper:

| Figur | Aussehen | Was es erzählt | Im Code |
|---|---|---|---|
| **Margit** (0416) | leer: über Augen und Nase ist glatte Haut gewachsen, ein halber Mund ist übrig, am Rand Gips, die Brille hängt an der Kette. heil: Lehrerin um die 60 mit Dutt, Brille, Strickjacke, Karorock | Das Haus hat ihr Gesicht. Wer ihr Maske und Namen gibt, bekommt sie zurück | `wer: 'margit'`, api `maske(an)`, `moment(name)`, Geste `mahnen` |
| **Die Kopie** (0417) | Ein hagerer Mann mit kurzem dunklem Haar, hoher Stirn und grauem Pullover mit Rundkragen, nach einem Bild von Tim (23.12.). Sie entwickelt sich wie ein Foto: unter 30 % fast ohne Farbe mit geschlossenen Augen, unter 50 % halb da, darüber in Farbe, dazu immer dunklere Augenhöhlen mit kurzen dunklen Tropfen darunter. Wer sie ansieht, wird nach gut einer Sekunde breit und mit allen Zähnen angegrinst. Barfuß (man hört es: `barefoot_step`). Ab 50 % trägt sie das Webcam-Bild des Spielers | Man sieht, wie viel man schon hergegeben hat | `wer: 'kopie'` oder `color: 'paper'`, `kopieStand.prozent` in `zubehoer.ts` |
| **Der Lauscher** (`act3.decoy`) | glatte Haut statt Augen, vernähter Mund, vier Hörtrichter aus Messing | Er ist blind. Die Trichter klappen dorthin, wo es laut war, auf ihn selbst schaut er nie | `wer: 'lauscher'`, api `horche(x, z, sekunden)` |
| **Der Nachhall** (`act4.echo`) | Stamm aus Tonband, 2,4 m, elf Gesichter und sechs Arme stecken darin. Er gleitet | Was von allen übrig ist. Auf jeden lauten Ton gehen die Münder nacheinander auf, wie ein Echo | Requisite `nachhall`, api `rufe(stärke)` |

- Fester Zustand (`EIGEN` in `gestalten.ts`): Lauscher und Kopie sind immer `leer`, Morgenroth immer `heil`. Margit wechselt wie die Gäste, in ihren Szenen bestimmt `setZustand('heil' | 'leer' | null)`.
- Juna sagt über die Kopie „blass wie Papier“, und im Spiel darf man genau sie nicht ansehen. Sie muss deshalb in jeder Stufe hell bleiben.
- Wo der Spieler selbst zu sehen ist (Ende B, Ende D, Abspann), ist es derselbe Mann ruhig, ohne dunkle Augenhöhlen (`color: 'paper'` und `setGanz`, Stufe `''`). Er blinzelt, grinst nicht und legt den Kopf nicht schief. Kein Gast, sonst kommt draußen ein Fremder an.
- Das Webcam-Bild auf der Kopie läuft über `MirrorFace` wie im Spiegel: nur im Grafikspeicher, nie gespeichert, nicht im Streamer-Modus, ohne Kamera gemaltes Gesicht.
- Bauen: `zugewachsen` (Haut über dem Gesicht), `dutt`, `barfuss` (Füße mit eigenem Platz im Bild), `stufen` (je ein Bild, `_blass`, `_halb` und `_voll` malt `nach_vorbild` in `malen.py`) in `vorlagen.py`. Zubehör wie Brille und Trichter entsteht in `src/world/style/zubehoer.ts`.
- **Gesicht nach einem Bild** (`tools/figur/vorbild.py`, Vorlagen in `tools/figur/vorbild/`): Falten, Schatten, Augenhöhlen und Zähne der Kopie kommen aus zwei Bildausschnitten, ruhig und grinsend. `PAARE` ordnet Bildpunkte Stellen am Kopf zu. Wer Nase, Mund oder Kinn der Figur verschiebt (`extra`), muss `PAARE` nachziehen. Übernommen wird nur, wie viel heller oder dunkler eine Stelle ist als die Haut ringsum, das Licht kommt aus dem Spiel. Dazu im Eintrag: `zaehne` (Zähne aus der Vorlage, mit eigenem Platz im Bild), `grinsen` (Mund breiter, als die Mienen es hergeben), `irisgross`, `starr` (helle Iris mit dunklem Ring und enger Pupille; das Augenweiß versinkt ab `_blass` zu den Lidern hin im Dunkeln, und die Augen werfen das Taschenlicht zurück, Alphawert 0,66 in `figurShader.ts`); im Haar `linie_l` (eigener Haaransatz links im Bild), `ohren_frei` (Haar steht nicht über den Ohren ab), `pony` (einzelne Strähnen in der Stirn: Winkel, Länge, Neigung); als Teil `rundkragen`, als Stoff `feinstrick`.
- **Bewegung der Kopie** (`gestaltMotion.ts`, `kopie`): Sie ist `leer`, bewegt sich aber wie ein Mensch: aufrechte Haltung, normaler Gang, ruhiger tiefer Atem, kein Zucken, so groß wie der Spieler. Sie blinzelt nie. Ihre Augen liegen ohne Zucken auf dem Spieler, auch wenn sie den Kopf wegdreht. Wer sie länger als gut eine Sekunde ansieht, sieht ihr Grinsen in drei Sekunden voll aufgehen, die Brauen ziehen sich zusammen (`sorge` negativ), das Kinn sinkt, sie sieht unter den Brauen hervor. Danach sieht man ihren Kopf langsam zur Seite kippen. `nachmachen` spiegelt mit 0,6 s Verspätung, wohin der Spieler schaut. Das geht ohne Kamera.
- **Ihre Augen:** Unter 30 % sind sie zu und reißen erst auf, wenn man sie knapp zwei Sekunden ansieht. In `act4.erase` fallen sie zu, sobald die Kamera verdeckt ist (`setBlind`). Im Spiegel sieht sie immer fertig aus (`setGanz`). `setStand(prozent)` hält eine einzelne Kopie auf einem festen Stand (Ende C: sie verblasst). In Ende B an der Haustür sieht sie erst fertig aus und zeigt sich dann (`src/story/extras/haustuer.ts`).
- **Ihr Webcam-Gesicht** (`mirrorFace.ts`, `gesichtshaut`): eine dünne Haut, die der Form ihres Kopfs folgt, statt einer flachen Scheibe. Außerhalb des Spiegels fällt das Licht im Raum darauf, `belichten` gleicht helle und dunkle Webcams an. Ihr Material hat `figur: true` und `opacity` unter 1: beleuchtet wie die Figur darunter, aber durchscheinend. Der Shader wird in `laterMaterials` vorab übersetzt, sonst ruckelt es beim ersten Mal.

## Die Erscheinungen

Bis zum 23.12. trugen alle Erscheinungen aus `src/dread` den gewöhnlichen Gast. Jetzt gehört jeder ein eigener Körper (`WESEN` in `figur.ts`, Zuordnung `KOERPER` in `src/dread/wesen.ts`):

| Figur | Aussehen | Wo | Gesicht |
|---|---|---|---|
| `pfoertner` | rote Livree mit Mütze und Schlüsselbund. Sein Gesicht ist eine Tür mit Schloss | `follower` | `offen`: die Tür steht einen Spalt offen. `schrei`: sie schlägt auf, dahinter ein einziges großes Auge |
| `kameramann` | läuft auf allen vieren, Fernsehkamera statt Kopf, aus dem Rücken drei Stativbeine, die sich Boden oder Decke suchen | `skitter`, `ceiling` | das rote Licht und die Linse |
| `tapetenmann` | ganz aus der Tapete des Hauses, Bahnen lösen sich von ihm | die Gestalt (`dread_gestalt`), `peek` | wie die Gäste |
| `blindekuh` | sechs fremde Hände halten ihr Augen und Mund zu, die Arme kommen aus ihrem Rücken | Augen-zu-Phase und Inventur (`closeup.ts`) | `offen`, `schrei`: die Hände lassen nacheinander los |
| `kauernde` | nasses Haar bis auf den Boden, dahinter nur Haut und ein halber Mund | `corner` | `offen`: der Mund grinst |

- Den Nachahmer als gewöhnlichen Gast gibt es nicht mehr. Nachmachen ist die Sache der Kopie (`docs/dread.md`, „Die Kopie“).
- Zubehör in `src/world/style/wesenteile.ts`. Es richtet sich nach den Gesichtsformen, deshalb müssen die Szenen nichts davon wissen: `setFace('schrei')` genügt. Bei der Kauernden teilt sich dabei das Haar vor dem Gesicht. Keins bringt ein Licht mit.
- Das Haar der Kauernden sind 74 gerechnete Ketten, die auf Schultern, Knien und Boden liegen. Weiter als 14 m weg ruht die Rechnung.
- Die Bilder lädt `warmup.ts` als Letztes vorab, weil die Figuren in keinem Raum stehen.
- Bauen: `tuer` (Gesicht als Tür), `tapete` (Muster und Größe), `handschuh`, `rachen` (Farbe der Mundhöhle) in `vorlagen.py`.
- Ansehen: `demo/gestalten.html?wer=pfoertner&face=schrei&shot=portrait`, im Spiel `node tools/playtest/spuk.mjs follower sonnengang --at 1.5,6,0 --walk 9 --times 6 --turn 5`. `nah` statt `follower` zeigt den Schreck der Augen-zu-Phase.

## Gesichter nach Vorbild

Seit 23.12. abends: Jeder Gast hat ein eigenes, erfundenes Gesicht. Zehn Porträts von Leuten, die es nicht gibt, kamen als ein Bogen aus einer Bild-KI (ElevenLabs, 85 Credits) und liegen zugeschnitten in `tools/figur/vorbild/<name>.jpg`. Im Spiel landet davon nur, was die fertige Figur zeigt. Für Steam gehört das in die KI-Angabe.

- **Einschalten:** `bild` im Eintrag (`vorlagen.py`, bei Gästen von selbst der Name). Figuren ohne `bild` baut der Code unverändert.
- **Form:** `vorbild.formen` zieht Kopf, Zähne und Zunge in Breite und Höhe auf die Maße des Porträts. Die Tiefe bleibt von MakeHuman. Dazu dienen Gesichtspunkte in `vorbild/punkte.json`: `kopf` sagt, wo jeder der 468 MediaPipe-Punkte auf der Grundform liegt (Dreieck und Anteile), die Namen, wo er im Porträt liegt.
- **Haut:** `vorbild.haut_nach` nimmt aus dem Porträt nur das Verhältnis zur mittleren Hautfarbe, das Licht des Fotos ist herausgerechnet. `malen.nach_bild` macht daraus heile und leere Haut. Es ist dieselbe Vorlage, deshalb erkennt man den Menschen danach wieder.
- **Neue Person:** ein gerade blickendes, gleichmäßig beleuchtetes, geschlossenes Gesicht als `vorbild/<name>.jpg` (400 × 570), die 478 Punkte des MediaPipe-Modells aus `src/sensor/camera` darauf bestimmen und in Bildpunkten unter dem Namen in `punkte.json` eintragen. Nie echte Menschen als Vorlage nehmen.
- Pförtner, Kameramann, Blinde Kuh und Kauernde erben Frisuren der Gäste. Ihre Dateien sind noch die alten. Wer sie neu baut, sieht sich danach das Haar an.

## Haut, Augen und Haar aus der Nähe

Seit 23.12.: Vorher war jede Frisur eine geschlossene Schale und sah aus wie ein Helm.

- **Haar** (`tools/figur/haar.py`): eine dünne Kappe trägt nur die Farbe, darauf liegen Karten mit gemalten Strähnen, die einem Wuchsfeld folgen (`fluss`: `pony`, `seite`, `zurueck`, `turm`, `knoten`). Werte je Gast in `haar` (`vorlagen.py`): `karten` Zahl, `lang`, `breit`, `wirr`, `lagen`, `kringel` (Welle), `rollen` (Dauerwelle), `kraus_` (Afro), `glieder` Stücke je Karte, `fern` jede wievielte im groben Netz bleibt. Wimpern und Barthaare sind dieselben Karten.
- **Normalen des Haars** zeigen vom Kopf weg (`rund`), nicht von der Karte. Sonst liegt der Haaransatz im Schatten und wirkt wie eine Hutkrempe.
- **Alphakanal der Bilder** ist kein Durchscheinen, sondern sagt dem Material (`src/world/style/figurShader.ts`), was es ist: unter 0,25 Loch, 0,58 Haar, 0,70 nasses Auge, um 0,77 Lippen und Metall, um 0,83 Haut, 1 Stoff. Haut bekommt am Schattenrand einen roten Saum, unter hellen Hauslampen einen fast neutralen, und Hauslicht ist auf Figuren gedeckelt: Sonst stand jeder direkt unter einer Deckenlampe mit roter Maske und weißer Nase da. Rückseiten zeichnet nur das Haar. Wer Bilder neu speichert, muss den Alphakanal behalten.
- **Gesicht** (`gesicht` in `malen.py`): Farbzonen, Lidränder, Lippen entlang des echten Mundspalts, Falten, weicher Haaransatz. Die Brauen sind gemalt, Karten sahen dort aufgeklebt aus.
- Margit, die Kopie und seit dem 23.12. Morgenroth laufen über `tracht` und `teile` wie die Gäste, nur der Lauscher noch über den alten Kleiderweg.
- Vergleichen: `demo/gaeste.html?wer=herr,dame&shot=kopf&yaw=70` (neutrales Licht, `yaw` dreht, `leer=1`).

## Bewegung

Tims Wunsch vom 22.12.: bessere Animationen, auch bei den Horrorfiguren. Vorher sprangen sie zwischen starren Haltungen.

Je Bild: Haltung als Ziel, dann Federn für den Übergang (Hüfte zuerst, Hände zuletzt), dann der Gang, dann Atem, Gesten und Zucken, zuletzt die Beine aus den Fußzielen. Die Füße stehen also fest, während der Körper darüber atmet oder das Gewicht verlagert.

| | Verhalten |
|---|---|
| **heil** | atmet, blinzelt, wechselt das Standbein, sieht sich um und den Spieler an, nickt oder winkt einmal zum Gruß. Gesten: `uhr`, `kragen`, `kinn`, `winken`, dazu `gruss` mit hohem Arm nur von außen (`setGeste`) |
| **leer** | steht fast still: flacher Atem mit Pausen, kriechende Finger, Kopf dreht sich unmerklich nach. Wer lange hinsieht, sieht das Grinsen wachsen. Selten reißt es Kopf und Schulter. Kauernde schluchzen |

**Eigenart.** Jeder Gast steht auf seine Art: `eigenart` legt auf die Haltungen im Stehen ein Standbein, runde oder gerade Schultern, ungleich gebeugte Arme und verschieden gestellte Füße, fest je Person. Andere Figuren bekommen das mit dem Parameter `eigen: true` (die Kopien hinter dem Spiegelglas in `act3.reverse`).

**Gang.** Niemand spielt eine Gehanimation ab. Versetzt jemand die Requisite um weniger als 1,7 m, läuft der Körper der neuen Stelle nach, und der wirklich zurückgelegte Weg treibt die Schritte. Weitere Sprünge gelten sofort, ebenso alles bei geschlossenen Augen (außer mit gesetzter Gangart). `setGang`: `gehen` (heile Gäste, Nachahmer), `schleppen` (leer, zieht das rechte Bein nach), `kriechen`. Ab rund 2,3 m/s wird daraus von selbst `rennen` (Verfolger in `flucht.ts`). Zieht die Requisite in einen anderen Raum um, wird sie neu gebaut, der Schritt läuft weiter (`laeufe`). Wer sich nach dem Nachgänger umdreht, sieht noch das Ende seines Schritts, dann bleibt er mitten darin stehen.

Neue Erscheinung: Ort in kleinen Schritten versetzen (`changeProp(…, 'now')`, etwa 20-mal je Sekunde), Gangart und Haltung setzen, fertig.

**Ansehen.** `npm run dev`, dann `node tools/figur/film.mjs <ordner> [szene …]`: macht aus der Testszene kleine Filme und Bildfolgen (Gehen, Schleppen, Kriechen, Gesten, Haltungen, Decke, `blick`, `reden`, `redenLeer`, `nachsprechen`, `umdrehen`, `gesichter` …). `pfoertner:schleppenVorn` spielt dieselbe Szene mit einer anderen Figur. Zum Prüfen genügt `--fps 8 --stufe low`.

## Sitzen

Tim am 24.12.: Die Handhaltung im Sitzen sei unnatürlich, und die Leute säßen starr da. Die Hände schwebten vor dem Bauch.

- **Hände** liegen auf (`haende.ts`, Griffe an `schenkel` und `mitte`): im Schoß, gefaltet, auf den Schenkeln, auf den Knien. Wie dick Schenkel und Stoff dort sind, wird je Figur am Netz gemessen. In Hosen liegen nie beide Hände flach in der Mitte, dort ist zwischen den Beinen nichts. Im Rock liegen sie immer übereinander, sonst greifen die Finger durch den Stoff oder über den Saum.
- **Lage** (`sitzen.ts`): Jeder sitzt anders, vorgebeugt, angelehnt, ein Fuß vorn. `sitzbein` hält die Füße dabei am Boden. Alle 10 bis 23 Sekunden setzt man sich etwas anders hin.
- **Kleine Handlungen** dazwischen: Brille, Haar, Bart, Uhr, Kragen, Fingertippen, Fußwippen, Schenkel reiben. Was zu wem passt, steht in `EIGENHEIT`. Dazu Blicke auf die eigenen Hände und an die Decke.
- **Leere** sitzen genauso, rühren sich aber seltener und langsamer. Das Spiegelbild (`kopie`) rührt sich nie von selbst, es macht den Spieler nach.
- Vorrang haben Schauspiel (`setSpiel`), Gesten und `setArms`, danach kehren die Hände auf ihre Auflage zurück.
- Der Kopf wandert bei allen Gästen leise, auch im Stehen und wenn die Regie ihn führt.
- **Ansehen:** `node tools/figur/sitzen.mjs film.mp4 --wer oma,student --leer`, Standbild mit `demo/gaeste.html?sitzt=8`.

## Stehen

Tim am 24.12.: Die Menschen am Anfang fühlten sich wie Puppen an. Sie sahen stur auf einen Punkt, ließen die Arme hängen und bemerkten niemanden.

- **Hände** (`stehen.ts`, nur heile Gäste aus `GAESTE`): Hand in der Hüfte, in der Tasche, Hände im Rücken, vor dem Bauch, an den Arm gefasst. Was zu wem passt, steht in `ART`. Alle 13 bis 29 Sekunden stellt man sich anders hin (`eigenart` mit neuer `lage`), dazwischen Brille, Haar, Uhr, Kragen.
- **Etwas in der Hand** (`mitbringsel.ts`): Parameter `hat: 'becher' | 'heft'`. Aus der Tasse wird getrunken, im Heft gelesen und geblättert. Wer beim Lesen gestört wird, lässt es sinken.
- **Beschäftigt** (`setInteresse(gier, nicken)`): Dorthin sieht jemand meistens. Anders als mit `setHead` lebt der Kopf weiter und bemerkt den Spieler. Für alles, was nur wartet, `setInteresse` nehmen, `setHead` nur für Regie.
- **Der Spieler kommt näher:** Wer ihn sieht, grüßt. Steht er eine halbe Sekunde dichter als 2,3 m hinter oder neben einem, dreht der sich halb um, den Rest macht der Hals, und nach ein paar Sekunden zurück. Unter 1,2 m lehnt man sich zurück.
- Mit gesetztem Gesicht (`setFace`) oder geführtem Kopf hören die eigenen Einfälle auf. Das braucht der Grusel: Die Frau am Empfang erstarrt beim Lächelfoto.
- Der Saum von Sakkos und Pullovern steht vorn etwas ab und das freie Bein nur wenig vor, sonst sticht der Schenkel durch.
- **Ansehen:** `demo/gaeste.html?steht=8&wer=vertreter,student&hat=becher,heft`, einzelne Griffe mit `&griff=huefte,ruecken`.

## Tempo der Bewegungen

Tim am 24.12.: Die Leute bewegten sich hackig und zu schnell, auch beim Drehen, und die Hände sähen komisch aus.

- **Weich anfahren:** Für Menschen `Feder.sanft` nehmen, nicht `zu`. `zu` startet sofort mit voller Kraft und wirkt mechanisch. Ändert sich der Bezug (der Körper dreht sich unter dem Kopf weg), `schiebe` statt `setze`, sonst springt es ein Bild lang.
- **Umdrehen:** erst die Augen, dann Kopf, Schultern, Becken. `fuesse.ts` hält die Füße am Boden fest und setzt einen nach dem anderen um.
- **Hände** (`haende.ts`): Jeder Weg beginnt dort, wo die Hand gerade ist, läuft weich an und aus und um den Körper herum. Neue Griffe dort eintragen, nicht als Armwinkel in `sitzen.ts` oder `stehen.ts`.
- **Richtwerte:** Hand höchstens rund 1 m/s, Kopf 190 Grad je Sekunde, Körper 55 Grad je Sekunde, stehende Füße rutschen nicht. Messen mit `window.__mess(60)` in `demo/gaeste.html?steht=8` (`&drehen=` lässt sie sich umdrehen).
- **Filmen:** im echten Tempo, 30 Bilder je Sekunde. `__bot.step()` rückt ohne `__bot.dt = 1000 / 60` um 50 ms vor, dann läuft der Film dreimal zu schnell.

## Gesicht, Blick und Lippen

- **Lippen** (`style/lippen.ts`): Aus dem Text der Zeile wird eine Folge von Mundbildern, die Aufnahme sagt über ihre Lautstärke, wie weit sie ist und wie weit der Mund aufgeht. In Pausen ist er zu. `voiceSource.ts` ruft je Bild `api.lippen(text, stelle, pegel)` der sprechenden Figur auf. Ohne Aufnahme läuft ein gleichmäßiger Ersatz. Lautlos bleibt, wer nicht als Requisite im Raum steht, und die Schlafenden im Schlafsaal (Kopf unter der Decke).
- **Augen**: springen zuerst, der Kopf folgt mit etwas Verzug, dann die Schultern. Das Oberlid folgt dem Auge, bei weiten Sprüngen blinzelt man. Gäste sehen auch einander an.
- **Der Spieler redet** (`sense.stimme`, nur die Lautstärke): Gäste sehen her. Leere heben langsam das Kinn, die Hälfte von ihnen und immer die Kopie sprechen lautlos mit, ein Drittel Sekunde verspätet.
- **Reden**: Brauen und Kopf betonen laute Stellen, dazu drei kleine Handgesten (`rede1` bis `rede3`).
- Wer auf der Stelle gedreht wird, macht Schritte, statt zu rutschen.
- Lange Schöße (`langerSchoss` in `figur.ts`) bekommen beim Laden neue Gewichte, sonst stößt der Schenkel durch Uniform und Rock.
- Neue Formen nie mit festen Punktnummern bauen, sondern über `kopf.parts`: Die Dateien in `public/figur/` werden neu erzeugt.

## Schauspiel

Margit und Morgenroth tragen die Geschichte. Was sie bei jedem Satz tun, steht als Tabelle `SPIEL` in `src/world/style/spiel.ts`: Hände, Blick, Kopf, Rumpf, Miene, Schultern, Zittern, Tränen.

- **Einsätze hängen am Satz** (`satz: 1.5` ist die Mitte des zweiten), nicht an Sekunden. Wo die Aufnahme ist, sagt `voiceLips`, deshalb sitzt es auf Deutsch und Englisch und bleibt in Pausen stehen. `voiceSource.ts` meldet jede Zeile allen Figuren im Raum mit `api.zeile`: Auch wer nur zuhört, spielt. Eine Zeile braucht auf Deutsch und Englisch mindestens so viele Sätze, wie die Tabelle nennt (`tests/spiel.test.ts`).
- **Momente** (Kleinbuchstaben, Einsätze mit `t` in Sekunden) sind Regungen ohne Worte: `move(s, 'margit_tuer', 'moment', 'erwacht')`.
- **Hände** (`haende.ts`): Ein Griff sagt, wo die Hand liegt, wohin Finger und Handfläche zeigen. Schulter und Ellbogen werden daraus gerechnet, die Hand bleibt am Gesicht, auch wenn der Kopf sich bewegt. Links ist gespiegelt.
- **Darüber gelegt:** `motion.setSpiel` ändert Haltung, Gang und Atem nicht, sondern kommt oben drauf und lässt weich los.
- Ansehen als Bilderbogen: `demo/spiel.html?wer=margit&zeile=A4_MAR_08&sek=7.6&nah=1`, einzelne Griffe mit `griff=herz,stirn`. Im Spiel: `node tools/playtest/szene.mjs`.
- Eine weitere Figur mitspielen lassen: Tabelle unter ihrem Namen in `SPIEL`, `createSchauspiel` in ihrer Requisite, dazu `zeile`, `stelle` und `moment` in der api.

## Neu bauen

`tools/figur/` macht aus der MakeHuman-Grundform fertige Dateien. Körpermaße, Kleidung, Frisuren und Farben stehen in `vorlagen.py`, Schnitt und Gewichte in `bauen.py`, die gemalte Oberfläche in `malen.py`, das grobe Netz in `vereinfachen.py`. Aufruf steht oben in `bauen.py`, rund 20 Sekunden je Figur, mehrere Namen baut er zu viert nebeneinander. Danach `npx vitest run tests/figur.test.ts`.

**Kleidung der Gäste.** `tracht` im Eintrag schaltet den neuen Weg ein: `teile.py` legt Kragen, Revers, Krawatte, Schluppe, Knöpfe, Gürtel, Taschen, Brille, Kette, Bart und Frisur als eigene Formen auf den Körper, `stoffe.py` malt Nadelstreifen, Tweed, Karo, Cord, Strick, Rauten, Blumen, Kreise und Jeans dazu Falten und Nähte. `leeren()` macht aus jedem Gast die leere Fassung. Nur Morgenroth und Lauscher laufen weiter über den alten Weg.

Ein weiterer Gast: Eintrag in `GAST` (`vorlagen.py`), beide Fassungen bauen, Name in `GAESTE` (`figur.ts`). Eine andere Figur: Name in `FIGUREN`.

## Herkunft und Lizenz

Körper, Gesichtsformen und Gelenkgewichte: MakeHuman-Grundform „hm08“ und Formziele, von den Rechteinhabern im September 2020 ausdrücklich als **CC0** freigegeben (steht im Kopf von `base.obj` und in `mpfb2/LICENSE.md`). Bezogen aus dem PyPI-Paket `anny` 0.6.2, dessen eigener Code (Apache 2.0) nicht benutzt wird. Kleidung, Haare und Oberflächen sind selbst gemacht.

## Lehren

- Das Taschenlicht kommt von vorn und brennt aus. Die leere Haut ist in der Datei viel dunkler, als sie im Spiel wirkt.
- Dünne Flächen brauchen eine eigene Rückseite. Teilen sich beide Seiten die Punkte, ist die Normale null und das Bild wird dort schwarz oder gleißend.
- Das Netz wird beim Anklicken als Quader geprüft. Ganz ohne Treffer ließe sich Margit an der Tür nicht ansprechen.
- Bewegung nur als Film beurteilen. Einzelbilder der Haltungen sahen gut aus, das Springen dazwischen nicht.
- Bei geneigtem Rumpf (Kriechen, Kauern, Zupacken, Decke) muss der Kopf im Raum gerechnet werden, sonst sieht man statt des Gesichts den Scheitel.
- Leute unterscheidet man von weitem an Umriss, Haar und Stoffmuster, nicht am Gesicht. Deshalb hat jeder Gast eine eigene Frisurform und ein eigenes Muster.
- Brillen, Kragen und Knöpfe als echte Formen kosten aus der Nähe Dreiecke, im groben Netz fallen sie weitgehend weg. Voll besetzte Räume (Rohlingslager) nach jeder Änderung zählen.
- Kleider immer auch mit `pose=sitzen` und `pose=schritt` ansehen. Der Rock folgt vorn ganz dem Schenkel, das Oberteil nur dem Becken, sonst stoßen Beine durch den Stoff. Endet der Rock am Knie, fällt der Saum im Sitzen vorn über die Knie (`kurz` in `figur.ts`).

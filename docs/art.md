# Grafikstil: „Band 1979“ (Fassung 4)

Stand 20.12.: Von Tim aus drei Richtungen gewählt (`docs/art/richtungen.jpg`, Richtung A). Der frühere Bilderbuch-Look „Sonntagsbild“ ist verworfen.
Code: `src/world/style/` (Benutzung in `src/world/style/README.md`). Alle Stufen im Bild: `docs/art/stufen.jpg`.
Fragen und Wünsche bitte in `docs/notes-art.md` anhängen.

## Die Idee in einem Satz

Das ganze Spiel sieht aus, als liefe es von einer Videokassette aus dem Jahr 1979: Am Anfang ist es ein warmer, etwas vergilbter Schulungsfilm des Studios Morgenrot, am Ende ist es dieselbe Kamera, die im dunklen Haus verrauscht im Restlicht weiterläuft.

Warum dieser Stil: Er wirkt echt statt gezeichnet, ohne Fotorealismus zu brauchen, weil das Band die fehlenden Details schluckt. Er passt zur Story (Tonbänder, Aufnahmen, „es nimmt dich auf“). Und die Szene wird nur mit 540 Zeilen gerechnet, das lässt Leistung für die Kamera-Erkennung.

## Feste Regeln für alle, die Geometrie oder Oberflächen bauen

1. **Formen eckig und nüchtern**, wie echte Büromöbel und Wände von 1979. Keine runden Spielzeugformen. 1 Einheit = 1 Meter, Raumhöhe um 2,80 m.
2. **Materialien nur aus der Fabrik:** `style.materials.get('wall')` oder `style.materials.make({ color: 'petrol' })`. Die Fabrik malt die Texturen selbst und legt sie nach der Lage im Raum auf, Geometrie braucht keine UVs.
3. **Wände zweiteilig:** oben die Wand des Ortes (Abschnitt „Wände“), unten bis 0,90 m `wainscot` (Holz), dazwischen eine Leiste `trim`. Das macht sofort 1979.
4. **Eigene Bilder** (Schilder, Plakate, Türnummern) über `make({ color: 'paper', map: textur })`.
5. **Licht nur über das Lichtgerüst:** `style.lights.addLamp(...)`. Jede Deckenleuchte ist eine Leuchtfläche (`glow`) plus eine Lampe. Das Hauslicht stirbt mit dem Verfall von selbst.
6. **Taschenlicht:** `style.lights.createFlashlight(ctx.render.camera)`. Im Dunkeln ist es die wichtigste Lichtquelle und wirft Schatten.
7. **Gerendert wird über `style.render()`**, nicht über `renderer.render()`.
8. **Angst braucht etwas im Bild.** Ab `decay` 0.2 gehört in jede Einstellung etwas Falsches: eine Figur ganz hinten im Flur, eine zu viel, eine hinter dem Tresen. Nie mittig und voll beleuchtet, lieber am Rand des Lichtkegels, im Gegenlicht oder halb verdeckt.

## Palette (Namen sind die Schnittstelle)

| Name | Farbe (heil) | Gedacht für |
|---|---|---|
| `cream` | #EAD9B0 | Tapetengrund, Kunststoff |
| `orange` | #C96F2A | Leitfarbe: Tapetenmuster, Teppich, Stühle |
| `brown` | #8A4A22 | Leisten, dunkle Muster |
| `petrol` | #2F6F74 | Türen, Linoleum, Akzente |
| `tinte` | #163F47 | dunkler Teppich (Empfang) |
| `mint`, `sky`, `sun`, `lilac` | #8FBF9A, #9CC7D8, #E2B04A, #A58FB0 | Tupfer, Pflanzen, Glas, Deko |
| `oliv`, `samt`, `altrosa` | #83803F, #85354A, #A85F63 | Wände von Regie, Foyer, Maske |
| `gras`, `laub` | #7C8F45, #5C7A38 | Rasen, Hecken, Bäume und Zimmerpflanzen |
| `wood` | #7A4A26 | Holz |
| `coral` | #E2543A | Aufnahme-Rot. Am Anfang sparsam, am Ende die einzige Farbe |
| `clay`, `cloth` | #D9D0C4, #2A2826 | Haut und Kleidung der Rohlinge |
| `white`, `black` | #EFE9DC, #1A1614 | neutrale Flächen |
| `paper`, `ink` | #F3E6C4, #2A1A10 | Menüs. Tauschen am Ende die Rollen: heller Text auf Schwarz |

Flächen werden mit dem Verfall nur etwas grauer und schmutziger. Dunkel wird es, weil das Licht stirbt.

## Die fünf Verfall-Stufen

| `decay` | Name | Was man sieht |
|---|---|---|
| 0.00 | **Heil** | Schulungsfilm. Warm, satt, leicht vergilbt, alle Leuchten an, Einblendung „PLAY“, Datum und Bandzähler. Kaum Störungen. |
| 0.25 | **Schief** | Fast gleich. Die Tapete ist minimal verzogen, das Band zittert einen Hauch mehr. Ganz hinten im Flur steht jemand. |
| 0.50 | **Kränklich** | Licht wird schwächer und grünlich, Röhren flackern, Farben verlieren Kraft, Flecken an Wänden. Die Einblendung springt auf „REC“, das Datum verliert Stellen. |
| 0.75 | **Verfall** | Hauslicht fast tot. Taschenlicht, Restlicht-Grün, starkes Rauschen, Laufstreifen, Schatten in Menschenform an den Wänden. Die Flächen behalten ihre Farbe (seit 23.12.). |
| 1.00 | **Verstörend** | Schwarz bis auf den Lichtkegel, Monitore und rote Lampen. Schweres Rauschen, Bandrisse, die Dunkelheit greift vom Rand ins Bild. |

Der Wert soll langsam wandern (über Minuten) und nur bei Schocks springen. Vorschlag: Der Kern leitet ihn aus Akt und Vollständigkeit ab (Akt 1 bei 0 bis 0.2, Kipp-Moment Sprung auf 0.7, danach 0.6 bis 1) und gibt denselben Wert an `HudState.decay`.

## Wände: jeder Ort hat seine eigene (23.12.)

Anlass: Das Kreismuster hing in fünf Räumen, vier weitere waren nur gestrichen. Auf Standbildern sah alles gleich aus. Jetzt gilt: **Ein Muster gehört genau einem Ort.** Zuordnung in `src/world/levels/waende.ts`, gemalt wird in `src/world/style/tapeten.ts`, `tests/world.waende.test.ts` passt auf.

| Ort | Wand |
|---|---|
| Sonnengang | die Kreise (`wall`, Muster `wallpaper`). Nur hier, dazu hinter dem Glas und auf dem Tapetenmann (`docs/haus.md`) |
| Empfang | aufgehende Sonnen auf Petrol wie das Zeichen hinter dem Tresen, unten schmale Holzleisten |
| Wartezimmer | Seetang und Blasen, Porträtwand petrol |
| Regie | olivgrüne Lochplatten, verschraubt |
| Teeküche | große Blüten über weißen Fliesen |
| Foyer | weinrote Samtrauten mit Messingnägeln |
| Geräuschkammer | Eierkartons |
| Schneideraum | Kork über petrolfarbener Ölfarbe, Nordwand voller Filmstreifen. Auf einem Bild fehlt die Figur |
| Maske | Scherenschnitte in ovalen Rahmen, manche leer. Hinter den Gipsmasken glatt, damit man sie abzählen kann |
| Rohlingslager | rostiges Trapezblech über dunkler Ölfarbe |
| Kulisse 0417 | Raufaser |
| übrige Räume | wie gehabt: Ziegel, Schalung, Kacheln, Keilschaum, Holz |

- **Neue Wand:** Maler in `TAPETEN` mit Kachelgröße in `TAPETEN_SCALE`, Eintrag in `WAENDE`. Die Kachel muss an allen Kanten passen (`rundum` hilft). Keine Schrift, gegenüberliegende Wände zeigen das Muster gespiegelt.
- **Dunkle Kritzeleien und Abdrücke** brauchen eine mittelhelle Wand dahinter. Deshalb Kork und nicht überall Filmstreifen.
- Löcher und Fugen machen eine Wand von Weitem viel dunkler als ihre Farbe. Immer mit `rundgang.mjs` prüfen, hell und mit `--torch`.

## Geräte (22.12.)

Maßstab ist das Gerät aus „Der Regler“. Alles Technische im Studio stammt vom selben Hersteller und besteht aus denselben Teilen (`src/world/props/geraet.ts`), die Geräte selbst stehen in `geraete.ts`.

- **Gehäuse:** petrol lackiertes Blech (`lack`), sichtbare Schrauben, Holzwangen wo es wohnlich sein soll. Creme überstrahlt im Taschenlicht, Petrol nicht.
- **Was man abliest,** sitzt in einer schwarzen Blende mit Stahlring (`rahmen`, `ring`). Skalen und Zeiger sind gemalt und leuchten schwach von selbst (`skala`, `rundeSkala`, `maleZeiger`), auch im Dunkeln.
- **Was man anfasst,** ist geriffelt und hat eine Kappe in Orange, Koralle oder Creme (`knopf`). Höchstens ein roter Knopf je Gerät. Stahl (`stahl`) nur schmal: Vorstehende Stahlteile werden im Taschenlicht weiß.
- **Beschriftung:** Prägeband (`band`), leicht schief.
- Materialien kennen nur die Namen der Palette, Hex-Farben fallen auf Creme zurück. Hex geht nur in Schildern und gemalten Bildern.
- Bewegliche Teile in eine `part()`-Gruppe, darin selbst `bake()` aufrufen.
- **Dreiecke:** ein Gerät 2.000 bis 10.000, das Regiepult 27.000. Was kleiner als 2,5 cm ist, wirft bei Requisiten mit vielen Materialien keinen Schatten (`SHADOW_MIN` in `build/shapes.ts`).
- Ansehen: `node tools/playtest/nah.mjs regie_pult=0.6,25,0.4 regie_vu` (Name in der Welt = Weite, Drehung, Höhe, Zielpunkt).

## Gegenstände (22.12., nachts)

Alles, was man in die Hand nimmt oder aus der Nähe ansieht, folgt dem Look der Geräte. Bedrucktes liegt in `src/world/props/druck.ts`, die Sachen selbst in `gegenstaende.ts` (Tasse, Bänder, Diktiergerät, Sofortbildkamera, Bücher, Schlüssel, Zahlenschloss), `papier.ts` (Blätter, Pinnwand, Goldplatten, Aushänge) und `tischkram.ts` (Koffer, Bandkartons, Radio, Küche, Schuhe, Spielzeug, Masken).

- **Druck statt Farbfläche:** `druck(b, key, w, h, malen)` malt einmal je Schlüssel und teilt das Material. Zwanzig Blätter mit demselben Motiv sind ein Zeichenaufruf. Reihen von Schildchen auf einen Streifen malen, nicht einzeln (`schluesselbrett`).
- **Papier** ist nie weiß (`PAPIER`), sonst brennt es im Taschenlicht aus. Die Palettenfarbe `paper` wird im Verfall schwarz und taugt nicht für Lesbares. Schilder zum Lesen: Grund `#a3956e`, Schrift fast schwarz.
- **Pappe und Leder** über `einband(b, ton)`. `clay` und `cream` sind auf großen Flächen zu hell.
- **Nicht spiegeln** mit negativem `scale`: `bake` dreht die Flächen nicht mit, das Teil wird schwarz. Rechts und links als eigene Form bauen (`schuhForm`).
- **Taschenlampe in der Hand:** `src/world/game/handlampe.ts`. Reine Ansicht auf Kamera-Ebene 1, damit Fotos, Spiegel und Bildschirme sie nicht zeigen. Sie bekommt ihr Licht aus einer gemalten Matcap und verschwindet bei Filmsequenzen, am Bildschirm, im Sucher und solange man etwas trägt.
- Ansehen, hell und dunkel, mit Dreieckszahl: `node tools/playtest/tisch.mjs spule 'gegenstand:{"form":"band"}' [--dunkel] [--wand]`.
## Hülle der Räume (22.12., nachts)

Türen, Leisten, Schilder und Rahmen stammen aus derselben Werkstatt. Tapete, Holz und Farben bleiben, dazu kommt Messing (`sun`, halb metallisch).

- **Türen** (`src/world/build/tuerblatt.ts`): `bauartVon` wählt aus Türdaten und Räumen. `studio`: lackiert, unten das Tapetenmotiv als Relief, Trittblech. `schall` (`heavy`): Rautenpolster mit Ziernägeln, Hebelgriff. `blech` (Hinterhaus, Keller, Hof): Kantungen, Nieten, Warnstreifen, Lüftungsschlitze. `holz` (`color: 'wood'`): Kassetten und Schmiedebänder. `glas`: Griffstange. Farbe, Text und Maße kommen weiter aus dem Level.
- Die **Klinke** geht beim Öffnen herunter und zittert beim Rütteln. Unten bleiben 2 cm Spalt.
- **Leisten** haben Querschnitte (`PROFIL` in `build/profile.ts`), an der Wand höchstens 4 cm tief. Räume in `GLATT` (`build/roomShell.ts`) werden eigens gestaltet und behalten glatte Leisten. Fenster ins Freie haben Flügelrahmen, Griff und Bank (`Opening.aussen`), Türen eine Messingschwelle (Mesh `messing`).
- **Schilder** (Requisite `schild`, Fabrik in `props/huelle.ts`): `art` ist `emaille`, `spruch` (groß im Holzrahmen), `etikett` (klein im Messinghalter) oder `zettel` (Papier mit Reißzwecken). Ohne Angabe entscheidet die Größe. Das ganze Schild hängt an der Beschriftung: Wer sie versteckt, versteckt alles.
- **Bilderrahmen:** `gerahmt` und `schmalGerahmt` in `props/rahmen.ts`.
- **Schalter** in Räumen aus Mauerwerk und Beton haben ein Rohr bis zur Decke (`params.leitung`), sonst eine Steckdose darunter.
- **Sparen:** Runde Rahmen mit `rundrahmen` statt `rahmen` (ein Viertel der Dreiecke). `userData.flach = true` vor `bake()`: kein Schatten. Türen zeichnen nur die Seite, vor der die Kamera steht, Kleinteile und Klinken nur bis 8 m. Eine Tür kostet so 1.500 bis 5.000 Dreiecke.

## Möbel und Lampen (22.12., nachts)

Sessel, Betten, Theken, Regale, Leuchten, Pflanzen und Teppiche sind aus einem gemeinsamen Baukasten: `src/world/props/moebelbau.ts`. Die Stücke stehen in `sitzmoebel.ts`, `kastenmoebel.ts`, `lampen.ts` und `gruenzeug.ts`, die Rasterleuchte unter der Decke in `src/world/build/leuchten.ts`.

- **Werkstoffe:** Nussbaum (`nuss` hochkant, `nussQuer` liegend), Messing, Stahl, Gummi, Lack (`glatt`), Cord, Webstoff, Leder, Rohrgeflecht. Die Maserung kommt aus den Mustern `furnier`, `furnierquer`, `cord`, `stoff`, `leder`, `geflecht` (`style/textures.ts`). Farben weiter nur mit Palettennamen.
- **Formen:** `kissen` (weicher Körper mit Bauch, Mulde und Heftknöpfen), `keder` (Schnur um eine Kante), `sitzkissen`, `schale` (Sitzschale aus Querschnitten), `rohr` (gebogenes Rohr), `bein` (konisch, mit Messingschuh), `dreh` (Drehteil mit Achse nach oben, `falten` gibt Plissee), `griff`.
- **Jedes Stück hat Holz, Metall und einen weichen oder farbigen Teil** und mindestens ein Detail, das man erst aus der Nähe sieht: Schrauben, Etiketten, eine Zugkette, ein Handtuch im Fach.
- **Leuchtendes** mit `schein` bauen: zwei Fassungen desselben Teils, an und aus, folgen dem Raumlicht. Das Licht selbst bleibt eine Lampe in der Raumbeschreibung, die Zahl der Lichter ändert sich nicht.
- **Zimmerpflanzen** wählen ihre Art nach der ID (Fensterblatt, Gummibaum, Bogenhanf) oder über `kind`.
- **Sparen:** Jedes eigene Material ist ein Zeichenaufruf je Möbel, deshalb kennt `glatt` nur zwei Glanzstufen. Was oft steht (Saalstühle, Krankenbetten, Regale), nimmt `grob` bei `kissen` und bleibt unter etwa 3500 Dreiecken und sechs Aufrufen. Richtwert für Umbauten: je Raum höchstens 40 Aufrufe und 40 000 Dreiecke mehr.
- Maße, Kollision, Anker und `api` der Stücke sind fest: Figuren sitzen und liegen darauf.
- Ansehen und messen: `node tools/playtest/schau.mjs sofa sessel stehlampe` (ohne Namen: alle).

## Draußen (22.12.)

Die Straße ist dieselbe Kassette wie das Haus: warmes, leicht milchiges Tageslicht, nachts Natriumlicht gegen Blau, im Morgenrot dunkle Umrisse.

- **Formen eckig, Oberflächen genau:** Häuser und Autos haben wenige Flächen. Reich werden sie durch Muster in echter Größe (Pfanne 23 cm, Klinker 25 cm) und Kleinteile, an denen man 1979 erkennt.
- **Muster blenden mit der Entfernung aus** (`FERN` in `draussen/material.ts`), sonst flimmern sie auf dem Band.
- **Alles steht auf einem Schatten.** Wer etwas dazustellt, trägt es in `draussen/schatten.ts` ein.
- **Drei Farben des Studios** (Braun, Koralle, Sonnengelb) laufen als Streifen um die Fassade und kehren an Bus, Saalwand und Plakaten wieder.

## Figuren

Gäste von 1979, die nach dem Kippen leer zurückbleiben. Alles dazu in `docs/figuren.md`, Bild `docs/art/figuren-fassung4.jpg`. Frühere Fassungen (Kapsel-Puppen, „Die Schlafenden“ im Kittel mit Gipsmaske) sind verworfen, die Gipsmasken hängen noch als Requisite im Maskenraum.

## Licht und Oberfläche (Nacht 21./22.12.)

- **Schlagschatten:** Genau eine Deckenlampe wirft Schatten, immer die nächste brennende (`style/lights.ts`). Vorher taten es mehrere, das war teurer und sah flacher aus.
- **Kontaktschatten:** Ein Durchgang in halber Auflösung dunkelt Ecken und Fugen ab (`style/post.ts`). Auf Grafikstufe „niedrig“ aus.
- **Relief:** Flächen bekommen Tiefe aus der Helligkeit ihrer Textur. Nasse, spiegelnde Flecken auf Böden wachsen mit dem Verfall (`style/materials.ts`).
- **Staub** schwebt im Licht der Lampe und des Taschenlichts (`style/dust.ts`).
- **Kanten:** `rbox` gibt allem über 9 cm eine schmale Fase. Rund wird es nur mit negativem Wert (Polster).
- **Pflanzen** bestehen aus einzelnen Blättern, Bäume aus unregelmäßigen Ballen mit Blattbüscheln. Keine glatten Kugeln mehr.
- **Zweige bleiben im Raum:** `imRaumHalten` (`src/world/build/gruen.ts`) drängt beim Aufstellen alles, was durch Wand oder Decke ginge, weich davor zusammen. Neues Grünzeug meldet sich in seiner Fabrik mit `istGruen(b.group, kern)` an. Palmen trotzdem mindestens 0,6 m von der Wand stellen, sonst sehen sie gequetscht aus. Steht ein hohes Möbel daneben, begrenzt `params.platz` (z. B. `{ w: 0.68 }`) die Reichweite. `tests/world.gruen.test.ts` prüft alle Räume, alle Zustände und die Bäume draußen (Kronenweite `CROWN`).
- **Plakate und Bilder** malt `picture()` in `build/shapes.ts` zur Laufzeit. Fotos, Porträts und Plakatmotive kommen als Dateien aus `public/bilder/` (`docs/bilder.md`), das gemalte Bild ist der Ersatz, bis sie geladen sind.
- **Lampen aus** immer über `intensity` oder `setOn`, nie über `visible` (sonst übersetzt die Grafikkarte neu und das Spiel hakt).

### Ergänzung 22.12.
- **Lichtkegel:** Das Taschenlicht und die vier hellsten Lampen leuchten sichtbar in der Luft, Figuren werfen Schatten hinein (`HAZE_FRAG` in `style/post.ts`, Stärke `haze` in `decay.ts`).
- **Spiegelungen** nur auf glänzenden, nach oben zeigenden Flächen, aus dem Bild selbst (`REFLECT_FRAG`). Der Glanz steht im Alphakanal der Szene, deshalb nur während `StylePost.render`.
- **Porträts und Landschaften** malt `build/gemalt.ts`: `bildnis(…, 'heil' | 'leer' | 'zerkratzt')` und `landschaft()`.
- **Kein `ctx.filter`** auf 2D-Flächen, Safari kennt es nicht. Weiche Kanten aus Verläufen oder gestapelten Rechtecken.

### Filmisches Bild (22.12., zweite Runde)
- **Streulicht der Taschenlampe:** Der Fleck, den sie trifft, leuchtet den Raum schwach mit aus, in der Farbe der Fläche. Der Treffer wird gegen die Kollisionsquader gerechnet (`world/game/torchHit.ts`), das Licht selbst im Material (`uSbBouncePos`, `uSbBounceColor`). Kein zusätzliches three.js-Licht, die Lichterzahl bleibt gleich.
- **Finstere Räume:** Dort ist der Kegel enger und das Streulicht schwächer (`docs/world.md`, „Dunkle Stellen“).
- **Lampe in der Hand:** Der Kegel folgt dem Blick kurz verzögert und steht nie ganz still (`sway` in `style/lights.ts`).
- **Belichtungsautomatik:** Das Bild regelt helle Szenen träge herunter und dunkle fast nicht hoch (`METER_FRAG` in `style/post.ts`). Dunkel bleibt dunkel.
- **Röhrenkamera:** Helle Stellen ziehen beim Schwenken nach (`lag` in `decay.ts`) und haben einen roten Saum (`halation`).
- **Farben:** `contrast` und `split` in `decay.ts`. Schatten blaugrün, Lichter warm, der Gelbstich im heilen Bild ist halbiert.
- **Sonnenstrahlen** durch Fenster und Baumkronen ab Stufe Mittel (Schattenbild der Sonne in `HAZE_FRAG`).
- **Raumfarbe:** Der Boden färbt das Licht, das von unten kommt (`setRoomTint`).
- **Gebrauchsspuren:** Feste Flächen haben hellere und dunklere Zonen, ungleichmäßigen Glanz und oben vergilbte Wände (`uSbWear`).
- **Draußen:** Palettenfarben `gras` und `laub`, Muster `rasen` und `hecke`, Wolken im Shader (`CLOUD_GLSL` in `game/surroundings.ts`). Im Haus bleibt `mint` die Tupferfarbe.
- **Baustoffe:** Muster `ziegel` (überstrichenes Mauerwerk) und `schalung` (Sichtbeton mit Bretterabdruck) für Hinterhaus und Keller (`docs/world.md`, „Architektur“).

### Licht von draußen (22.12.)

- **Wände und Decken werfen Schatten.** Jeder Raum hat einen unsichtbaren Schattenkörper (`shadow` in `build/roomShell.ts`). Vorher schien die Sonne durch das Dach und machte den ganzen Teppich im Empfang gleich hell. Jetzt kommen Sonne, Mond und Blitz nur durch Fenster und Glastür.
- Nachts scheint schwaches Mondlicht durch die Fenster (`weather.moon`). Ohne Schatten (Stufe Niedrig) ist es drinnen nur ein Hauch, weil es sonst durch Wände ginge.
- Tagsüber etwas mehr Streulicht und weniger Lampe (`decay.ts`: `hemi`, `lamp`), damit Böden nicht ausbrennen. In den späten Akten ist das Dunkel neben dem Taschenlicht nicht mehr ganz schwarz.
- Mond und Blitz stehen still, ihr Schatten wird nur jedes sechste Bild gerechnet.

### Lichter im Zaum (22.12., abends)

Anlass: Manches spiegelte grell, die Taschenlampe machte aus jeder nahen Wand einen weißen Fleck.
- **Taschenlicht aus der Nähe:** Es wird unter vier Metern kaum noch heller (`LIGHTS_PARS` in `style/materials.ts`, erkannt am Abfall von genau 1). Schilder, Tapete und Kacheln bleiben im Kegel lesbar. Der Rand des Kegels ist weicher (`torchCookie`).
- **Weiche Schulter:** Alles über `SHOULDER` wird im Kamerabild gestaucht statt abgeschnitten (`TAPE_FRAG` in `style/post.ts`), die Filmkurve wirkt in den Lichtern nur schwach.
- **Glanz:** Glanzpunkte sind begrenzt, die kleinste Rauheit ist 0,2 (`SPECULAR_MAIN`). Metall spiegelt Decke und Boden, sonst wäre es schwarz mit weißen Strichen. Gespiegelte Lampen auf Böden sind gedämpft.
- **Leuchtschilder** (`label` mit `glow`) sind nicht mehr reinweiß.
- **Band:** Nachbarzeilen wandern gemeinsam. Kanten wellen sich leicht, statt zu zerfransen.
- **Grundlicht** (`hemi`) ist vor allem in der Mitte des Spiels niedriger, Ecken werden dunkler.
- **Muster `estrich`:** gegossener Kellerboden mit Fugen, Rissen und Wasserrändern.
- **Bäume der Umgebung:** `world/game/baeume.ts`, je Art eine nahe und eine ferne Krone als InstancedMesh, im November zum Teil gelb und rostig.
- **Prüfen:** `node tools/playtest/rundgang.mjs --torch --near --lights off` macht Bilder aus allen Räumen und nennt den Anteil ausgebrannter Bildpunkte. Über 1 Prozent im Taschenlicht ist zu hell.

### Figuren im Halbschatten (23.12.)

Nachts steht keine Figur voll im Licht. Von Weitem ist sie ein Umriss vor der hellen Wand, aus der Nähe liegt eine Gesichtshälfte im Dunkeln, und wenn sie auftaucht, springt hinter ihr kurz die tote Deckenlampe an. Alles dazu in `docs/grusellicht.md`.

### Aus einem Guss (23.12.)

Maßstab für jedes Bild sind Heizungskeller und Vater-Szene: tiefe Schatten, ein klar sichtbarer Ursprung des Lichts, Petrol gegen Orange und Nussbaum.
- **Farbe auch im Verfall:** `saturation`, `night`, `fade` und `contrast` in `decay.ts` lassen die Nacht dunkel, aber nicht mehr grau und grün werden. Dunkel macht das fehlende Licht, nicht fehlende Farbe.
- **Große Flächen dunkel und satt** (`tinte`, `petrol`, `brown`, Nussbaum, Tapete). Pastell (`lilac`, `sky`, `clay`) und `cream` ohne Muster wirken auf ganzen Wänden wie unfertig, sie gehören auf Türen und Kleinteile. Böden unter Lampen wirken viel heller, als die Palette sagt: `brown` wird tags orange, `tinte` wird petrol.
- **Licht kommt aus einem Ding, das man sieht:** Pendelleuchte in der Teeküche, Kegel über dem Mikrofon in Kabine 1, Stehlampe in Kabine 2.
- **Lichtinseln bei Nacht:** eine schwache Lampe mit `always` je Raum, wo ohnehin etwas leuchtet (Getränkeautomat im Foyer, Zeiger am Regiepult, die rote Sonne am Empfang). Höchstens Stärke 0,2 und nur in Räumen, die nicht `finster` sind. Die Zahl der gleichzeitig sichtbaren Lichter bleibt durch `pinLightCount` gleich.
- **Keilschaum** (`akustik` in `props/studio.ts`): Platten mit Rippen, `color` und `color2` frei wählbar.
- **Prüfen:** `rundgang.mjs --torch --lights spiel` zeigt die Räume mit dem Licht, das sie im Abschnitt wirklich haben.

## Menüs und Oberfläche (für `src/ui`)

- Das Bild trägt eine Videorekorder-Einblendung (`createTapeOsd`): „PLAY ▶“ oben links, Datum unten links, Bandzähler unten rechts, weiße Blockschrift mit leichtem Farbsaum. Sie kippt zu „REC ●“ und kaputtem Datum. Die Menüs dürfen sie übernehmen oder ersetzen.
- Menüs am Anfang: wie Drucksachen einer Firma von 1979. `paper` als Grund, `ink` als Schrift, `orange` und `petrol` als Flächen, kleine Radien (10 px), kräftige Groteskschrift. Beide Schriften lokal einbinden.
- Mit steigendem `decay`: Ecken eckig, Farben raus, am Ende heller Text auf Schwarz in der Blockschrift der Einblendung.
- `style.cssVars()` liefert `--c-<farbname>`, `--decay`, `--radius`, `--shadow-alpha`, `--grain`, `--wobble`, `--letter-spacing`.

## Schnittstelle (Kurzform, Details im README)

```ts
import { createStyle, createRohling, createTapeOsd } from './world/style';

const style = createStyle({ renderer: ctx.render.renderer, scene: ctx.render.scene, camera: ctx.render.camera });
ctx.render.setPipeline((dt) => { style.update(dt); style.render(); });

style.setDecay(0.3);                      // Zielwert, wird weich angefahren
style.setDecay(0.8, { instant: true });   // Sprung

style.materials.get('wall');              // wall, wallAccent, wainscot, trim, floor, carpet, lino, tiles, ceiling, wood,
                                          // metal, plastic, fabric, plant, glass, prop, danger, glow, rohling, cloth
style.materials.make({ color: 'petrol', pattern: 'tiles', patternColor: 'white' });
style.materials.makeScreen(videoTexture); // Röhrenmonitor, auch für das Webcam-Bild

style.lights.addLamp({ position: [0, 2.7, 0] });                              // Deckenleuchte
style.lights.addLamp({ position, kind: 'point', color: 'coral', immune: true }); // Aufnahme-Rot, stirbt nie
const torch = style.lights.createFlashlight(ctx.render.camera);

style.fx.glitch(0.8, 0.4);      // Bandriss für Schocks
style.fx.flash('coral', 0.15);  // Farbblitz
style.fx.setEyelid(0..1);       // Lid schließt sich (Augen-zu-Phasen)
style.fx.setBreath(0..1);       // Bild atmet (Mikro-Pegel)
style.fx.setTape(0..1);         // dauerhafte Bandstörung
style.fx.setDarkness(0..1);     // Licht aus
style.setReduceFlashing(true);  // Stream-Modus, Lichtempfindlichkeit
```

## Farbstimmung je Raum (22.12.)
`src/world/style/mood.ts` legt einen Hauch Farbe über das ganze Bild: Keller und Heizung rostig, Archiv und Schneideraum sepia, Schlafsaal und Hof blau, Hinterhaus und Lager krankes Neon, Sendesaal und Maske rosa, Teeküche und Abgleich grünlich. Die Helligkeit bleibt gleich, Aufnahme-Rot bleibt rot, bei heiler Welt ist es kaum zu sehen. Neuer Raum: Eintrag in `ROOM_MOODS`, sonst neutral.

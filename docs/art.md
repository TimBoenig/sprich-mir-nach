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
3. **Wände zweiteilig:** oben `wall` (Tapete), unten bis 0,90 m `wainscot` (Holz), dazwischen eine Leiste `trim`. Das macht sofort 1979.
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
| `mint`, `sky`, `sun`, `lilac` | #8FBF9A, #9CC7D8, #E2B04A, #A58FB0 | Tupfer, Pflanzen, Glas, Deko |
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
| 0.75 | **Verfall** | Hauslicht fast tot. Taschenlicht, Restlicht-Grün, starkes Rauschen, Laufstreifen, Schatten in Menschenform an den Wänden. Nur Aufnahme-Rot hat noch Farbe. |
| 1.00 | **Verstörend** | Schwarz bis auf den Lichtkegel, Monitore und rote Lampen. Schweres Rauschen, Bandrisse, die Dunkelheit greift vom Rand ins Bild. |

Der Wert soll langsam wandern (über Minuten) und nur bei Schocks springen. Vorschlag: Der Kern leitet ihn aus Akt und Vollständigkeit ab (Akt 1 bei 0 bis 0.2, Kipp-Moment Sprung auf 0.7, danach 0.6 bis 1) und gibt denselben Wert an `HudState.decay`.

## Rohlinge: „Die Schlafenden“ (Fassung 2, 21.12.)

Tim fand die alten Kapsel-Puppen nicht unheimlich. Aus drei Entwürfen (`docs/art/figuren-entwuerfe.jpg`) wurden die Schlafenden gewählt: menschlich gebaute Figur im dunklen Kittel, der Kopf in Tuch gewickelt, davor die Gipsmaske eines Spenders mit geschlossenen Augen. Schild „ANDENKEN NR. …“ an der Brust.

- Bauen: `createGestalt(style.materials, { variant: 'maske', sit, height, pale })` in `src/world/style/gestalten.ts`. In der Welt weiter als Requisite `rohling` (Parameter und api wie vorher, dazu `setPose`, `releaseHead`, `variant`).
- Bewegen: `createGestaltMotion` in `gestaltMotion.ts`. Man sieht sie nie gehen. Beim Hinsehen stehen sie still und drehen den Kopf unmerklich nach. Beim Wegsehen wechseln sie ruckartig die Haltung. Beim Blinzeln und kurz danach sind die Augen der Maske offen. Selten zuckt der Kopf. Die Stärke hängt am Verfall (unter 0.1 reine Musterfigur).
- **Fassung 3 (22.12.):** Vom Kopf hängt Bandsalat statt Haar (fällt auch beim Kriechen und Hängen nach unten), der Kittel hat Falten, Knopfleiste und zerfransten Saum, der Mund ist zugenäht, die Finger sind länger. Dritte Maske mit aufgerissenem Kiefer, aus dem Band läuft: nur aus nächster Nähe und nur für einen Moment, `setFace('schrei')`. Neue Haltungen `kauern`, `kriechen`, `kriechen2`, `packen`, `spaehen`, `spaehen2`, `verbergen`, `schritt2`, dazu `setHang(Höhe)` für die Decke. Bilder: `docs/art/figuren-fassung3.jpg`, `docs/dread/wesen.jpg`.
- Zwei weitere Varianten sind fertig nutzbar: `verhuellt` (Mensch unter Laken, Gesicht dreht sich unter dem Stoff nach) und `belegschaft` (Uniform von 1979, verschmiertes Gesicht).
- Lehre: Das Taschenlicht kommt von vorn und macht Relief flach. Gesichtszüge sind darum als Schatten in die Textur gemalt, Farben per eigener Textur dunkler als die Palette.
- Testszene: `/src/world/style/demo/gestalten.html?v=maske&shot=nah`.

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
- **Lampe in der Hand:** Der Kegel folgt dem Blick kurz verzögert und steht nie ganz still (`sway` in `style/lights.ts`).
- **Belichtungsautomatik:** Das Bild regelt helle Szenen träge herunter und dunkle fast nicht hoch (`METER_FRAG` in `style/post.ts`). Dunkel bleibt dunkel.
- **Röhrenkamera:** Helle Stellen ziehen beim Schwenken nach (`lag` in `decay.ts`) und haben einen roten Saum (`halation`).
- **Farben:** `contrast` und `split` in `decay.ts`. Schatten blaugrün, Lichter warm, der Gelbstich im heilen Bild ist halbiert.
- **Sonnenstrahlen** durch Fenster und Baumkronen ab Stufe Mittel (Schattenbild der Sonne in `HAZE_FRAG`).
- **Raumfarbe:** Der Boden färbt das Licht, das von unten kommt (`setRoomTint`).
- **Gebrauchsspuren:** Feste Flächen haben hellere und dunklere Zonen, ungleichmäßigen Glanz und oben vergilbte Wände (`uSbWear`).
- **Draußen:** Palettenfarben `gras` und `laub`, Muster `rasen` und `hecke`, Wolken im Shader (`CLOUD_GLSL` in `game/surroundings.ts`). Im Haus bleibt `mint` die Tupferfarbe.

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

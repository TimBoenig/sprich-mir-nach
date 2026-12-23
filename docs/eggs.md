# Easter Eggs und Minispiele (src/eggs)

Auftrag von Tim (21.12.2026): „noch krassere Sachen“, Minispiele und Easter Eggs, die man vor allem am Anfang
und im Wartezimmer erkunden kann, dazu kleine Überraschungen überall im Spiel. Alles ist freiwillig; die Story
braucht nichts davon. Während eines Minispiels steht die Spielzeit (ctx.pause), die Story wartet also mit.

## Was es gibt

| Wo | Was | Sensor |
|---|---|---|
| Vorplatz (an der Fassade) | **Fotoautomat**: vier Bilder mit Countdown, Streifen „STUDIO MORGENROT · TT.MM.1979“. Auf dem vierten Bild steht eine Gestalt ohne Gesicht hinter dir (nur auf dem entwickelten Foto, nicht in der Vorschau). Ohne Kamera: Testbild, die Gestalt ist trotzdem da. | Webcam |
| Vorplatz | **Kaugummiautomat** (10 Pf): Kugeln mit kleinen Texten. 4. Zug Ring „0417“, 7. ein Milchzahn, 11. es klopft zurück, 17. ein Auge. Danach leer. | – |
| Wartezimmer (Fernsehwagen links neben dem Durchgang) | **Telespiel**: Tennis wie 1977 gegen Juna, bis 5. Schläger per Kopf heben/senken (Webcam), Summen (Tonhöhe) oder Maus/W-S; Tasten 1/2/3 wechseln. Ab Akt 2 heißt der Gegner 0417 und macht deinen Schläger 0,35 s später nach; Endtext „Jetzt habe ich auch deine Hände.“ | Webcam, Mikro |
| Wartezimmer | **Radio**: Sender durchschalten (Wetter in Schleife, Verkehrsfunk, Zahlensender 0417, Morgenlied, Hörerwunsch von Margit, Gruß an den eigenen Namen). Ab Akt 2 nur Rauschen und „Sprich mir nach.“ Spricht gerade eine Figur, nur Rauschen. | – |
| Wartezimmer | **Porträts „Unsere Stimmen“**: jeder Rahmen 0408 bis 0417 hat einen Text; ab Akt 2 andere Texte. Alle zehn gelesen: „Und sie kennen dich.“ | – |
| Überall | **Sieben Sonni-Figuren** (Aufziehfigur aus „Guten Morgen mit Juna“): Empfang hinter dem Tresen, auf dem runden Sofa hinter dem Aquarium, Gangende bei der Palme, Teeküche auf dem Schrank, Lichtstudio neben der Musterfigur, Regie in der Ecke, auf Junas Bett. Jede sagt einen Satz, der Satz kippt mit der Zahl. Alle sieben: Morgenlied. | – |
| Überall | **Tipp-Codes** auf der Tastatur: 0417, JUNA, SONNI, HILFE/HELP, MORGENROT, SCHUPPE/SCALES, HALLO/HELLO. | – |
| Akt 1 / ab Akt 3 | **Winken** in die Webcam (offene Hand, erhoben): Juna winkt zurück; später „Nicht winken. Sonst winken sie zurück.“ Je einmal. | Webcam |

## Stille Verstecke (22.12., `secrets.ts`)

Tims Wunsch: Easter Eggs auf der Map, „welche aber nicht so auffällig sind“. **Regel:** kein Knopf, kein Untertitel, kein Zähler, kein Ziel, keine Kollision. Gefunden wird durch Hinsehen, Stehenbleiben oder Lampe aus. Wer nichts merkt, verpasst nichts. **Achtung, Lösungen:**

| Wo | Was | Wie man es findet |
|---|---|---|
| Vorplatz, Weg | **Hüpfkästchen** aus Kreide | nacheinander auf 0, 4, 1, 7 stehen bleiben (je 0,7 s, Drüberlaufen zählt nicht): ein Kind lacht leise, in den Feldern steht nur noch 0417 |
| Empfang, Fußleiste neben der Palme | **Mausetür** mit Licht darunter | genau hinsehen: Das Licht geht aus. Nach vier Sekunden brennt darüber eine winzige AUFNAHME-Lampe |
| Teeküche, Wand am Lichtschalter | **Messlatte** von Juna, 1966 bis 1987 | ab 1979 (Junas Todesjahr) wächst sie nicht mehr, gemessen wird trotzdem. Ab Akt 2 kommt „0417, heute“ dazu |
| Sonnengang, Ostwand, z 3,7 (ab Akt 2) | **Auge in der Tapete** | geht im Rücken auf und bei Blick zu. Beim dritten Mal bleibt es offen |
| Schlafsaal, Gewölbe über Bett 0417 (ab Akt 3) | **Leuchtsterne** | nur ohne Taschenlampe. Wer hinsieht, dem gehen sie einzeln aus, bis zwei bleiben. Die blinzeln |
| Hoftreppe und Treppenhaus, unten (ab Akt 3) | **Leuchtschrift** | nur ohne Taschenlampe |
| Archiv, unter dem Fenster zum Tiefenarchiv (Akt 4) | **„T. B. war hier“** | in den Beton geritzt |
| Sieben Räume (`SMALL_SPOTS`) | **Der Kleine**, ein Rohling von elf Zentimetern | ansehen, wegsehen, fort. Wer vier gesehen hat, findet ihn in Junas Zimmer auf dem Tisch, nicht mehr allein |

Plätze stehen in `SECRET_SPOTS`, `SMALL_SPOTS` und `SMALL_HOME`. Der Test stellt den Kleinen auf jedes Möbel und meldet, wenn er in der Luft steht. Leuchten braucht eine ausgeschaltete Lampe und dunkles Raumlicht, sonst nichts; es ist keine Lichtquelle. Während einer Szene (`situation.on`) machen die Verstecke kein Geräusch. Gefundenes liegt in `save.data.modules.eggs.secrets`, das Ereignis heißt `egg:found { id: 'secret_…' }`.

## Technik

- Eigene Requisiten (`egg_sonni`, `egg_telespiel`, `egg_fotoautomat`, `egg_kaugummi`) in `src/eggs/props.ts`, zur Laufzeit per
  `worldStage.world.spawnProp` gestellt. Raumdaten (studioMorgenrot.ts) bleiben unberührt. Plätze: `EGG_PROPS`, `SONNI_SPOTS` in `index.ts`;
  `tests/eggs.test.ts` prüft, dass nichts in Wänden, Möbeln oder Durchgängen steht.
- Bedienung über `ctx.interaction` (nur im selben Raum, nur in Akt 1–4). Das vorhandene „Radio“ der Welt wird stummgeschaltet und übernommen.
- Texte Deutsch/Englisch in `src/eggs/lines.ts` (eigene Tabelle wie src/extras). Story-Skript und `src/i18n/en.ts` unberührt.
- Spielstand: `save.data.modules.eggs` (gefundene Sonnis, Kaugummi-Zähler, gelesene Porträts …).
- Ereignis `egg:found {id, n?}` (für Erfolge/Statistik, noch niemand hört zu). Dienst `eggs.busy()`.
- Webcam-Bilder des Fotoautomaten bleiben im Arbeitsspeicher und verschwinden beim Schließen; im Streamer-Modus kein Kamerabild.

## Prüfen

`?debug=1&mock=1&fresh=1&phase=act1.waiting`, dann in der Konsole z. B.
`__world.teleportTo('wartezimmer', 2.0, 4.75, 90)` (vor dem Telespiel) oder direkt
`__game.interaction.get('egg:egg_telespiel').onInteract()`, `…('egg:egg_fotoautomat')`, `…('egg:radio')`, `…('egg:portrait_0416')`.

Nicht geprüft: echte Webcam (Kopfsteuerung, Fotos), echtes Mikro (Summ-Steuerung), Ton gehört.

# Mikrofon (src/sensor/mic)

Stand: Version 2, im Spielgerüst geprüft (typecheck, 42 Tests, vite build grün). Reines TypeScript, keine Laufzeit-Abhängigkeiten, alles lokal, Audio nur im Arbeitsspeicher. **Echtes Mikro im Browser ist noch nicht gegengetestet** (nur synthetisches Audio in Node). Beim ersten Lauf mit echter Hardware die Schwellen prüfen.

## Einbindung (Stand: an Kern angedockt)
`src/sensor/mic/index.ts` hat den default export `defineModule({ id: 'sensor.mic', priority: 10 })`. `init` meldet `LiveMic` (implementiert `MicSource` aus `@core/types`) per `ctx.sensors.setMicSource` an. Gameplay liest wie vorgesehen `ctx.sensors.mic` (`level, db, peak, silent, speaking, muted, pitchHz`). Muted ⇒ `status` bleibt `live`, `muted=true` (Kern entprellt und sendet `sensor:lost`); Gerät verloren ⇒ `status: 'error'`, verweigert ⇒ `'denied'`. Der Tastatur-Ersatz kommt im Kern (V/B/F7), `KeyboardMicSource` bleibt nur für eigenständige Tests.

Für alles, was `MicState` nicht hergibt (Flüstern/Schrei, Summen, Stimmclips, `relDb`), gibt es den Service `ctx.services.get('mic')`: `signals()` (volle `MicSignals`), `pickClip({cls,minS,maxS})`, `live.sys.melody.matches(MORGENLIED)`, `live.sys.recorder`, `applyEffect(...)`. Zusatz-Ereignisse auf dem Bus: `mic:spike`, `mic:shout`, `mic:vocal {active, cls}`.
`calibrate(seconds)` (Raumton `seconds`, dann Begrüßungstext, dann Flüstern) liefert `micNoiseFloorDb`/`micVoiceDb` für `save.setCalibration`; beim Start wird das Profil daraus wiederhergestellt. Aufnahmen: `start()` setzt den Recorder-Consent (Opt-in ist da bereits erfolgt), `stop()` löscht alle Clips.
```ts
const m = ctx.services.get('mic');       // MicService
m.signals()?.relDb; m.signals()?.cls;    // 'whisper' | 'speech' | 'shout' …
```
Standalone-Variante (ohne Kern): `new MicSystem(new WebMicSource())` mit `onSignals`, `on('spike', …)` etc.

## Signale (`MicSignals`)
| Feld | Bedeutung |
|---|---|
| `relDb` | geglätteter Pegel minus kalibrierter Ruhepegel, **die Hauptgröße** |
| `loudness` | 0..1 (Ruhepegel bis Schrei-Pegel), z. B. für HUD `micLevel` und `art.fx.setBreath` |
| `cls` | `silent`, `breath`, `whisper`, `speech`, `shout`, `noise` (laut, unstimmhaft) |
| `vocal`, `vocalFor` | Flüstern/Sprechen/Schreien aktiv, seit wie vielen s |
| `quietFor` | s ohne Pegel über Ruheschwelle (Atmen erlaubt, Knall/Stimme setzt zurück) |
| `silentFor` | s fast lautlos (strenger, Atmen kann es brechen) |
| `spike` | plötzliches unstimmhaftes Geräusch genau in diesem Frame (auch Event) |
| `humming`, `semitone` | stabiler gehaltener Ton, Tonhöhe in Halbtönen rel. A4 |
| `sensor` | `ok`, `muted`, `lost`, `denied`, `idle` |
| `coveredSuspect` | Pegel > 10 dB unter Ruhepegel seit > 3 s |
| `breathsPerMin`, `sinceBreath` | Atemschätzung |
| `simulated` | Daten kommen vom Tastatur-Ersatz |

**Regel für alle Mechaniken:** zuerst `sensor` prüfen. Ist es nicht `ok`, darf Stille nie als Erfolg zählen. Dann greift der Sensorausfall-Pfad (Story: „So still kann niemand sein“, Vollständigkeit steigt).

## Was ist verlässlich genug für Mechaniken?
| Signal | Urteil | Hinweise |
|---|---|---|
| Stille halten (`quietFor`) | **verlässlich** | gegen Ruhepegel kalibriert, Atmen und leises Tippen erlaubt. Schwelle 4 bis 8 dB über Ruhepegel. Lüfter, die anspringen, können reißen (Toleranz-Puffer im Spiel einbauen). |
| Spike / Knall | **verlässlich** | Husten, Klatschen, Tür, Tastaturschlag nah am Mikro. Kein Unterschied zwischen Ursachen. |
| Schrei (`shout`) | **verlässlich** | stimmhaft und ≥ Sprechpegel + 10 dB. Ein sehr lautes Lachen kann auch zählen (passt zur Story). |
| Sprechen vs. Flüstern | **brauchbar** | Unterscheidung über Stimmhaftigkeit plus Pegel. Leises Sprechen nah am Mikro kann als Flüstern zählen und umgekehrt. Für „Flüstern ist leise genug, Sprechen nicht“ lieber `relDb`-Schwelle statt `cls` nutzen. |
| Sprechen/Stille-Zustand allgemein (`vocal`) | **verlässlich** | Wortlücken < 0,25 s werden überbrückt. |
| Mute-Erkennung | **brauchbar** | Browser-Track `muted`/`enabled=false`/`ended` ist sicher. Digitale Stille (exakt 0 für 1,2 s) fängt Hardware- und OS-Mute ab. Mikros mit hartem Noise-Gate können fälschlich als `muted` gelten (selten). Ein stummgeschaltetes Mikro im Chat-Programm ändert das Signal nicht. |
| Mikro abgedeckt | **schwach** | `coveredSuspect` nur als Hinweis (Daumen auf Mikro dämpft nicht immer 10 dB). Nicht allein für harte Strafen verwenden. |
| Summen / Morgenlied | **brauchbar** | Ruhiges, klares Summen oder „Mmm“ funktioniert, auch transponiert. Toleranz ±0,8 Halbtöne pro Ton. Der Unterschied „letzter Ton einen Halbton zu tief“ ist im Test erkennbar, aber bei verstimmten Spielern grenzwertig: der Ablauf sollte ein Echo vorspielen, damit man sich einhört. Kopfhörer empfohlen, Lautsprecher erzeugen Rückkopplung. |
| Atmen (`breath`, `breathsPerMin`) | **unzuverlässig** | Nur bei Headset oder nahem Mikro und ruhigem Raum. Nur als Atmosphäre oder Bonus nutzen (Atem lauter machen, wenn erkannt), nie als Pflicht („Atem anhalten“). |
| Lautstärke als Bild-Effekt (`loudness`) | **verlässlich** | glatt, gut für Atmen des Bildes. |

## Kalibrierung (als „Mikrofon-Check“ getarnt)
Drei Schritte, Texte in `CAL_PROMPTS`: Raumton (4 s still), Begrüßungstext vorlesen (2,5 s Stimme), Seriennummer flüstern (2 s). Daraus entsteht `MicProfile` (Ruhepegel, Streuung, Flüster-, Sprech-, Schreipegel, `confidence`). Fehlt ein Schritt (Timeout 15 s), greifen Defaults und `confidence` sinkt. Mute oder Ausfall pausieren die Kalibrierung. Das Profil kann gespeichert (`mic.profile`) und mit `mic.setProfile()` wiederhergestellt werden. Die Aufnahme in diesen Schritten ist die erste Stimmprobe, wenn `recorder.setConsent(true)` vorher gesetzt war.

## Stimmaufnahmen
`VoiceRecorder`: nimmt Flüstern, Sprechen und Schreien als kurze Clips auf (0,35 bis 8 s, max. 16, 0,25 s Vorlauf), nur im Speicher, nur nach `setConsent(true)`; `setConsent(false)` oder `wipe()` löscht alles. Die benannten Clips der Geschichte (`startTake`) sind etwas anderes: Sie bleiben beim Spielstand (`docs/story-impl.md`). Hat das Modul in einem Take eine Stimme erkannt, kommt er nie leer zurück, auch wenn sie kaum über dem Raum liegt. `pick({cls, minS, maxS})` liefert einen Clip. `applyEffect(name, data, sr)` verfremdet: `reverse`, `demon` (tiefer + Echo), `child`, `ring`, `stutter`, `whisper` (Tonhöhe zerstört), `echo`, `crush`. `playSamples(ctx, data, sr, {gain, pan})` spielt über WebAudio ab (Pan für „hinter dir“). Audio-Bereich kann damit über den eigenen Kontext/Bus abspielen.

## Tastatur-Ersatz (`KeyboardMicSource`)
Erzeugt synthetische Frames, die durch dieselbe Analyse laufen (`simulated: true`). Tasten (frei änderbar über `DEFAULT_KEYS`, WASD bleibt frei): **J** flüstern (halten), **K** sprechen, **L** schreien, **H** atmen, **U** Knall (einmal), **I** Mute an/aus. Für Summen gibt es keine Taste, `mic.melody` kann im Test über `Synth.hum` gefüttert werden. Der Raumpegel ist -60 dBFS, passend zum Standardprofil.

## Annahmen und offene Punkte
- Frame 1024 Samples (bei 48 kHz ~21 ms), Verarbeitung im Hauptthread (AudioWorklet liefert nur Rohdaten). Kosten pro Frame gering.
- AGC und Rauschunterdrückung werden **ausgeschaltet** angefragt, die Echounterdrückung bleibt **an**, damit das Mikro nicht den Ton der Spiellautsprecher aufnimmt. Manche Browser/Geräte ignorieren das. Dann wirkt Stille weniger sauber, die Kalibrierung gleicht das teilweise aus.
- Wiedergabe der Spielsounds über Lautsprecher legt sich aufs Mikro. Seit dem 22.12.2026 abends blendet `SpeakerLeak` das aus, siehe unten.
- Noch offen: echte Hardware-Tests, Kalibrierungs-UI (Core/UI baut Anzeige aus `cal.prompt` und `cal.progress`), Anbindung an `HudState.sensors.mic` (`ok`/`lost`/`sim`: `sensor==='ok'` → ok, `simulated` → sim, sonst lost) und `micLevel = loudness`.

## Änderungen 21.12.2026 (Thread „Kamera und Mikro zuverlässig“, nach Tims Test)
- **Ruhepegel lernt sich selbst:** Ohne Kalibrierung (`confidence 0`) folgt der Raumpegel dem 15. Perzentil der letzten 6 s (max. +4 dB/s, −3 dB/s), `analyzer.floor`. Leise Laptop-Mikros und laute Räume funktionieren ohne Ruhe-Schritt. Sprechen zählt ab 15 dB über dem Raum (vorher 19 dB über festen −60 dBFS: Grund, warum die Aufnahme oft nicht beim ersten Mal erkannte). „Mikro abgedeckt“ misst gegen einen sehr langsamen Raumpegel.
- **Aufnahmen als Take:** `live.startTake(maxS).stop()` nimmt auf, bis die Story stoppt, und schneidet auf die gesprochene Stelle zu (`trimTake`, 0,2 s davor, 0,35 s danach). Story: `clips.take(name)`, `Script.takeVoice(...)`. Später Einsatz wird nicht mehr abgeschnitten.
- **Morgenlied neu:** drei Töne wie „Mor-gen-rot“, `MORGENLIED = [0, −3, −7]`, falsch `[0, −3, −9]` (fällt zu tief, klingt schief). `melody.progress(pattern, tol=1.5)` sagt, wie viele Töne gerade getroffen sind (für die Anzeige).
- **Sensor-Anzeige** `src/sensor/coach`: zeigt bei jedem Sensor-Ziel Pegel, Schwelle, „erkannt“ und Fortschritt (Bus `coach:progress`, `coach:melody`).

## Nachsicht beim Einstieg
- Nachsprechen (`Script.speech`): Nach 3 s zählt auch eine leise Stimme unter der Schwelle (`relDb > 5` und stimmhaft). Der Satz bleibt stehen („Du bist dran“, 1/7), in Akt 1 überspringt Enter die Aufgabe.
- Regler „Mikrofon-Empfindlichkeit“ wirkt jetzt wirklich: ±8 dB auf die Schwellen (`MicAnalyzer.setSensitivity`).
- Morgenlied lernen: `MelodyTracker.contour` prüft nur die Richtung (zweimal hörbar tiefer), `current` liefert den Punkt für die eigene Tonhöhe. R summt noch einmal vor.

## Änderungen 22.12.2026 (gemessen mit 20 Sprachaufnahmen und nachgebildetem Laien-Summen)
- **Schneller Pegel für die Einordnung** (`fastDb`, 25 ms rauf, 100 ms runter). `relDb` bleibt träge für Anzeigen. Zischlaute im Satz und das Springen zwischen Flüstern und Sprechen am Satzanfang unterbrechen die Stimme nicht mehr. Tastenklicks zählen nicht mehr als Flüstern.
- **`pauseFor`**: Sekunden seit dem letzten Laut, ungeglättet. `Script.speech` beendet damit die Aufnahme 0,55 s nach dem letzten Wort.
- **Raumpegel**: pegelt sich in den ersten 5 s schnell ein (leise Mikrofone verpassten den ersten Satz). Gehaltene Töne bis 12 s zählen nicht als Raum. Digitale Stille von Rauschsperren zählt als −68 dBFS, vorher wurde dort die Stimme selbst zum Raumpegel.
- **Schrei-Schwelle folgt der eigenen Stimme**: `analyzer.shoutRel`, 10 dB über `voiceLevel` (nach 1,5 s Stimme bekannt), höchstens −14 dBFS. Nicht mehr `th.shoutMinRel` benutzen.
- **Summen**: Tonhöhe 58 bis 620 Hz (tiefe Männerstimmen und hohe Töne fehlten), Wackeln bis 1,5 Halbtöne, Oktavsprünge der Messung werden ausgeglichen. `MelodyTracker.contour` findet die drei Töne auch mit Zwischentönen. Morgenlied mit Vibrato und Hineingleiten: 280 von 288 statt 65 von 288 erkannt, gleich hohe oder steigende Töne weiter nie.
- **Zeit nach Samples** (`MicSystem.audioTime`): Bildruckler verkürzen keine Töne mehr.
- Regressionstests: `tests/sensor.zuverlaessig.test.ts`.

## Änderungen 22.12.2026 abends: Geräusche sind keine Stimme
Tim wurde gehört, obwohl er schwieg. Ursache: Alles, was 0,12 s lang mehr als 9 dB über dem Raum lag, galt als Flüstern und damit als Stimme. Im Versuch zählten so 79 von 80 Alltagsgeräuschen (Atem, Kleidung, Tippen, Stuhl, Lüfter, Handy).
- **Beleg am Klang** (`evidence.ts`, `VoiceEvidence`): `whisper`, `speech` und `shout` gibt es nur, wenn die letzte Sekunde nach Stimme klang. Sprechen: Grundton über mehrere Tonstücke, der sich um mindestens einen halben Halbton bewegt. Flüstern: Rauschen, dessen Klangfarbe von Laut zu Laut wechselt. Alles andere heißt jetzt `noise`, egal wie laut.
- `noise` ist also **kein** Beleg für den Spieler. Wer „hat er gesprochen?“ fragt, nimmt `mic.speaking` oder die drei Stimmklassen, nie `voiceClass !== 'silent'` und nie einen Pegel.
- Der Beleg braucht 0,15 bis 0,3 s. `vocalFor` beginnt deshalb nicht bei 0, sondern mit der schon gesprochenen Zeit, `Script.speech` rechnet sie an, der Vorlauf der Stimmschnipsel ist 0,5 s.
- `voiceSeen`: Stimme sicher vorhanden, auch unter der Lautstärkeschwelle (für leise Sprecher nach 3 s).
- **Ton des Spiels** (`SpeakerLeak`): Der Ausgang des Spiels wird gemessen (`audio.outputDb()`). Das Modul lernt, wie laut er im Mikro ankommt, und behandelt alles darunter wie Stille, auch für `relDb`, Knalle und Summen. Mit Kopfhörern schaltet es sich ab. Nahe der gelernten Sprechlautstärke endet der Schutz, damit der Spieler immer durchkommt. Filme im Vollbild laufen nicht durch diesen Ausgang.
- Gemessen (Aufnahmen aus dem Spiel, künstlich geflüsterte Fassungen, nachgebildete Geräusche, 10 bis 26 dB über dem Raum): Sprechen 44 bis 45 von 46, Flüstern 43 bis 46 von 46, Geräusche 0 bis 5 von 80. Übrig bleiben leise anlaufende Lüfter und sehr lautes Tippen. Knarrende Türen, quietschende Stühle und fremde Stimmen im Raum können weiter als Stimme zählen.
- Regressionstests: `tests/mic.stimme.test.ts`. Mit echtem Mikrofon, echten Lautsprechern und der Echounterdrückung der Browser nicht geprüft.

## Einzelne kurze Wörter („Ein Wort“, Fassung 8)
Ein wiederholtes „ich“ belegt die Stimmerkennung nicht: Von 16 wurden je nach Stimme 0 bis 5 erkannt, meist als `breath` oder `noise`. `WordCounter` in `src/story/extras/wort.ts` zählt deshalb jeden kurzen Laut mit Grundton. Gemessen mit Ausschnitten aus zehn Aufnahmen des Spiels: bei sieben 15 oder 16 von 16, bei einer 9 bis 12, bei einer zu viele (22 bis 27, das Wort zerfällt in zwei Laute), bei einer gehauchten 0. Stille, Atem, Rauschen, Tippen: 0. Ein Handy, das auf dem Tisch brummt, zählt mit.

## Änderungen 23.12.2026: fremde Mikrofone und Räume
Prüfstand `node tools/sensortest/ton.mjs` (braucht ffmpeg; `--only`, `--teil sprechen,summen,geraeusche`, `--schnell`): 19 nachgebildete Mikrofone und Räume, 26 Sätze aus dem Spiel, Flüstern daraus nachgebildet.
- **Ergebnis**: Sprechen beim ersten Satz 96 bis 100 %, bei lautem Lüfter (6 dB Abstand) 77 % (vorher 27), bei Netzbrummen so laut wie die Stimme 81 %. Flüstern spätestens beim zweiten Satz 65 bis 100 %, aber fast nie bei Lüfterrauschen, starkem Eigenrauschen oder Rauschunterdrückung: Dort liegt es unter dem Rauschen.
- Ein **Hochpass** (110 Hz) nimmt Brummen und Trittschall weg, Maschinentöne wandern sofort in den Raumpegel.
- **Unruhe des Raums** (`overRoom` statt `relDb`): Wer an der Straße wohnt, zahlt fürs Stillsein nicht mehr als andere (43 % der Zeit zu laut, jetzt 0). Alles, was Lautstärke bestraft, nimmt `overRoom`.
- **Leise Stimmen weit unter der eigenen** (Fernseher nebenan) zählen höchstens als Flüstern oder Geräusch.
- **`SpeechMeter`** zählt Sprechzeit, solange das Spiel darum bittet, und wird nach 3 und 5 s nachsichtiger. `toneish` lässt einzelne kurze Wörter gelten („Ja“, ein Name): von 60 sehr kurzen Aufnahmen 51 statt 46 beim ersten Mal. Nur benutzen, wenn das Spiel gerade um die Stimme gebeten hat.
- **Schrei** erst, wenn die eigene Stimme bekannt ist. Rufen klappt mit Pegelautomatik und übersteuerten Mikrofonen nicht, Rufen und Summen brauchen deshalb immer Überspringen oder ein Zeitlimit.
- Das **Stimmschloss** nimmt nach 25 s jeden anhaltenden Laut und geht nach 75 s auch so auf.
- Gespeichert werden nur die eigene Sprechlautstärke und eine Prüfzahl des Geräts, nie sein Name.
- Ungeprüft: echte Mikrofone, echte Lautsprecher, echtes Flüstern.

## Spielton aus den Boxen (23.12.2026)
Prüfstand: `node tools/sound/mischung.mjs --wav /tmp/mischung`, dann `node tools/sensortest/spielton.mjs /tmp/mischung`. Er spielt 17 gerechnete Stellen (11 Minuten) 80 ms später und leiser ins nachgebildete Mikrofon. Niemand spricht, jede Sekunde Stimme ist ein Fehler. Nach Änderungen an Mischung oder Schwellen laufen lassen.

| eigene Stimme | Boxen am Mikro | alle Stellen | nur Junas Lied (act4.song, wer spricht, verliert) |
|---|---|---|---|
| unbekannt | -10 / -14 / -22 / -30 dB | 1,5 / 1,2 / 0,5 / 0 s | 7,3 / 0 / 0 / 0 s |
| -36 dB | -10 / -14 / -22 / -30 dB | 113 / 85 / 8,6 / 1,3 s | 37 / 31 / 3,5 / 0 s |

- `SpeakerLeak` vergisst den Weg nicht mehr, wenn das Mikrofon den Dauerton des Spiels für den Raum hält. Vorher zählten so 8 bis 9 s statt höchstens 1,5 s.
- Was das Spiel selbst sein kann (`reach`), ist keine Stimmprobe des Spielers.
- `AudioEngine.outputDb` misst ohne Rumpeln wie das Mikrofon.
- **Grenze**: Kommen die Boxen so laut an wie der Spieler selbst (weniger als 9 dB leiser), zählt das Spiel als Spieler, weil er sonst nicht mehr dazwischenreden könnte. Hier hilft nur die Echounterdrückung des Browsers, die der Prüfstand nicht nachbildet, oder ein Kopfhörer.
- Ungeprüft: echte Lautsprecher und echtes Mikro.

## Zweite Runde für fremde PCs (23.12.2026)
- **Stimme unter Raumlärm** (`clear.ts`, `ClearHearing`): lernt das Spektrum des Raums, zieht es ab und sucht im Rest nach Grundton und Stimmfarbe. Ergebnis sind `buried` (sicher) und `buriedHint` (möglich, zählt in `SpeechMeter` erst nach 5 s).
- **Eigene Tastatur und Maus** (`tap()`): 0,3 s nach jedem Tastendruck zählt kein Klick und kein Pegel. Klappert es dauernd (vier Klicks in 30 s), zählt nur noch, was 8 dB lauter ist.
- **Richtiges Gerät** (`finder.ts`): Kommt in der Tonprobe 1,5 s nichts oder 4 s keine Stimme an, hört das Spiel an allen anderen Mikrofonen gleichzeitig und nimmt das deutlichste. „Stereomix“ und Ähnliches ist ausgeschlossen. Nicht in Firefox und Safari.
- **Gerätewechsel im Spiel** (`devicesChanged`): Abgezogen heißt Ausweichgerät, wieder eingesteckt heißt zurück, ein neues Standardgerät wird übernommen.

| Fall (`ton.mjs`) | vorher | jetzt |
|---|---|---|
| Sprechen, lauter Lüfter (6 dB Abstand), erster Satz | 77 % | 96 % |
| Sprechen, Brummen so laut wie die Stimme | 81 % | 96 % |
| Flüstern Laptop, erster / zweiter Satz | 58 / 81 % | 88 / 96 % |
| Flüstern sehr leises Mikro | 65 / 92 % | 96 / 96 % |
| Flüstern Brummen 10 dB | 46 / 62 % | 96 / 96 % |
| Flüstern Brummen gleich laut | 0 / 0 % | 85 / 92 % |
| Flüstern Straße | 73 / 88 % | 92 / 96 % |
| Flüstern Lüfter 14 dB | 0 / 0 % | 27 / 58 % |
| Flüstern starkes Eigenrauschen | 0 / 0 % | 12 / 23 % |
| Flüstern Billig-Headset (neu) | | 62 / 85 % |
| Schüchterne Stimme aus 1 m (neu), Sprechen | | 100 % |

Geräusche allein bleiben bei 0 s Stimme. **Grenzen:** Flüstern neben einem Lüfter mit 9 dB Abstand oder weniger, mit Rauschunterdrückung und aus 1 m Abstand kommt weiter fast nie an (der Helfer rät dann, es leise zu sagen). Ein Mitbewohner, der nur 8 dB leiser ist, zählt noch als Stimme. Summen und Rufen gehen neben einem lauten Lüfter nicht, dort greifen Überspringen und Zeitlimit.

**Auswege in Szenen:** Kommen in der Stimmkabine zwei Sätze gar nicht an, gibt es je Satz nur noch einen kurzen Versuch. Bei „Ein Wort“ übernimmt das Haus spätestens 28 s nach dem ersten Wort.

## Hintergrund bei Aufnahmen (24.12.2026, nach Tims Test am echten Mikrofon)
Tim sah Geräusche im Hintergrund als Sprechen gewertet. Der Prüfstand kannte nur Rauschen, Tippen und Atmen. Mit klingenden Alltagsgeräuschen (Stühle, Geschirr, knarrende Türen, Musik, Kinder, Töne aus `public/sound`) löste vorher fast jedes 8-s-Fenster eine Sprech-Aufgabe aus.
- **Nähe zählt** (`SpeechMeter.near`): Die eigene Sprechlautstärke ist nach der Tonprobe bekannt. Bei Aufnahmen gilt nur, was höchstens 10 dB darunter liegt (Stimmloses 14, bei Flüster-Aufgaben 19). Nach 5 s wird es je Sekunde 1,5 dB lockerer, damit niemand hängen bleibt.
- **Hintergrund von vorher** (`murmur`): Spielte oder redete schon vor der Bitte etwas, muss der Spieler darüber liegen.
- Die gelernte Sprechlautstärke sinkt durch deutlich Leiseres nur noch sehr langsam, sonst lernt das Spiel den Fernseher als Spieler.
- `buried` hilft sofort nur in lauten Räumen, sonst erst nach 3 s.

| Abstand zur eigenen Stimme | Fenster mit Fehlauslösung, vorher | jetzt |
|---|---|---|
| 16 dB leiser | 109 von 170 | 18 |
| 8 dB leiser | 111 | 35 |
| gleich laut | 126 | 121 |

Sprechen bleibt bei 96 bis 100 % (`ton.mjs --bekannt`). Flüstern beim ersten Satz sinkt an sehr leisen Mikrofonen von 96 auf 65 bis 69 %, beim zweiten 88 bis 96 %. **Grenze:** Was so laut ankommt wie der Spieler selbst, zählt weiter.

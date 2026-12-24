# Sound und Musik (src/audio)

Stand 22.12.2026: Aufnahmen (ElevenLabs, `public/sound/`, 6 MB) über erzeugten Klängen (WebAudio). Jeder aufgenommene Klang hat einen erzeugten Ersatz, der spielt, solange die Datei nicht geladen ist oder fehlt. Mischung neu am 23.12.2026, siehe unten. **Nach Gehör hat das noch niemand geprüft**, nur Pegel und Spektren sind gemessen.

## Aufbau
| Datei | Inhalt |
|---|---|
| `rooms.ts` | Daten: je Raum Raumton, Hall, Eigenschaften (`traits`); klingende Requisiten; Bodenbeläge; schwere Türen; welche Situationen Hinhören (`LISTENING`) oder Antreiben (`DRIVING`) sind; Dämpfung durch Wände |
| `house.ts` | hört auf `world:*` und `horror:event` und setzt das um: Raum, Boden, Türen, Schalter, Taschenlampe, Dinge in der Hand |
| `samples.ts`, `loops.ts` | lädt Einzelklänge im Hintergrund, Schleifen erst bei Bedarf; gibt ungenutzte nach 25 s frei |
| `figuren.ts` | jede Figur klingt nach sich selbst (Abschnitt „Figuren“) |
| `ambience.ts` | Raumton, `houseEvents` (was das Haus gerade von sich gibt), Herzschlag, Atempausen |
| `score.ts` | **Musikregie**: Thema, Pegel, Dramaturgie und Pausen je Abschnitt (reine Daten) |
| `music.ts` | spielt Thema, Schichten und Spieluhr, Mischung in `musicMix` |
| `scorePlayer.ts` | einmalige Stücke mit Uhr (Einleitung, Enden, Abspann) |
| `radio.ts` | Hausfunk: Musik aus einem Lautsprecher im Nachbarraum |
| `sfx.ts` | alle Einzelklänge: `TAKES` (Aufnahme und Pegel) und die erzeugte Fassung |
| `shocks.ts` | Schocks: Aufnahme oben, erzeugter Bass darunter |
| `loudness.ts` | misst jede Sprachaufnahme beim Laden und bringt sie auf die Ziel-Lautheit ihrer Figur |

Neuer Raum: Eintrag in `ROOM_SOUNDS`, sonst schlägt `tests/audio.rooms.test.mjs` fehl.

## Was der Spieler hört
- **Räume:** eigener Raumton, Hall und Bodenbelag. Uhren ticken (stehengebliebene nicht), Kühlschrank, Ofen und Bandschleifen brummen am richtigen Ort. Stimmkabinen und Junas Zimmer sind schalltot, dort gibt es keine Zufallsgeräusche, nur ihren leisen eigenen Klang. Im Heizungskeller dämpfen die Cues `boiler:quiet`, `boiler:loud`, `boiler:off` Raumton, Ofen und Musik in den stillen Pausen auf ein Fünftel: Aufkochen gegen Stille gut 20 dB, vorher war beides etwa gleich laut (gemessen am Ausgang, nicht gehört).
- **Wände:** Geräusche aus anderen Räumen klingen dumpf, durch eine offene Tür weniger. Ausnahmen: Stimmen, alles unter 2,5 m, Augen zu, `LISTENING`.
- **Türen und Schalter** klingen an ihrer Stelle. Was das Spiel in den ersten 1,2 s eines Abschnitts umbaut, bleibt stumm. `world:door` trägt dafür `slam`.
- **Atempausen:** Ab Spannung 0,42 fallen Raumton und Musik alle ein bis zwei Minuten für 3 bis 6 s weg, danach kommt manchmal ein Geräusch.
- **Hinhören:** Bei `blind_phase`, `listen`, `voice_lock`, `inventory` geht die Musik auf ein Viertel und nichts Zufälliges kommt nah heran. Das ist auch nötig, weil Lautsprecher ins Mikro streuen.
- **Sprache:** Spricht jemand, gehen Musik (8 dB), Raumton (6 dB) und Geräusche (3 dB) zurück, dazu eine Kerbe im Sprachbereich. Zufallsgeräusche warten, bis der Satz zu Ende ist.
- **Summen:** Junas Morgenlied ist eine Spielregel und liegt deshalb auf dem Stimmen-Bus. Jeder Ton ist gleich laut (`humTone` in `sfx.ts`, rund -20 LUFS, wie die Sprechstimmen), Musik und Raumton treten so lange noch weiter zurück (`engine.attend`). Aus der Ferne trägt es weiter als Geräusche (8 m: rund 6 dB leiser). Das falsche Summen schwebt und fällt am Ende zu tief. Nur `src/story/hum.ts` spielt es, das Ereignis `story:hum` ist nur eine Meldung (Lautsprecher leuchtet).
- **Schrecken der Horror-Schicht:** `scare(intensity)` wechselt zwischen passenden Schlägen und lässt nur 0,09 s Stille davor, damit Ton und Bild zusammen treffen. „Sanftere Schrecken“ gilt für jeden Schock.

## Mischung (23.12.2026)
Vorher lagen Raumton und Musik so laut wie die Stimmen, weil der gemeinsame Kompressor alles Leise um 6 dB anhob. Gemessen in 16 Stellen: Sprache im Sprachbereich -8 bis +5 dB gegenüber dem Rest. Jetzt sind es +9 bis +20 dB, und ein ruhiger Raum ist 8 bis 15 dB leiser als vorher.

- **Wege im `engine.ts`:** Musik, Raumton, Geräusche und Hall laufen durch Dämpfung, Kerbe und Sammelbremse. **Stimmen**, **Herzschlag** (`pulse`) und **Schrecken** (`hard`) laufen daran vorbei. `unmakeup` nimmt den Kompressoren die eingebaute Anhebung.
- **Stimmen:** `PROFILES[…].loud` ist die Ziel-Lautheit in LUFS. Neue Aufnahmen brauchen nichts, sie werden beim Laden gemessen. Das gilt auch für die eigene Stimme des Spielers (`voice.ts`). Mit dem Abstand werden Stimmen nur wenig leiser (7 m: 4 dB).
- **Hall:** je Raum eigene erste Rückwürfe (`size`), Stimmen bekommen weniger Hall als Geräusche (`voice`). Beim Raumwechsel klingt der alte Raum aus.
- **Klingende Dinge:** `PROP_SOUNDS`, je umgebautem Raum das eine Ding, das man dort hört (gerechnet in `tools/sound/raeume.py`). `sag`: Der Klang sackt mit der Spannung ab. Die Story greift ein: Wacht der Schlafsaal auf, hören alle auf zu atmen; die Bandmaschine im Archiv folgt `lauf`.
- **Gesetzte Stille:** `STILL_AFTER` in `score.ts` (Zeile, Sekunden) und nach jedem starken Schreck, über `engine.still(sekunden)`. Raumton und Musik weg, Schritte und Stimmen bleiben. Sparsam einsetzen.
- **Junas Lied** (`mus_lied`, act4.song): spielte vorher nie, der Cue hatte keinen Empfänger. Ganze Strophe, bei 42 s hängt der Ton (`score.jam`), ab 54 s bringt sie Sol Mi Do leise zu Ende. Ändert sich die Szene, `stuecke.py` mitziehen.
- **Mikro:** Bei Zielen mit `sense` aus `MIC_SENSES` gilt dasselbe wie bei `LISTENING`. Messung mit nachgestellter Lautsprecher-Rückkopplung in `docs/mic.md`.

**Messen:** `node tools/sound/mischung.mjs` (rund 90 s, `--nur saal`, `--wav ordner` zum Anhören). Endet mit Fehler, wenn eine Stimme im Mittel unter 6 dB Abstand hat.

## Figuren (23.12.2026)
Bis dahin teilten sich alle Figuren `barefoot_step`, `breath` und `sub_boom`. Jetzt hat jede ihr Geräusch (`FIGUR_KLANG` in `figuren.ts`, gerechnet in `tools/sound/figuren.py`). **Szenen müssen nichts tun:** Spielen sie `barefoot_step` oder `breath` dort, wo eine Figur steht, kommt deren Klang. Bewegt sich eine Figur stumm, hört man ihre Schritte trotzdem. Steht sie nur da, meldet sie sich alle 5 bis 15 s (höchstens die zwei nächsten bis 8 m).

| Figur | Schritt | Steht da, atmet |
|---|---|---|
| **Kopie** | macht jeden Schritt des Spielers 0,6 s später nach, in seinen Schuhen | atmet nur ein, nie aus; starrt man sie 1,5 s an, knirschen beim Grinsen die Zähne |
| Pförtner | Schuhe und Schlüsselbund | im Türgesicht dreht sich ein Schlüssel |
| Kameramann | Stativspitze, Motor | der Film läuft, die Schärfe fährt nach |
| Mann aus der Tapete | Papier | eine Bahn reißt weiter |
| Blinde Kuh | Hände tasten | zählt summend hinter den Händen |
| Kauernde | nasses Haar | Schluchzen ohne Stimme, ein Tropfen |
| Lauscher | Messinggelenk | der Raum klingt wie in einer Muschel |
| Nachhall | loses Band | viele Münder fangen ein Wort an |
| Margit | Brillenkette | redet gegen die Haut (nur ohne Gesicht) |
| Morgenroth | Schuhe | pfeifender alter Atem |
| Gäste | heil: Schuhe, leer: barfuß, ein Bein schleift nach | nichts |

- **Um die Kopie verstummt der Raum:** Ab 6 m sackt der Raumton weg, auf Armlänge bleiben 15 % (`ambience.setNear`). Das merkt man ohne Kopfhörer und ohne Richtung.
- Beim Hinhören, während jemand spricht und in gesetzter Stille meldet sich niemand von selbst. Schritte der Szenen bleiben.
- Ein neuer Körper braucht einen Eintrag in `FIGUR_KLANG`, sonst klingt er wie ein Gast. `tests/audio.figuren.test.mjs` prüft alle wichtigen.
- Prüfen im laufenden Spiel: `node tools/playtest/klang.mjs kopie pfoertner` schreibt mit, was klingt.

## Eigener Klang je Raum
Jeder Raum hat mindestens eine Quelle, die es sonst nirgends gibt: entweder ein klingendes Ding (`PROP_SOUNDS`) oder `own` in `ROOM_SOUNDS` (`prop`: von welcher Requisite er kommt, sonst Raummitte). Gerechnet in `tools/sound/raeume.py`. Beim Hinhören geht `own` auf 30 % zurück. Neue Räume brauchen beides nicht doppelt, der Test meldet Räume ohne eigenen Klang.

## Stille vor dem Schlag
Vor den sieben großen Schlägen (`SCHLAEGE`) wird es ganz still: Musik, Raumton, Regen, Zufall und Herzschlag weg, gemessen kein Signal außer den Geräuschen der Szene. Ab welcher Zeile oder welchem Cue, steht in `VOR_DEM_SCHLAG` (`score.ts`). Nach dem Schlag kommt erst das Herz wieder, dann über 6 s der Raum. Andere Szenen nehmen den Cue `stille:<sekunden>` (`stille:0` bricht ab). Nur für wirklich große Momente, sonst nutzt es sich ab.

## Musikregie (22.12.)
`score.ts` legt je Abschnitt fest: `theme` (Schleife), `level`, `heat` (wo die Geschichte steht, mischt sich mit der Spannung der Horror-Schicht), `wait` (so lange ist nach dem Abschnittswechsel nur das Haus zu hören), `play` und `rest` (Musik und Pause im Wechsel). Fehlt ein Abschnitt, gilt der Eintrag seines Akts.

| Thema | Wo |
|---|---|
| `mus_morgen` | Akt 1 und der falsche Morgen: leichte Fernsehmusik von 1979, gepfiffenes Morgenlied. Beim Ausfall bleibt das Band hörbar stehen |
| `mus_gang` | Akt 2, allein im Haus: einzelne Klaviertöne, viel Leere. Das Morgenlied findet seinen letzten Ton nicht |
| `mus_sog` | Akt 3: ein Ton, der endlos fällt. Das Morgenlied landet jedes Mal zu tief |
| `mus_fremd` | nachgebautes Zuhause, Köder, der Platz: Die Kopie spielt die Musik vom Morgen nach, stur und mit falschem Schluss |
| `mus_keller` | Lager, Heizungskeller: Puls, Atem, Eisen, Chor hinter der Wand |
| `mus_show` | Sendesaal, von fern auch Maske und Lichtbildvortrag: Kinoorgel |
| `mus_erinnerung` | Archiv, Junas Zimmer: Klavier und Cello |
| `mus_finale` | Rückweg, Flucht, Tür |

Abschnitte mit `theme: null` leben von Stille. In treibenden Situationen (`DRIVING`) ist die Musik sofort da, beim Hinhören auf einem Viertel. Lässt die Story auf ein Zeichen warten, sendet sie `story:cue` `listen.on` und `listen.off`.

**Hausfunk:** Schweigt die Musik in Akt 2 und 3, läuft alle paar Minuten in einem Nachbarraum für 20 bis 40 s `mus_hausfunk` aus dem Deckenlautsprecher: das Morgenthema, zu langsam, mit fehlenden Tönen. Betritt man den Raum, bleibt das Band stehen.

**Neon** brummt nur, solange im Raum Licht brennt.

**Einmalige Stücke** (`tools/sound/stuecke.py`, auf den Bildschnitt komponiert, Zeiten stehen dort): `mus_einleitung`, `mus_ende_a`, `mus_ende_a_hell`, `mus_ende_b`, `mus_ende_c`, `mus_ende_d`, `mus_abspann`, `mus_abspann_hell`. Die beiden letzten (Abspann, Schluss der Demo) stehen in `tools/sound/nachsprechen.py`: Eine tiefe Stimme sagt drei Töne vor, eine verstimmte Kopie spricht sie nach, die Bausteine nutzt auch der Trailer. **Keine Glöckchen und kein Sol Mi Do als Hymne:** Tim hörte darin am 24.12.2026 ein Weihnachtslied. Junas Lied selbst (Sol Mi Do) bleibt gesummt oder auf dem gedämpften Klavier (`lied_ton`). `prepareScore(name)` lädt vor, `playScore(name, { fade, volume, room })` löst auf, sobald es läuft (`false`: nicht abspielbar), `scoreTime` ist die laufende Sekunde und steht in der Pause, `stopScore(fade)`. Solange schweigt die übrige Musik, der Raumton liegt auf `room` (Standard 0.25).

## Aufnahmen
Rohmaterial: `/mnt/project-files/sound-roh/` (Projektordner, nicht im Repo), Dateien `<klang>-<nummer>.mp3`. `python3 tools/sound/build.py <ordner>` schneidet, gleicht an und schreibt `public/sound/` samt `manifest.json` neu. Aussortiert (fast stumm oder nur ein Pfeifton): `flicker`, `switch-2`, `sobbing`. **Musik:** `mus_*` ist selbst gerechnet (`tools/sound/musik.py`). ElevenLabs-Musik ist hier absichtlich nicht drin: Laut [Musikbedingungen](https://elevenlabs.io/eleven-music-v1-terms) (Stand 25.11.2025, gelesen 22.12.2026) erlaubt der Tarif Creator keine Nutzung in Spielen, Pro nennt „indie games“. Die gekauften Stücke liegen im Rohmaterial, `build.py` übergeht sie.

Kosten: Geräusche rund 1,7 Credits je Sekunde, Musik 7,5.

## Regen und Donner (22.12.)

`weather:state` und `weather:thunder` kommen aus der Welt (`docs/world.md`, Wetter). `rainIn` und `thunderIn` in `rooms.ts` bestimmen, wie viel davon im Raum ankommt: draußen `bed_rain`, drinnen `bed_rain_in` (an Räumen mit `window: true` lauter), im Keller kaum, in schalltoten Räumen nichts. Beim Hinhören tritt der Regen auf ein Viertel zurück und der Donner schweigt. Im Regen singen keine Vögel. Einzelne Aufnahmen baut `python3 tools/sound/build.py --dazu bed_rain,thunder_far` neu, ohne den Rest anzufassen.

## Pausenmenü
`game:pause` mit Grund `menu`, `mic`, `graphics` oder `crash` friert den ganzen AudioContext des Spiels ein (`engine.hold`), Musik, Stimmen und Geräusche laufen danach genau dort weiter. Wartezeiten im Audio-Modul deshalb über `engine.clock.after(ms, fn)` statt `setTimeout`. Im Menü läuft `mus_pause` (`pauseMusic.ts`, eigener AudioContext, folgt Gesamt- und Musikregler). Mappe, Album und Minispiele halten den Ton nicht an, dort hört man Bänder ab.

Eigene Musik einzeln neu rechnen: `python3 tools/sound/build.py --nur mus_pause,mus_gang` (braucht numpy, scipy, ffmpeg).

## Einbindung
`src/audio/index.ts` hat den `GameModule`-Default-Export (id `audio`, Priorität 30) und stellt `AudioService` (implementiert `AudioApi`) bereit. Holen: `ctx.services.get('audio') as AudioService`.
- `resume()` nach dem Opt-in-Klick erzeugt die Engine und startet Musik und Raumklang. Davor sind alle Aufrufe stumm und harmlos (`play` gibt `null`).
- Lautstärken kommen aus `ctx.save.settings` und `settings:change`.
- Der Hörer folgt jedes Frame `ctx.player.camera`. Spielerschritte kommen aus `player.stepDistance`, das Material setzt `house.ts` aus dem Raum.
- Reagiert selbst auf `act:change` (Spannung: Akt 1 = 0, Akt 2 = 0.45, Akt 3 = 0.7, Akt 4 = 0.88), `sensor:lost` (Alarm und Lockdown-Sirene) und `sensor:restored`.

## Die Spannungsstufe (Hauptschalter)
`audio.setTension(0..1, rampSekunden)` oder `setStage('happy'|'off'|'uneasy'|'dread'|'terror'|'climax')`.

| Wert | Wirkung |
|---|---|
| 0 | Spieluhr-Melodie (das Morgenlied), warmer Dur-Pad, Bass, Shaker, Vogelgezwitscher, Uhrtick |
| 0.1 bis 0.3 | Töne leicht verstimmt, Terz sinkt Richtung Moll, Tempo wird langsamer, **Vögel verstummen**, der Schlusston des Morgenlieds ist manchmal einen Halbton zu tief (die „falsche“ Fassung aus der Story) |
| 0.4 bis 0.6 | Falsche Töne, Bandwackeln (Tape), Musik dumpf, Herzschlag setzt ein, Sub-Drone, Knarren, Klopfen, Tropfen, Flüstern in der Ferne |
| 0.7 bis 0.9 | Cluster-Drone, Töne fallen aus, Timing stolpert, Kratzen, Atem hinter dir, Kinderlachen, Flackern |
| 1 | Musik fast zerfallen, Tinnitus-Schimmer, schneller Herzschlag |

## Wichtige Aufrufe
- `shock(kind, {intensity, at, gap, aftermath})`: `hit | scream | screech | slam | static | reverse | drop | close_whisper`. `shock` schneidet erst 0,35 s Totenstille davor, dann Schlag, danach Ohrenklingeln, Dämpfung und Herzschlag-Aussetzer (die „Quittung“). `close_whisper` ist der leise Schock: 2,5 s Stille, dann Atem und Flüstern am Ohr.
- `silence(sekunden)`: lange unangenehme Stille, löst danach auf.
- `setEyesClosed(true)`: Blind-Phase. Höhen gedämpft, Räumliches 1,6x lauter, mehr Detailgeräusche, Herzschlag lauter.
- `play(id, {position, volume})` für Effekte. IDs siehe `SfxName` in `sfx.ts` (rund 70, u. a. `ui_*`, `task_ok`, `door_*`, `footstep`, `breath`, `whisper`, `child_laugh`, `lullaby`, `cam_*`, `scan`, `sensor_fail`, `lockdown`, `gesture_ok/fail`, `flicker`, `power_down`, `glitch`, `static_burst`).
- **`play('hum.full'|'hum.two'|'hum.wrong'|'hum.broken')`**: Junas Summen (Sol Mi Do) bzw. die Fälschung des Nachhalls (letzter Ton zu tief, schwebend, hauchiger). Story: Juna summt immer zuerst.
- `setAmbience('outdoor'|'interior'|'corridor'|'basement'|'void')` setzt Raumton, Hall und Zufallsgeräusche. `setMusic(null)` = Musik aus. `duck(amount, s)`.
- `engine.music.tapeStop(s)`, `engine.stalker.start({distance, approach})` (Schritte folgen im Takt, brechen bei `freeze(true)` sofort ab, ein bis zwei Nachschritte nach dem Stehenbleiben), `engine.behind(m)` / `engine.around(grad, m)` liefern Positionen für Stimmen hinter dem Spieler, `engine.createEmitter(pos)` für eigene räumliche Quellen (HRTF).

## Spielerstimme
`audio.playBuffer(buffer, {effect})` nimmt Clips aus `MicSource.recordClip` bzw. `VoiceRecorder.pick`: Effekte `whisper, reverse, demon, stutter, child, ring, echo, crush, mimic, choir`. Standardposition: 0,5 bis 1,4 m hinter dem Spieler. Alternativ `engine.voice.feed(samples)` für fortlaufende Aufnahme mit eigener Sprach-Erkennung (`playBack()` spielt den letzten Satz), `engine.voice.isPlaying` sagt dem Mic-Modul, wann es Eigenwiedergabe ignorieren soll (Rückkopplung, Kopfhörer empfehlen). Mit `position` trägt die eigene Stimme so weit wie eine Figur (`OWN_SPACE` in `voice.ts`), und Musik, Raumton und Geräusche treten für sie zurück (`yieldToEcho`).

`fear(x, sr, menge)` in `src/sensor/mic/effects.ts` macht eine Aufnahme ängstlicher: etwas höher, zitternd, mit angehobenen Einsätzen und Luft in der Stimme. `clips.play` kennt dafür `fear` (0 bis 1), dazu `position` (Ort im Raum) und den Effekt `plain` (unbearbeitet).

## Prüfen
- `npx vitest run tests/audio`
- `node tools/sound/pegel.mjs klaenge`: jeder Klang einzeln, erzeugt gegen Aufnahme.
- `node tools/sound/pegel.mjs szenen [abschnitt…]`: Pegel im laufenden Spiel. Richtwert: Mittel um -20 dBFS, Spitze unter -1.

## Annahmen und offene Punkte
- Akt-Spannung ist ein Vorschlag. Story/Horror dürfen `setTension` jederzeit überschreiben, am besten per Phase.
- Kein Mikro-Stream-Zugriff nötig; `attach(stream)` existiert nur als Option.
- Schritte des Spielers kommen vom Kern: `player.steps` zählt jedes Aufsetzen, im selben Takt wie das Wippen des Kopfes (`STRIDE` in `src/core/player.ts`: 1,25 m gehen, 1,75 m rennen, 0,95 m ducken).

## Story-Anbindung (Ergänzung)
- Das Modul hört auf `story:cue` (Ids wie `sfx:gong`, `phone.ring`, `radio.on:waiting`, `headphones.on/off`, `safe.enter/leave` = toter Raumklang, Herzschlag aus). `play('hum.full')` usw. liefert ein Handle, die Story nutzt dann dieses Summen.
- Neue Effekte: gong, kettle, camera_flash, printer, breath_headphones, barefoot_circle, glass_crack, dial_tone, tape_play, phone_ring, doorbell (Haustür in den Enden, aus dem früheren Film `klingel`). `playBuffer` kennt zusätzlich `tape` und `whisper-left`.
- Gesprochene Zeilen (`story:line`) vertont Audio nicht; dafür fehlt noch eine Platzhalterstimme.

## Stationen und Dinge zum Anfassen (24.12.2026)
Kessel, Gießkanne, Pegelregler und Sicherungen klingen über `world:station` (`house.ts`), in kurzen Körnchen, damit es mit dem Loslassen aufhört. Die neuen Klänge (`tischklingel`, `glas_klopfen`, `automat`, `hoerer` …) sind im Code gerechnet (`sfx.ts`), nicht nach Gehör geprüft.

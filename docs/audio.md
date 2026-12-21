# Sound und Musik (src/audio)

Stand: Version 1. Alles wird per WebAudio im Code erzeugt, keine Audiodateien, daher komplett lizenzfrei (passt zu `dmcaSafeAudio`/Stream-Modus). Im Browser (Chrome) ohne Fehler und ohne NaN durchgelaufen, Pegel gemessen. **Klangqualität nach Gehör noch nicht beurteilt**: bitte mit Kopfhörern anspielen und Werte nachziehen.

## Einbindung
`src/audio/index.ts` hat den `GameModule`-Default-Export (id `audio`, Priorität 30) und stellt `AudioService` (implementiert `AudioApi`) bereit. Holen: `ctx.services.get('audio') as AudioService`.
- `resume()` nach dem Opt-in-Klick erzeugt die Engine und startet Musik und Raumklang. Davor sind alle Aufrufe stumm und harmlos (`play` gibt `null`).
- Lautstärken kommen aus `ctx.save.settings` und `settings:change`.
- Der Hörer folgt jedes Frame `ctx.player.camera`. Spielerschritte kommen aus `player.stepDistance`, Material über `audio.setSurface('tile'|'wood'|'carpet'|'concrete'|'metal'|'grass')` (Welt).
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
- `shock(kind, {intensity, at, gap, aftermath})`: `hit | scream | screech | slam | static | reverse | drop | close_whisper`. Jeder Schock schneidet erst 0,35 s Totenstille davor, dann Schlag, danach Ohrenklingeln, Dämpfung und Herzschlag-Aussetzer (die „Quittung“). `close_whisper` ist der leise Schock: 2,5 s Stille, dann Atem und Flüstern am Ohr.
- `silence(sekunden)`: lange unangenehme Stille, löst danach auf.
- `setEyesClosed(true)`: Blind-Phase. Höhen gedämpft, Räumliches 1,6x lauter, mehr Detailgeräusche, Herzschlag lauter.
- `play(id, {position, volume})` für Effekte. IDs siehe `SfxName` in `sfx.ts` (rund 70, u. a. `ui_*`, `task_ok`, `door_*`, `footstep`, `breath`, `whisper`, `child_laugh`, `lullaby`, `cam_*`, `scan`, `sensor_fail`, `lockdown`, `gesture_ok/fail`, `flicker`, `power_down`, `glitch`, `static_burst`).
- **`play('morgenlied', {variant: 'real'|'fake'})`**: Junas Summen (Sol Mi Sol La Sol) bzw. die Fälschung des Nachhalls (letzter Ton einen Halbton zu tief, kühler, hauchiger). Story: Juna summt immer zuerst.
- `setAmbience('outdoor'|'interior'|'corridor'|'basement'|'void')` setzt Raumton, Hall und Zufallsgeräusche. `setMusic(null)` = Musik aus. `duck(amount, s)`.
- `engine.music.tapeStop(s)`, `engine.stalker.start({distance, approach})` (Schritte folgen im Takt, brechen bei `freeze(true)` sofort ab, ein bis zwei Nachschritte nach dem Stehenbleiben), `engine.behind(m)` / `engine.around(grad, m)` liefern Positionen für Stimmen hinter dem Spieler, `engine.createEmitter(pos)` für eigene räumliche Quellen (HRTF).

## Spielerstimme
`audio.playBuffer(buffer, {effect})` nimmt Clips aus `MicSource.recordClip` bzw. `VoiceRecorder.pick`: Effekte `whisper, reverse, demon, stutter, child, ring, echo, crush, mimic, choir`. Standardposition: 0,5 bis 1,4 m hinter dem Spieler. Alternativ `engine.voice.feed(samples)` für fortlaufende Aufnahme mit eigener Sprach-Erkennung (`playBack()` spielt den letzten Satz), `engine.voice.isPlaying` sagt dem Mic-Modul, wann es Eigenwiedergabe ignorieren soll (Rückkopplung, Kopfhörer empfehlen).

## Prüfen
`tests/audio.test.ts` (reine Hilfsfunktionen). Browser-Durchlauf mit allen Bereichen und Pegelmessung: `tests/audio-browser/` (Vite-Seite plus `run.mjs` mit puppeteer-core und Chrome).

## Annahmen und offene Punkte
- Akt-Spannung ist ein Vorschlag. Story/Horror dürfen `setTension` jederzeit überschreiben, am besten per Phase.
- Kein Mikro-Stream-Zugriff nötig; `attach(stream)` existiert nur als Option.
- Schritte des Spielers nutzen den Stride 1,7 m (gehen), 2,3 m (rennen), 1,2 m (ducken).

## Story-Anbindung (Ergänzung)
- Das Modul hört auf `story:cue` (Ids wie `sfx:gong`, `phone.ring`, `radio.on:waiting`, `headphones.on/off`, `safe.enter/leave` = toter Raumklang, Herzschlag aus) und `story:hum` (`full|two|wrong|broken`, `fake` bei `full` = falsches Ende). `play('hum.full')` usw. liefert ein Handle, die Story nutzt dann dieses Summen.
- Neue Effekte: gong, kettle, camera_flash, printer, breath_headphones, barefoot_circle, glass_crack, dial_tone, tape_play, phone_ring. `playBuffer` kennt zusätzlich `tape` und `whisper-left`.
- Gesprochene Zeilen (`story:line`) vertont Audio nicht; dafür fehlt noch eine Platzhalterstimme.

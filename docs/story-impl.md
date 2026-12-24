# Story-Umsetzung (src/story, Kern-Thread)

Stand: alle 34 Phasen aus `story.md` §18 sind gebaut (Akt 1–4, Lied, vier Enden) und starten fehlerfrei; Akt 1 läuft im Trockenlauf bis in die Stimmkabine durch. Texte kommen ausschließlich aus `docs/story-lines.json`.

## Wie es läuft
- Jede Phase ist ein Skript (`src/story/phases/act*.ts`). Verlässt man die Phase (Tod, Respawn, Debug-Sprung), bricht das Skript ab und `horror.abortAll()` beendet laufende Situationen.
- Juna summt vor einer `hum`-Zeile (zwei Töne, „ganze Lied" laut Regieanweisung voll), sobald sie anfängt zu reden: im neuen Abschnitt, nach 14 s Schweigen, oder wenn dazwischen jemand anderes gesprochen hat. Redet sie weiter, summt sie nicht noch einmal. In den Abschnitten aus `SUMMT_IMMER` (`src/story/hum.ts`), in denen man sie von einer falschen Stimme unterscheiden muss, summt sie vor jedem Satz und mit Untertitel. „Ganze Lied“ und ein ausdrückliches `hum` in der Szene gelten immer. Ohne Ton-Modul synthetisiert `src/story/hum.ts` das Morgenlied. Ton-Modul kann es ersetzen mit Sounds `hum.full`, `hum.two`, `hum.wrong`, `hum.broken`.
- Jede gesprochene Zeile: Bus-Ereignis `story:line {id, speaker, text, seconds}` + Untertitel. Ton-Modul spielt `voice.<id>`, falls vorhanden.
- Schild-Zeilen (`SCHILD`): `story:sign {id, text}`. Die Welt zeigt sie am passenden Objekt.
- Spieler-Aufnahmen: Service `clips` (`record`, `play`, `snap`, `getAudio`, `getImage`), wird an `horror.registerClip` weitergereicht. Bilder liegen nur im Arbeitsspeicher.
- Die Stimme liegt zusätzlich beim Spielstand auf dem Gerät (`src/story/clipDisk.ts`, IndexedDB `horrorgame.stimme`, je Kassette, 16 Bit), damit sie beim Weiterspielen noch da ist. Geladen wird beim Titel, vor dem Mikrofontest und bei `game:start`. Gelöscht wird bei neuem Spiel, gelöschter Kassette, `forget` (verbrannt), widerrufener Einwilligung und über den Knopf unter „Kamera & Mikro“. Zwischenstände einer Szene (`PASSING` in `clips.ts`) kommen nicht auf die Platte. Wer den Umfang der Aufnahmen ändert, passt `consent.rec` an und erhöht `CONSENT_TEXT` (`src/core/boot.ts`), dann wird neu gefragt.
- `Script.clip` zeigt „[deine Stimme]“ nur, wenn auch etwas zu hören ist. Fehlt ein Clip, springt ein anderer Satz ein (`clips.spare()`).
- Fehlt der Horror-Service, nutzt die Story einfache Ersatz-Situationen (`fallback-horror.ts`). Mit `src/horror` übernimmt der Horror-Thread auch Sensorausfall, Schreie und zwei Gesichter; die Story spielt dann die Zeilen, die Horror per `horror:event` `line` mit leerem Text anfragt, und reicht `horror:event` `decay` als `decay:set` weiter.
- Story selbst führt: Akt-Startwerte (`completeness_at_act2..4`), Ende B bei 100 % mit Neustart am Akt-Anfang, Schwellen-Zeilen `SYS_PROZ_*`, Erfolge (`story:achievement {id: 'ERF_xx'}`), Enden (`story:ending`).

## Vertrag mit der Welt (`src/world`)
`world.getObject(name)` muss diese Namen liefern. Fehlt ein Name, wartet die Story kurz und macht weiter (spielbar ohne Welt, aber ohne Laufen).

**Interaktiv (Story legt die Interaktion selbst an):** `reception.badge`, `reception.phone`, `waiting.aquarium`, `booth1.headphones`, `booth1.tape2`, `booth.tape` (Band löschen, in beiden Kabinen), `light.stool`, `light.stool2`, `kitchen.cup`, `kitchen.cup0416`, `kitchen.calendar`, `kitchen.window`, `kitchen.tape1`, `mirror.chair`, `mirror.glass`, `backhouse.shoes`, `control.reel`, `cutting.chair`, `cutting.tape3`, `fakejuna.lock`, `lure.door1`, `lure.door2`, `archive.chair` (Morgenroth), `archive.seat` (zweiter Sessel, Ende D), `archive.card`, `archive.tape4`, `juna.record`.

**Zonen (Box-Volumen, Name beginnt mit `zone.`; Spieler „betritt" sie):** `zone.forecourt.door`, `zone.reception`, `zone.reception.door`, `zone.waiting`, `zone.booth1`, `zone.booth2`, `zone.light`, `zone.kitchen`, `zone.mirror`, `zone.backhouse`, `zone.blanks`, `zone.blanks.middle`, `zone.blanks.exit`, `zone.hall`, `zone.hall.tiles`, `zone.hall.end`, `zone.control`, `zone.cutting`, `zone.gate`, `zone.gate_out`, `zone.archive`, `zone.juna`.

**Spawns** (`getSpawn(id)`): `forecourt`, `reception`, `waiting`, `booth1`, `booth2`, `light`, `kitchen`, `mirror`, `backhouse`, `blanks`, `hall`, `control`, `cutting`, `gate`, `gate_out`, `stairs`, `archive`, `juna`.

**Cues** (`story:cue {id, data}`), Welt/Ton setzen um, was zu ihnen passt:
`door.open:<forecourt|staff|hall|gate|exit|fakejuna.lock>`, `hatch.open:fakejuna`, `lamp.on|off:<booth1|reception|all>`, `lamp.click:hall`, `lights.out:all`, `light.off`, `light.on`, `radio.on:waiting`, `headphones.on|off`, `stool.moved:light`, `mirror.copy:on|keepSmiling|delay|tiltAlone|turnRound|fadeOut`, `mirror.broken[:verlassen]`, `monitor.completeness:on`, `monitors.face:parts`, `monitor.blankOnYourSeat`, `frame0417:sleepPhoto`, `phone.ring {volume}`, `phone.pickup`, `lure:wrong1|wrong2|behind|right`, `blank.behindDoor`, `blank.lens`, `eye.open|close`, `memento.appear:stairs|walkBackDown|standBeside`, `morgenroth.eyesOpen`, `juna.mic:on|off`, `juna.song:start`, `fake.crash`, `dawn.outside`, `ending.b:outside`, `player.sitDown:archive.seat`, `safe.enter|leave`, `ambience:forecourt`, `completeness:50|75|90`, `sfx:<gong|kettle|camera_flash|printer|breath_headphones|barefoot_circle|glass_crack|dial_tone|tape_play>`.

## Menüs, die die Story öffnet (UI)
`consentForm` (data `{lines: A0_FORM_*}`, Ergebnis egal), `nameEntry` (data `{line}`, Ergebnis = eingegebener Name oder ''), `credits` (data `{ending, lines: ABS_*, completeness, protocol}`).

## Fassung 2 (Erweiterung, `src/story/extras`)

Konzept in `story.md` Abschnitt 19. Der Code liegt in eigenen Dateien, die bestehenden Akte rufen ihn nur an wenigen Stellen auf.

| Datei | Inhalt |
|---|---|
| `extras/scenes.ts` | `welcomeFilm`, `interimCheck` und die Abschnitte `act2.kitchen`, `act3.tv`, `act3.blackout` |
| `extras/gaeste.ts` | Die anderen Gäste in Akt 1: fünf einmalige Stellen, an denen sich normale Leute falsch benehmen (`story.md` Abschnitt 31) |
| `extras/vertonung.ts` | `vertonung`: zweite Hälfte von `act2.foley`. Der Film auf der Rollleinwand ist das Livebild des Raums (`cctv`, Filmbild). `laufX` und `ziffer` sind reine Rechnung. Solange ein Schrei bestellt ist, steht das Flag `scream_free`: Er kostet nichts und wird nicht archiviert. Die Aufnahmen `FILM_1` bis `FILM_3` bleiben für die beiden anderen Momente |
| `extras/zahlen.ts` | `act3.blindwalk`: laut zählen, verstecken, gesucht werden. `zahlenAus` verteilt die Aufnahmen auf die Zahlen, wer in einem Stück zählt, wird trotzdem verstanden |
| `extras/laecheln.ts` | `eigenesBild` für `act3.smilegate`. `szene(t)` sagt, was nach t gelächelten Sekunden im Bild ist, `pendel` spielt die ernsten Bilder vor und zurück. Alles hängt am `meter smile`, deshalb stimmt es auch nach einem Rückfall |
| `extras/mappe.ts`, `buch.ts`, `buchStil.ts` | Mappe 0417 (Taste M) als Buch: Inhalt und Dienst `mappe`, Umbruch und Umblättern, Aussehen |
| `extras/clues.ts` | Tabelle der Fundstücke (`CLUES`) und welche Zeile welche Notiz auslöst (`NOTE_AFTER`) |
| `extras/order.ts` | Reihenfolge aller Abschnitte, für die Sichtbarkeit der Fundstücke |

Abbruch: Wird ein Abschnitt mitten in `s.wait` oder `s.until` verlassen (100 %, Scheitern, Sprung, Hauptmenü), wirft der Aufruf `Abort`, und jedes `finally` läuft. Der neue Abschnitt beginnt erst im nächsten Bild, damit der alte vorher aufgeräumt hat. Wer etwas Bleibendes ändert (Sperre, Licht, Blende, Knopf), nimmt es deshalb in einem `finally` zurück und wartet dort nicht. Als zweites Netz setzt `clearView` in `src/story/index.ts` Blende (`ui.fade`), Lid und `player.noclip` bei jedem Abschnittswechsel zurück. Tests: `tests/story.abbruch.test.ts`.

Nach 100 % (Ende B) zeigen `checkpoint` und `resume` im Spielstand beide auf den Abschnitt, an dem es weitergeht. Nur einen zu setzen, führt „Weiter“ in den verlorenen Abschnitt.

Welt: Fundstücke und der Fernseher stehen in `src/world/levels/storyClues.ts`, Namen in `names.ts`. Neue Story-Signale (`story:cue`), die `GameWorld.ts` versteht:

| Signal | Daten | Wirkung |
|---|---|---|
| `actor.place:<id>` | `{ room, x, z }` oder `{ wx, wz }`, `rot`, `face`, `params` | stellt eine Figur hin (legt sie beim ersten Mal an) |
| `actor.hide:<id>` | | nimmt sie weg |
| `actor.arms:<id>` | `{ l, r }` in Grad | hebt die Arme |
| `room.lights:<raum>` | `{ on }` | Raumlicht |
| `torch:on` / `torch:off` | | Taschenlicht |
| `ambient:<0 bis 1>` | | Grundhelligkeit ohne Lampen dämpfen, gilt bis zum nächsten Abschnitt |
| `prop.show:<id>`, `prop.on:<id>` | `{ on }` | Gegenstand zeigen, Gerät einschalten |
| `prop.text:<id>`, `prop.image:<id>` | `{ text }`, `{ canvas }` | Bildschirm oder Schild beschriften |
| `fuses.set` | `{ values: boolean[] }` | Sicherungskasten im Lager |

Speicherstand: Flags `mappe_notes`, `mappe_funde` (Listen), `mappe_folge` (beides in der Reihenfolge, in der es dazukam), `funde` (Anzahl), `kue_seen`.

Prüfen: `tests/story.v2.test.ts` (Skript und JSON gleich, alle IDs vorhanden, Kette der Abschnitte, Fundstücke vollständig).

## Fassung 3 (neun Abschnitte)

Konzept in `story.md` Abschnitt 20. Je Abschnitt eine Datei in `src/story/extras`: `foley`, `mask`, `show`, `boiler`, `dorm`, `morning`, `margit`, `calls`, `erase`; Helfer in `util.ts`, Nicken und Kopfschütteln in `gesture.ts`.

| Signal | Daten | Wirkung |
|---|---|---|
| `prop.change:<id>` | `{ x, z, rot, hidden, params }` | Gegenstand vorübergehend verändern (Suchspiel, Pose von Figuren) |
| `prop.reset:<id>` | | zurück in den Zustand aus dem Level |
| `door.lock:<tür>`, `door.unlock:<tür>` | | Tür schließen und verriegeln, entriegeln |
| `prop.call:<id>` | `{ fn, args }` | Bewegung einer Requisite auslösen (Name aus ihrer `api`) |
| `player.standUp` | | vom Stuhl aufstehen |
| `situation.on:<id>`, `situation.off:<id>` | | Regie zwischen den Situationen (`src/dread`) schweigt dazwischen |

Flag `camera_free` (`extras/blindcam.ts`): Solange es gesetzt ist, zählt eine verdeckte Kamera nicht als Schummeln (`horror/senses.ts`, `audio/module.ts`, `ui/index.ts`). Jeder Abschnittswechsel löscht es. Ziele mit `sense: 'cover'` zeigen „Hand vor die Kamera“; im Trockenlauf gilt Taste C.

`s.say(id, { label })` setzt einen anderen Namen in den Untertitel (Stimmen am Telefon).

`PHASES[].day: true` schaltet den hellen Morgen ein (`act4.morning`). Fehlt ein Raum in der Welt, überspringt der Abschnitt seine Aufgabe und erzählt weiter.

Prüfen: `tests/story.v3.test.ts`.

## Fassung 4

| Datei | Inhalt |
| --- | --- |
| `extras/vater.ts` | `act4.archive`: Kamerafahrt um Morgenroth, Kopfhörer, Junas Lied und die 99,9 % |
| `extras/forWhom.ts` | Clip `FUER` (Akt 1), Fernseher, Einladung 0418, Brief am Ausgang, Nachspiel der Enden |
| `extras/place.ts` | Abschnitt `act4.place` (Raum `kulisse_0417`, `src/world/levels/deinPlatz.ts`), läuft ohne Kamera mit der Maus |
| `extras/folder.ts` | falsche Notizen `F1` bis `F3`, Prüfblatt über `mappe.audit()`, Regel zum blassen Andenken |
| `extras/floor.ts` | Untergrenze der Vollständigkeit je Abschnitt (`completeness.setFloor`) |

- Flags: `fuer_named`, `mappe_geprueft`, `kopfhoerer`, `letter_taken`. Tests: `tests/story.v4.test.ts`.
- `scene()` erhöht beim Betreten die Generation: Wird derselbe Abschnitt neu gestartet, endet der alte Ablauf.

## Fassung 5

| Abschnitt | Datei | Regeln |
|---|---|---|
| `act3.slides` | `extras/slides.ts` | Liste `SLIDES`: Bild (`public/dia/<name>.webp`, 840 × 560), Beschriftung, Zeile, Gestalt mit Haltezeit. Die Gestalt wird erst im Spiel hineingemalt. Dia wechselt bei `camera.blinkCount`, spätestens nach 12 s. Blinzeln bei Gestalt: +3 %. Gar nicht geblinzelt: 4 % weniger |
| `act3.reverse` | `extras/reverse.ts` | `makePoses` mischt acht Haltungen, vorgemacht werden fünf (`SHOWN`), `PoseReader` erkennt Neigen, Nicken, Wegdrehen. Wer beim Stillhalten mitgeht: +3 % je Bewegung. Ohne Kamera: Komma, Punkt, H, K |
| `act4.echo` | `extras/echo.ts` | `EchoRoom` rechnet Licht und Abstand der Gestalt aus der Stimme, ohne Welt testbar. Vorhänge in freier Reihenfolge, das Licht geht erst mitten in der Kammer aus. Flag `echo_off` (true, false) für Ende A |

`saal.webp` ist eine Aufnahme aus dem Spiel. Ändert sich der Sendesaal sichtbar, muss sie neu gemacht werden. Tests: `tests/story.v5.test.ts`. Handgriffe des Testspielers: `tools/playtest/hands.js`.

`extras/darkroom.ts` (`act2.darkroom`) und `extras/shadows.ts`, Kamera in `docs/photo.md`. `foley.ts` endet jetzt in der Geräuschkammer, der Weg nach vorn liegt hinter der Dunkelkammer. Flags: `dark_code`, `dark_found`, `fixed`, `shadows`, `photo_camera`. Konzept: `docs/story.md` Abschnitt 23.

`extras/decoy.ts` (`act3.decoy`): `Listener` ist die Figur ohne Three.js (Hören über `REACH` und `BAND`, Wege über `WAYS`, abhängig von offenen Türen), die Szene stellt sie nur dar. Aufnahme im Clip `KOEDER`, Ablegen mit `drop` (Q). Beim Laden eines Spielstands startet ein Abschnitt zweimal kurz hintereinander: Der erste Lauf räumt erst auf, wenn der zweite schon steht. Wer Requisiten selbst stellt, darf sie nur im letzten Lauf entfernen (`runs`).

`extras/memory.ts` (`act4.memory`): `pick` mischt feste und eigene Sätze (`personal` aus den Flags `burned`, `fixed`, `dark_code`), `speaks` wertet nur das Mikro aus, während keine Stimme aus dem Spiel läuft. `wrap` bricht für den Bildschirm um. Ergebnis im Flag `witness` (0 bis 6 richtige).

## Fassung 6

- `extras/uhr.ts`: `installClock` hängt an `phase:change` und `completeness:change`. `uhr:start` (Bus, aus `act3.tv`) setzt das Flag `uhr`, erst danach erscheint die Zeit. `uhr_verloren` zählt die Minuten. **Neuer Abschnitt ab Akt 3:** Uhrzeit in `TIMES` eintragen, der Test prüft die Reihenfolge.
- `extras/flucht.ts`: `flee(s, …)` stellt die Verfolger als `flucht_<id>_<n>` auf und setzt sie neunmal je Sekunde neu. `Publikum` und `Aufnahme` sind reine Logik mit Test. `shut` und `jam` sind Türen, die zu sind oder klemmen. `doors` öffnet die Türen des Wegs; wer einen Abkürzungsweg hat, muss ihn vorher schließen (`door.lock`).
- `extras/versteck.ts`: `hide(s)` gibt `false` zurück, wenn der Spieler gefunden wurde. Dann ist der Abschnitt schon neu gestartet, der Aufrufer hört auf.
- `extras/anlauf.ts`: Wer gefangen wird, hört keine Erklärung noch einmal. `merke(s, stand)` hält fest, wie weit die Szene war, `erinnert(s)` gibt es nach dem Neustart desselben Abschnitts zurück (sonst `undefined`). Nur im Arbeitsspeicher: Laden und Hauptmenü zeigen den ganzen Abschnitt. **Neue Szene, in der man gefangen werden kann:** beides nutzen.
- `Script.clip`: Fehlt der siebte Satz (`no_seventh`), läuft überall `S3`.
- Testspieler: rennt auf der Flucht. `--mode slow`: geht. Absichtlich falsch oder klug spielt `node tools/playtest/gefahr.mjs` an jeder Verfolgung und prüft, was es kostet.

## Fassung 7

- `extras/plan.ts` (`act3.plan`): Das Schild `regie_plan` zeigt je Eintrag neuen Text über `prop.text`. Antwort im Flag `juna_glaube` (`nod`, `shake`, `none`), die Zeugenprobe fragt mit `A4_ZEU_P5` danach. Schweigen: 4 % weniger, sonst 2 % mehr.
- `extras/home.ts` (`act3.home`): `ROUNDS` sind die drei Runden, in jeder Pause (`GAP_S`) zählt Stimme ab `HEARD_S`. Während eine Stimme aus dem Spiel läuft, zählt nichts. Flag `zuhause_gewarnt` (ab `WARN_AT` Rufen) für Ende A und B. Das andere Ende der Leitung hat nur Untertitel, weil niemand weiß, wie dieser Mensch klingt.
- `telefon` kennt `layHandset(true)`: Der Hörer liegt neben dem Apparat.
- `Interaction.add` räumt nur den eigenen Eintrag auf. Vorher konnte ein Abschnitt, der zweimal kurz hintereinander startet, seine erste Aufgabe verlieren.
- Testspieler: `--mode silent` ruft beim Anruf nicht dazwischen und verweigert in `act3.cutting` das Wort. Tests: `tests/story.v7.test.ts`.

## Fassung 8

- `extras/angst.ts`: `fearFor(phase, own)` sagt, wie viel Angst auf Aufnahmen des Spielers liegt. `clips.play` holt sich den Wert selbst (`fearOn`) und schreibt ihn ins Flag `angst_log`. Szenen, die den echten Klang brauchen, geben `fear: 0` mit. Ausgenommen sind die Clips in `UNTOUCHED`.
- `extras/regler.ts` (`act3.regler`): Flag `angst_du` ist der selbst eingestellte Wert, er gilt danach überall. Fehlt `S1` (Spielstand geladen), wird der Satz dort neu aufgenommen. Ohne Protokoll gelten drei feste Räume (`readout`).
- `extras/wort.ts` (`act3.cutting`): `WordCounter` zählt je Mikro-Tonstück (`mic.live.sys.onSignals`), weil die normale Stimmerkennung ein einzelnes „ich“ nicht belegt. Nur für diese Szene. Der Mikro-Helfer (`sensor/coach`) bleibt dabei weg. Flag `wort` (`said`, `none`), Clip `ICH` bleibt für `act4.echo`.
- `extras/fokus.ts`: Kamera vor einen Gegenstand fahren und zurück. Requisite `stimmregler`: `setFader`, `setText`, `run`, `pulse`.
- Testspieler: `__bot.fader` sagt, wie lange er den Schieber zieht. Tests: `tests/story.v8.test.ts`.

## Fassung 8

Konzept in `docs/story.md` Abschnitt 27. Tests: `tests/story.v8.test.ts`.

- `extras/gruppenbild.ts` (`act3.light`): `Verwischt` zählt die Zeit, in der sich der Kopf bewegt (`OFFEN` Sekunden offen, ab `ANTEIL` davon ein Strich). Flag `gruppenbild`: `strich` oder `scharf`. Der Abzug kommt aus `photo.group()`.
- `extras/rollregale.ts` (in `act4.archive`): `breite` und `fahrzeit` sind reine Rechnung, `FRIST` je Gang. `regaleZu` am Anfang des Abschnitts, `regaleAuf` nach dem zweiten Gang und noch einmal im `finally`, sonst wäre der Rückweg versperrt oder der Weg zu Juna. Wer nach Gang 1 wieder im Süden steht (`zurueck`), beginnt von vorn. Nach dem zweiten Einklemmen blockiert das Rad, damit niemand hängen bleibt.
- `extras/marsch.ts` (in `act4.return`): `aufWeg` legt die Reihe unter die Schiene `bau_lager_bahn`. Wird die Schiene verlegt, muss `WEG` mit, der Test meldet es. Während des Marsches sind die Türen in `SEITEN` zu, damit niemand der Reihe davonläuft. Ereignisse: `marsch:geh`, `marsch:halt`, `marsch:warten`. `lager(s, voll)` zeigt oder versteckt alle Rohlinge im Lager; wer das Lager danach wieder voll braucht, ruft es am Anfang seines Abschnitts auf.
- Testspieler: `__bot.still` hält beim Gruppenbild still, `__bot.stur` läuft bei Halt weiter.

## Fassung 9

Konzept: `story.md`, Abschnitt 29. Keine neuen Abschnitte und keine neuen Flags.

- „M. S.“: `A0_FORM_08` (alles nach dem Doppelpunkt steht im Feld des Formulars), `FUND_01_*`, `A2_KUE_11`, `FUND_M1_N`, `WER_MARGIT`, `A4_ZEU_W9`.
- `Vater.zettel()` (`extras/vater.ts`) nach dem Lied: Morgenroth hebt die Hand, Requisite `morgenroth` zeigt mit `zettel(true)` das Papier, Fundstück 22. Entfällt, wenn der Spieler es schon hat.
- `invitation()` (`extras/forWhom.ts`) zeigt erst Karte 0417 (Fundstück 23), dann 0418.
- „Worum es geht“ oben im Überblick der Mappe: `ZWECK` in `extras/recap.ts`, gezeigt wird nur der letzte erreichte Eintrag.
- Tafel `EA_19` in Ende A nur, wenn Juna weder das Wort bekommen hat noch der Nachhall abgeschaltet ist.
- Sprechernamen: `SPEAKER_LABEL` (`lines.ts`) und `SPEAKERS` (`src/ui/ui.ts`) gehören zusammen, auch die englischen Namen. Zeilen des Sprechers ANDENKEN, die nicht die eigene Kopie sind, brauchen ein eigenes `label` (Schlafsaal, Anrufe).

## Fassung 10

Inhalt: `story.md`, Abschnitt 30. Keine neuen Abschnitte, Flags oder Aufnahmen. `dorm_q1` und `dorm_q3` werden nicht mehr gesetzt (niemand las sie).

- Zahlen stehen als Konstanten oben in den Dateien: `CALLS`, `MASKS`, `JOKES`, `BEFORE`/`AFTER` (Sendung), `QUESTIONS`, `SHOWN`/`LED`, `ROUNDS` (Zeugenprobe), `NEED`/`TOTAL`/`JOIN` (Ein Wort). Wer eine ändert, prüft die Regelkarte in `src/guide/rules.ts` und den Zieltext.
- `eraseTape()` gibt `{ started, done }` zurück. `act2.booth1` wartet darauf, `act3.booth2` nicht.
- `horror.listen` mit `until`: `act2.listen1` endet, wenn der Spieler in der Kabine ist, frühestens nach 22 s, spätestens nach 45 s.
- `act4.room`: `juna.poster`, `juna.mic`, `juna.record`. Die Platte ist danach noch einmal benutzbar und spielt dann Diktatband 5. `params.griff` an `st_platz` legt eine unsichtbare Fläche zum Anvisieren um ein dünnes Mikrofon.
- Weggelassene Zeilen bleiben im Skript und in `public/voice`: A2_ROH_04, A2_HIN_04, A2_KAB_R1, A2_KAB_05, A2_SON_05, A2_KUE_10, A2_TEL_05, HOR_KAM_03, HOR_INV_04, A3_ANR_05, A3_ANR_06, A3_MAS_M1, A3_MAS_M3, A3_MAS_W1, A3_MAS_11, A3_DIA_04, A3_DIA_11, A3_KEL_01, A3_SCL_Q1, A3_SCL_Q3, A3_UMK_03, A4_HAL_08, A4_RUE_04.

## Rückblick und Einstiegshilfen
- Mappe (M) ist ein Buch mit Registerblättern: Überblick, Was bisher geschah, Wer ist wer, Was ich weiß, Fundstücke, Zuletzt gesagt. Überall steht das Neueste oben, Neues ist mit Textmarker angestrichen. `extras/recap.ts` legt fest, ab welchem Abschnitt welcher Absatz erscheint. M öffnet immer den Überblick. Beim Fortsetzen eines Spielstands öffnet sich der Rückblick von selbst (nicht bei `?phase=`).
- Bedienung: Klick auf eine Seite, A / D oder Mausrad blättert, W / S oder ein Registerblatt springt zum Kapitel, Einträge im Überblick und im Verzeichnis führen auf ihre Seite. Gerollt wird nirgends: `umbrechen` verteilt die Blöcke auf Seiten, gemessen wird im unsichtbaren `.messe`. Neue Inhalte als weitere HTML-Blöcke in `kapitel()` (`mappe.ts`).
- Umblättern: Ein Blatt besteht aus neun ineinander gehängten Streifen (`blattWinkel`), Kapitelsprünge drehen bis zu drei Blätter. Eine neue Eingabe beendet die laufende Bewegung sofort. Kein `overflow`, `filter` oder `opacity` auf `.buch`, `.blatt-bewegt` und `.streif`, sonst wird das Blatt flach. Bei „weniger Bewegung“ im System liegt die neue Seite sofort da.
- Gefälschte Notizen landen zwischen echten (`unterschieben`) und stehen nicht im Überblick, sonst verriete sie die Reihenfolge.
- Ansehen: `node tools/playtest/buch.mjs` macht Bilder vom Aufschlagen, vom Umblättern und von jeder Doppelseite (`--lang en`, `--size 1280x720`, `--leer`).
- `s.smiles()` ist die nachsichtige Lächel-Prüfung für Akt 1 (nach 7 s reichen 70 % der Schwelle). Situationen mit Strafe nutzen weiter `cam.smiling`.
- Situationen mit eigenen Regeln: `s.brief(rule)` vor der Erklärung, `rule` am Ziel, `s.count(n, max)` bei mehreren Runden (`docs/guide.md`, „Wozu, Regel, Grund“).
- Ziele mit `skip: true` lassen sich mit Enter überspringen; `s.skipped()`, `hold` und `speech` beachten das. Die Sensor-Anzeige bietet es nach 6 s an.

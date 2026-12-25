# Horror-Mechaniken und Regie (src/horror)

Stand: Version 1, an den Kern angedockt. `npm run typecheck`, alle Tests (`npx vitest run tests/horror.*`, 54 Tests) und `vite build` grün. **Mit echter Kamera und echtem Mikro noch nicht angespielt**: Schwellen unten sind Startwerte.

Grundlage ist `docs/story.md` (Abschnitte 6, 9, 12). Die sechs Situationen der Story sind hier gebaut, dazu Band löschen, Ausgangstür, Spiegel, die dauernden "Sinne" des Hauses und eine Regie, die Spannung und Schocks dosiert.

## Einbindung

`src/horror/index.ts` exportiert als `default` das Modul (`id: 'horror'`, Priorität 50). Es stellt den Service `horror` bereit (Vertrag `HorrorApi` in `src/core/types.ts`):

```ts
const h = ctx.services.get('horror');
await h.blindPhase({ id: 'A2_1', duration: 20, fakes: ['nohum'], lines: ['A2_NACHHALL_03'] });
await h.listen({ id: 'A2_4', duration: 40, until: () => c.flags.get('flur_ende') === true, provocations: ['question', 'A2_NACHHALL_01'] });
await h.blinkRoom({ id: 'A2_3', blanks: ['blank_1', 'blank_2'], goal: () => atExit, humAllowed: true, listen: false });
await h.voiceLock({ id: 'A2_6', door: 'regie', seconds: 1.5, listen: true });
await h.dontLook({ id: 'A3_5', goal: () => atDoor });
await h.smileGate({ id: 'A3_6', duration: 30, eyesClosedLast: 5 });
await h.exitDoor({ id: 'A4_5', need: 2 });         // 'passed' | 'failed'
// Extras (optional im Vertrag, per Declaration Merging):
h.safeRoom?.(true); await h.eraseTape?.(); h.safeRoom?.(false);
await h.mirror?.({ figure: 'copy' });
h.calibrate?.('watch'); h.calibrate?.(null); h.finishCalibration?.();
h.registerClip?.('NAME', buffer); h.remember?.('expressionsGiven', 'smile');
h.scriptedShock?.('kipp_moment', 1);
```

Jede Situation löst mit `{ ok, gave }` auf (`gave` = Prozentpunkte, die währenddessen dazukamen). Die Vollständigkeit läuft über `ctx.completeness` (Kern). Tod gibt es nur, wenn ein Rohling erreicht (`ctx.killPlayer('cause.reached', …)`); bei 100 % meldet der Kern `completeness:full`, die Story macht Ende B, laufende Situationen enden mit `ok: false`.

**Alles andere geht als ein Bus-Ereignis raus: `horror:event`** (Typ `HorrorEvent` in `src/horror/types.ts`). Wer etwas darstellen muss, filtert nach `e.type`:

| `type` | Wer reagiert | Bedeutung |
|---|---|---|
| `entity` {id, action, progress} | Welt | Rohling `spawn/step/lunge/sleep/wake/despawn`. `progress` 0..1 = wie nah. `<id>_unseen` = **nur sichtbar, solange die Augen des Spielers zu sind** (siehe Blind-Phase). |
| `lamp` {id, on} | Welt | AUFNAHME-Lampe |
| `door` {id, open} | Welt | Stimmschloss, Klappe, Schleuse, Ausgang |
| `eye_sign` {open} | Welt | Auge über der Tür ("Sieh nicht hin") |
| `mirror` {action, figure, side} | Welt/Kamera | Live-Bild zeigen, Gestalt hinter den Spieler setzen (`side` = Seite, auf die er sonst wegsieht) |
| `copy_expression` {expression, delay} | Welt/Kamera | Andenken macht die Grimasse nach |
| `eyelid` {amount} | Welt (`style.fx.setEyelid`) | Lid. In Blind-Phasen höchstens 0,85, damit der Chat den Rohling sieht |
| `decay` {target} | Welt (`style.setDecay`) | Verfall, wandert im Akt-Rahmen der Story; UI bekommt ihn schon per `setHud` |
| `meter` {id, value, visible} | UI/Welt | `noise` (VU-Zeiger), `stare`, `smile`, `voice`, `erase` |
| `line` {id, text, speaker} | Story/UI | Zeile. IDs aus `story-lines.json` haben leeren `text` (Story spielt sie), eigene IDs `horror.*`, `blind.*`, `smile.*` usw. haben deutschen Platzhaltertext und werden direkt untertitelt |
| `sound`, `voice_echo`, `silence`, `shock`, `damage`, `tension` | (macht das Modul selbst) | Ton über `audio`, Schaden über `ui.applyDamage`, Schock auch als `horror:scare` |
| `lockdown`, `completeness`, `mechanic`, `death`, `full` | Info | |

## Die Situationen (was der Spieler erlebt, was es kostet)

Kosten aus story.md §12, Schwierigkeit skaliert der Kern.

1. **Blind-Phase** (`mechanics/blindPhase.ts`). "Augen zu. Jetzt. Bitte." Ende nur durch echtes Summen (`morgenlied` real) und "Jetzt." Täuschungen `nohum`, `playervoice` (Clip S4), `whisper` (FLUESTERN am Ohr), `wronghum` (Akt 4), `longsilence`. Öffnen (`openEyes.ts`, auch Inventur): Beim ersten Mal warnt Juna hörbar (`A2_BLI_01`), 2,5 s Zeit zum Schließen. Danach +5 (höchstens alle 5 s, damit flackernde Erkennung beim Blinzeln nicht jedes Mal zählt), dann +3/s, der Rohling steht eine Sekunde direkt vor dir. Nach einer Täuschung (4 s Fenster) zählt es als `give.fakeJuna`. Geräusch: +2, dann +4/s. Gnade: Öffnen während der letzten Töne des echten Summens ist erlaubt. **Clip-Moment:** Solange die Augen zu sind, zeigt die Welt den Rohling (`<id>_unseen`) direkt vor der Kamera. Der Spieler sieht ihn nie, der Stream schon. Kein Gesicht im Bild zählt nicht als "offen".
2. **Lauschen** (`listen.ts`). AUFNAHME an: unter der Schwelle bleiben (8 dB über Raumruhe, 0,3 s Toleranz, Knall zählt sofort). Lampen dauerhaft oder in Wellen. Provokationen ab 5 s, mindestens 8 s Abstand: Frage aus Schnipseln, Knall, eigener Schrei, eigenes Lachen, Junas Witz, eigener Name, oder beliebige Story-Zeilen-IDs.
3. **Blinzel-Raum** (`blinkRoom.ts`). Jeder Lidschlag: alle wachen Rohlinge einen Schritt. Augen länger zu oder Kopf real weggedreht: sie laufen frei. Summen: sie schlafen (0,4 s Atempause überbrückt). Schrittweite nach persönlicher Blinzelrate (Kalibrierung), so dass ein normaler Spieler ~60 % der Strecke braucht. Genau eine Provokation (Knall), nur ohne offenen Riss. Erreicht: +12 % (im selben Abschnitt beim zweiten Mal 6, dann 3), zurück direkt vor die Gefahr (`story/extras/anlauf.ts`), und 12 % mehr erlaubte Lidschläge je Fang, höchstens dreimal.
4. **Stimmschloss** (`voiceLock.ts`). 1,5 s Stimme öffnen. Mit `listen`: Lampe in Wellen, Sprechen bei Lampe an kostet, Flüstern unter der Schwelle geht. Variante `trap` (A3.3, falsche Juna): wer spricht, gibt +15 % und hört "Danke, [NAME]"; wer 20 s schweigt, hört echtes Summen und eine Klappe geht auf.
5. **Sieh nicht hin** (`dontLook.ts`). Auge öffnet sich mit 0,8 s Knarz-Vorwarnung. Offen: Kopf real wegdrehen (Kamera > 28°), sonst +4/s. Das Andenken redet währenddessen freundlich.
6. **Lächel-Schleuse** (`smileLock.ts`). 30 s lächeln, letzte 5 s mit Augen zu. In der Schleuse (`act3.smilegate`) lenkt das eigene Bild ab (`extras/laecheln.ts`), dort läuft die Situation mit `distractions: false`. Sonst: Ablenkungen: Licht aus, Rohling vor der Linse, eigener Schrei, "LÄCHELN NICHT ECHT" (gelogen; `meter smile` zeigt die Wahrheit). Abbruch: +5, Neustart.
7. **Band löschen** (`eraseTape.ts`). Sichere Kabine, 8 s Augen zu und Stille: −8 %. Einmal je Besuch, auf „Schwer“ nur halb so viel. Stille zählt nur mit funktionierendem Mikro. Der Fortschritt ist zu hören: Das Band läuft, jede Sekunde einen Ton höher (`tape_erasing_step`), bei Abbruch hält es an. Ein Flackern bis 0,35 s verliert nichts.
8. **Ausgangstür** (`exitDoor.ts`). Zwei Grimassen, die das Haus noch nie bekam, je 0,6 s halten. Ab 55 % kennt es die erste, ab 88 % auch die zweite: zählt nicht, +4 % (`give.copied`). Backen aufblasen erkennt MediaPipe schwach, deshalb reichen beliebige zwei aus vier. 45 s Zeitlimit (60 s bei „Besuch“, 40 s bei „Vollabgleich“).
9. **Spiegel** (`mirror.ts`, Zusatz). Live-Bild als Spiegel/Monitor. Wer 2,5 s hinsieht, hat jemanden hinter der Schulter, auf der Seite, auf die er sonst wegsieht. Kein Sting, nur der Raumton fällt weg. Dreht er sich real um: "Du hast nachgesehen."

Wie streng jede Situation ist, hängt von Akt und Schwierigkeit ab: `tuning.ts`. Alles andere zur Schwierigkeit steht in `src/core/difficulty.ts`.

## Die Sinne des Hauses (immer an, `senses.ts`)

Alle Sätze sind Skript-IDs aus `story-lines.json`, gesendet als `line` mit leerem Text; die Story spricht sie.

- **Kamera abgedeckt:** nach 3 s `SYS_CAM_01` (beim allerersten Mal auch `SYS_CAM_03`), nach 5 s `SYS_CAM_02` und +1/s. Laufende Situation wird härter (Rohlinge 1,5x, Blind-Phase 1,4x länger). Abgedeckt zählt als "weggesehen", also nie ein Vorteil.
- **Mikro stumm:** nach 5 s `SYS_MIC_01`, nach 8 s `SYS_MIC_02` und +1/s, dann `SYS_MIC_03` (Clip S5) und alle 6 s S1, S7, S5 in Schleife, bis das Mikro wieder da ist. Stille zählt bei Ausfall nie als Erfolg.
- **Aufgestanden:** nach 5 s `SYS_WEG_01` und +1/s (`give.left`), nach 10 s `SYS_WEG_02`; beim Zurückkommen ab 75 % `SYS_WEG_03`, sonst Clip S1.
- **Schrei** (ab Akt 2, überall): +6 %, `SYS_SCHREI_02` beim ersten, `SYS_SCHREI_03` ab dem dritten. Er kommt ~10 Minuten später aus einem Lautsprecher zurück. `horror.screamFree(true)` schaltet die Kosten ab, solange Schreien die Rettung ist (Flucht vor dem Publikum).
- **Zwei Gesichter:** `SYS_ZWEI_01` einmal je Akt, `SYS_ZWEI_02` wenn das zweite Gesicht 20 s bleibt.
- **Raumlicht:** sehr dunkles Kamerabild 3 s → `SYS_HELL_01`, danach heller → `SYS_HELL_02`, je einmal.
- **"Dan-ke." (`A2_SON_07`)** ab Akt 2 nach jedem einmaligen Zuwachs, höchstens alle 3 s.
- **Akt 1:** Sensoren nicht Pflicht, nichts kostet; Juna fragt freundlich nach (`SYS_CAM_A1`, `SYS_MIC_A1`).
- Die Prozentschwellen-Zeilen `SYS_PROZ_*` macht die Story.

## Die Regie (`director.ts`)

- **Spannungsbogen** ruhig → Aufbau → Höhepunkt → Entspannung, Längen je Akt in `ACTS`. Spannung steigt schnell und fällt langsam, geht an `audio.setTension`.
- **Akt 1 ist fröhlich:** null Schocks (getestet über 15 Minuten), nur kaum merkliche Risse (Juna lacht zu lang, Radio verstimmt, Lampe klickt). Der Kipp-Moment kommt als `scriptedShock`.
- **Spannungsbogen** (`bogen.ts`): `BOGEN` gibt jedem Abschnitt eine Stufe (`ruhe`, `aufbau`, `spitze`, `erholung`). Sie verschiebt die Grundspannung und damit die Musik, schaltet Zufallsgeräusche in Ruhe und Spitze ab und sagt `src/dread`, wo Figuren auftreten dürfen. Ein Test achtet darauf, dass spätestens nach fünf Abschnitten Luft kommt.
- **Kein Knall aus dem Nichts:** Es gibt nur Story-Schrecks und verdiente (zweiter Patzer kurz nach dem ersten). Die zufälligen Auflösungen (`payoff_*`) und die gebrochene Pause sind seit 23.12. gestrichen, sie hatten kein Bild.
- **Wie ein Story-Schreck klingt, steht in `bogen.ts`, nicht in der Szene.** `schlag`: Stille, harter Schnitt, Blitz. Den bekommt jeder Spieler nur siebenmal (`SCHLAEGE`), dazu nach eigenen Fehlern (`VERDIENT`). `stich`: halb so laut, kein Blitz (Standard für neue ids). `loch`: gar kein Schlag, der Raumton sackt weg. Alles mit eigenem Bild, eigener Stimme und alles, was in Stille wirken soll, ist ein Loch. `horror:event` `shock` trägt die Art in `art`, `horror:scare` kommt nur bei Schlag und Stich.
- **Die eigene Stimme ist kein Zufallsgeräusch.** Sie kommt nur in Szenen vor, dazu einmal im Spiel aus dem Nebenraum (`own_words`) und bei der Kopie (`kopie_worte`).
- **Kaskade statt Zufall:** erster Patzer = Quittung (Flackern, "ABGLEICH +n %"), zweiter innerhalb von 20 s = verdienter Schock mit UI-Schaden (`tapeTear`, `distort`, `taskCorrupt`).
- **Pause nach jedem Höhepunkt.** Sie wird nicht gebrochen.
- **Verfall** wandert im Akt-Rahmen aus story.md (0→0,2 / 0,55→0,7 / 0,7→0,9 / 0,9→1), jeder Schock legt dauerhaft etwas drauf, sichere Kabinen ziehen 0,25 ab.
- **Störimpuls-Regler** (`dreadScale` der UI) skaliert nur die Wucht, nie die Regeln.
- **Gewohnheiten gegen den Spieler:** Schritte und Flüstern kommen von der Seite, auf die er sonst wegsieht; Stimmen-Echos aus seinen Clips (NAME, S1..S7, FLUESTERN, LACHEN, SUMMEN, SCHREI_n) in Akt 3 und 4.

## Fairness-Regeln (gelten überall)

1. Alle Schwellen relativ zur Kalibrierung (Raumruhe, Augenform, Blinzelrate, Kopfhaltung), nie absolut.
2. Mindestdauern und Hysterese: ein verrauschtes Bild straft nie (Augen 0,25 s, Lärm 0,3 s, Lächeln 0,4 s, Hinsehen 0,4 s).
3. Jede Bedrohung ist vorher hör- oder sichtbar (Schritt-Knarzen, Atmen, Knarz vor dem Auge, Zeiger an der Wand).
4. Jede Strafe landet im Abgleichsprotokoll; der Tod liefert eine Karte mit Ursache, Klartext, Tipp und den letzten 15 s (`replay.ts`).
5. Sensor abdecken oder stummschalten bringt nie einen Vorteil.

## Signale, die ich benutze

Aus `ctx.sensors.camera`: `eyeOpenness` (+`eyesClosed`), `blinkCount`, `head.yaw/pitch`, `lookingAway`, `faceVisible`, `faceCount`, `smiling`, `grimace`, `covered`, `confidence`. Aus `ctx.sensors.mic`: `db`, `speaking`, `voiceClass`, `screaming`, `humming`, `muted`, dazu `relDb` und `spike` aus `ctx.services.get('mic').signals()`. Sensorausfall zusätzlich über `ctx.sensors.isLost`. Alles wird in `module.ts` → `snapshot()` zu einem `SensorSnapshot` und in `signals.ts` entprellt. Die reine Logik kennt weder Kern noch Browser und ist komplett mit Tastatur-Bildern testbar (`tests/horror.sim.ts`).

## Annahmen und offene Punkte

- **Story:** `lines` der Blind-Phase und Story-IDs in `provocations` werden als `horror:event` `line` mit leerem Text ausgegeben. Die Story spielt sie ab (Text, Sprecher). Wenn die Story das anders möchte, kurz Bescheid geben.
- **Story/Mikro:** benannte Clips (NAME, S1..S7, FLUESTERN, LAUT, SUMMEN, LACHEN) bitte nach der Aufnahme mit `horror.registerClip(id, buffer)` melden. Ohne Puffer nimmt das Modul einen passenden Schnipsel aus dem Mikro-Rekorder (nach Klasse).
- **Story:** Ausdrücke, die das Haus in Akt 1 schon bekam (Lächelfoto), per `horror.remember('expressionsGiven', 'smile')` melden.
- **Welt:** muss `horror:event` für `entity`, `lamp`, `door`, `eye_sign`, `mirror`, `copy_expression`, `eyelid`, `decay` umsetzen. Rohling-IDs kommen von der Story (`blanks`).
- **Blind-Phase und schwarzes Bild:** story.md sagt "Bild wird schwarz". Ich lasse das Lid bei 0,85 und zeige den Rohling nur bei geschlossenen Augen, weil genau das der Stream-Moment ist ("der Chat sieht, was du nicht siehst"). Ein Wert in `BlindPhase` (`viewerReveal: false`) macht es ganz schwarz.
- Schwellen (8 dB Lauschen, 28° Wegsehen, Schrittweiten) mit echter Hardware nachziehen.

## Änderungen 21.12.2026 (nach Tims Test)
- Schrei auf Bestellung: Steht das Flag `scream_free`, kostet ein Schrei nichts und wird nicht als `SCHREI_n` abgelegt (`extras/vertonung.ts`).
- Lächel-Schleuse: Gnadenzeit 1 s; Abbruch kostet +5 % und wirft nur 10 s zurück (`setbackS`), statt neu zu starten. Meldung „LÄCHELN VERLOREN. ZURÜCK.“ Der echte Fortschritt steht in der Sensor-Anzeige (`meter smile`), der Monitor darf lügen.
- Spiegel-Eindringling: „Umgedreht“ zählt erst ab 1 s weg (ein Blick auf die Tastatur ist kein Umdrehen). Akt 1 ruft ihn nicht mehr auf, damit das Andenken im Spiegel eindeutig ist.

## Änderungen 21.12.2026 (Nacht)

- **Inventur** (`mechanics/inventory.ts`, Dienst `horror.inventory`): Der Spieler steht im Rohlingslager zwischen den Schlafenden, etwas zählt die Reihe ab. Augen zu, still, und der echte Körper bleibt ruhig (`camera.motion`, Grenze 0,28 für mindestens 0,35 s). Die erste Bewegung warnt nur, jede weitere kostet 3 (`give.moved`). Ablauf und Zeilen stehen in `src/story/extras/night.ts`.
- **Augen-zu-Phase**: Schritte kommen von hinten, umkreisen den Spieler hörbar im Raum und bleiben vor ihm stehen (`prowl`). Winkel und Abstand der `sound`-Ereignisse werden jetzt wirklich im Raum abgespielt, vorher gingen sie verloren.
- „Jetzt.“, das falsche „Jetzt.“ und die Sätze nah am Ohr werden gesprochen. Vorher waren sie nur Untertitel, die man mit geschlossenen Augen nicht lesen kann.
- Ungeprüft: `motion` mit echter Kamera (Grenzwert geschätzt), Klang nach Gehör.

## Fremde Mikrofone und Kameras (23.12.2026, zweite Runde)
- **Geräusch-Deckel** (`director.ts`, `noiseBudget`): Geräusch und Stimme kosten zusammen höchstens 12 Punkte in 90 s. Ein redender Mitbewohner soll keinen Durchgang entscheiden.
- **Ausgangstür**: Das Zeitlimit beginnt mit jedem erkannten Ausdruck neu. Sieht die Kamera das Gesicht, erkennt aber nichts, geht die Tür am Ende trotzdem auf („Das kenne ich nicht.“). Verloren ist nur, wer nicht da ist oder ohne Kamera keine Taste drückt.
- **Regel für neue Situationen**: Nach zwei bis drei Fehlversuchen muss es leichter werden, und ein gelogener Text darf nie wie eine echte Fehlermeldung klingen.
- **Stimmschloss in der Regie** (Tim, 24.12.): Wer bei dunkler Lampe anfängt zu sprechen, zahlt nie. Solange er redet, geht sie nicht an (höchstens 8 s), danach bleibt 1 s Schrecksekunde, und der Satz darf ausklingen. Lautes Sprechen zählt dort nicht als Schrei (`wantsVoice`). Die Lampe hängt über dem Schloss, vorher hing sie außer Sicht an der Südwand. `Lauschen` hat dieselbe Schrecksekunde.

## Klare Zeichen bei geschlossenen Augen (25.12.2026)

- `<id>_unseen` erscheint erst 0,6 s nach dem Schließen und ist weg, sobald Juna summt. Vorher blitzte die Figur beim Schließen und beim erlaubten Öffnen kurz auf und wirkte wie ein Fehler.
- Kipp-Moment: erst Dunkel und Schlag, dann „Mach die Augen zu“. Beides zugleich ging unter. Beim ersten Mal sind 9 statt 6 s Zeit (`closeWithin`).
- Der Signalton kommt nur nach echtem Bestehen. Täuschungen ahmen ihn nie nach.

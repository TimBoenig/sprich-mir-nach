# Enden und Abspann

Jedes Ende ist eine Kamerafahrt durch das echte Haus (`src/kino`), auf eigene Musik geschnitten. Danach die Folgen der Entscheidungen als Bilder, Texttafeln, „Die Wand“ (`docs/tv.md`), Abspann, Album, Protokoll, Nachspiel, Hauptmenü.

| Datei | Inhalt |
|---|---|
| `src/story/phases/endings.ts` | Ablauf, Sprechzeilen, Bedingungen |
| `src/story/extras/enden.ts` | Einstellungen der vier Enden (`endingDrive`), Tafeln (`plates`), `drive` = Folge samt Musik |
| `src/story/extras/folgen.ts` | Folgen der Entscheidungen als Bilder: `aufbruch`, `folgen`, `heimkehr`, `klingeln` |
| `src/story/extras/haustuer.ts` | die Haustür als eigene kleine Szene mit eigenem Licht: Blatt, Kette, wer dahinter steht |
| `src/story/extras/duell.ts` | `act4.door`: die Prüfung vor der Tür |
| `src/story/extras/abspann.ts` | Abspann: Blätter, Fahrten, `glow` (Helligkeit je Wort) |
| `src/story/extras/leuchtschrift.ts` | Spielname in Glühbirnen auf dem Studiodach, je Wort schaltbar |
| `src/story/extras/buehne.ts` | Regie: Figuren stellen, gehen lassen, Türen, einzelne Lampen; `strike` räumt alles ab |

## Zeitplan (Sekunden, gemeinsam mit `tools/sound/stuecke.py` und `nachsprechen.py`, nur zusammen ändern)

| Stück | Bild |
|---|---|
| `mus_ende_a` 32 s | 0 hinaus in den Morgen · 7 Blick zurück, hinter dem Glas winkt dein Andenken · 13 Kran, in den Fenstern stehen sie bei 17 / 18,5 / 20 / 21,5 · 23 alle winken · 28 Licht aus · 29 Schwarz |
| `mus_ende_a_hell` 32 s | mit Einladung in der Tasche: niemand am Fenster, das Haus geht schlafen, 28 ins Weiß |
| `mus_ende_b` 44 s | 0 Auge in Auge · 4 Spalier im Gang, jeder verneigt sich · 16 draußen, `EB_03` · 23 Tür zu, Rückwärtsfahrt bis in den Keller · 35 zweiter Sessel · 40 Schwarz |
| `mus_ende_c` 40 s | 0 Morgenroth steht auf · 9 alle gehen durch den Gang · 20 hinaus, heller Tag · 34 ins Weiß |
| `mus_ende_d` 38 s | 0 Blick aus dem Sessel · je Schlag (6 / 10 / 13,5 / 16,5 / 19 / 21 / 22,5) rücken mehr heran · 24 Sendesaal, alle Plätze belegt · 34 Schwarz |
| `mus_abspann`, `mus_abspann_hell` 72 s | 4 / 5 / 6 je ein Wort · 8 „gemacht von Tim Bönig“ · 14 Gang · 21 Saal · 27 Archiv · 33 Gang · 40 Datenschutz und Dank · 48 Kran (versöhnlich: Morgenrot) · 64 das erste Wort fällt aus, „MIR NACH“ bleibt · 70 dunkel |

Das Bild folgt der Musikuhr (`scoreTime`). Fehlt der Ton, läuft es nach Spielzeit. Alles ist mit Leertaste, Enter oder A überspringbar.

## Folgen der Entscheidungen

Jede Karte sagt klein, was der Spieler getan hat, und darunter, was daraus wurde. Was nicht entschieden wurde, kommt nicht vor.

| Stelle | Schalter | Bild |
|---|---|---|
| Ende A, vor der Fahrt (`aufbruch`) | `margit_free`, `helga`, `taxi` | Margit tritt hinaus, Helga wartet am Tor oder niemand (`EA_20`), Taxi Krüger. Alle drei sind danach auch in der Fahrt zu sehen (`endingA`) |
| Ende A, danach (`folgen`, Musik `mus_erinnerung`) | `burned`, `echo_off`, `farewell_given`, `fixed` | Kopie im zweiten Sessel, Hallraum mit oder ohne Band, Junas Zimmer, das Foto in der Jacke |
| Ende A, Haustür (`heimkehr`) | `zuhause_gewarnt` | mit Warnung fällt die Kette und die Tür geht ganz auf, sonst bleibt ein Spalt. Wer dort wohnt, ist nur als Schatten zu sehen: Das weiß nur der Spieler |
| Ende B, Haustür von innen (`klingeln`) | `zuhause_gewarnt` | mit Warnung sagt die Kopie zweimal genau dasselbe und die Kette bleibt vor, sonst kommt sie herein |
| Ende C (`abschied`) | `farewell_given` | die Kopie winkt mit dem Clip `LEBWOHL` und verblasst (`setStand`) |
| Ende D | | die Kopie steht im Sendesaal auf der Bühne und sagt Clip `S1` |
| Abspann, Blatt „Wer ging und wer blieb“ | alle | `verbleib` |

Das Taxi ist Kulisse (`src/world/draussen/taxi.ts`), Signal `outside.taxi` mit `{ x }`, ohne `x` ist es weg.

## Die Tür (`act4.door`)

Kopie und Spieler stehen im Licht vor der Tür. Das Haus verlangt Lächeln, Namen und Summen, die Kopie macht jedes nach (Clips `NAME`, `SUMMEN`). Hat der Spieler Name oder Lachen verbrannt, stockt sie dort, und danach genügt ein neues Gesicht statt zwei (`exitDoor({ need })`). Jede Probe geht nach 7 bis 9 Sekunden auch ohne Antwort weiter. Nach Ende B beginnt der nächste Versuch gleich bei den Gesichtern (`door_proben`).

## Prüfen

`npm run fahrt -- ending.a --prozent 62 --flags margit_free,helga,taxi,echo_off=false,burned=NAME --at 1:3,1:10,3:6`. Die Zahl vor dem Doppelpunkt ist die wievielte Folge des Abschnitts.

## Regeln

- Im Abspann nur echte Angaben. Neue Zeilen in `sheets`, Englisch in `src/i18n/en.ts`.
- Keine echten Lichter hinzufügen: Die Leuchtschrift leuchtet nur als Bild (`docs/world.md`).
- Verfall unter 0,3 zeigt normale Leute, darüber leere. In den Fahrten höchstens rund 0,55, sonst sind Gang und Archiv schwarz.
- Was eine Fahrt verstellt, stellt sie in `onEnd` zurück (läuft auch beim Überspringen). Das Haus hat von außen ein eigenes Dach (`src/world/draussen/studio.ts`), Fahrten von oben brauchen nichts weiter.
- „Weniger Lichtblitze“ schaltet das Flackern der Leuchtschrift und der Lampen in Ende D ab.
- `controlFov` des Stils bleibt aus: Er überschrieb sonst den Zoom der Fahrten, solange der Verfall wandert.

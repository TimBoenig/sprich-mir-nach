# Dinge zum Anfassen (`src/anfassen`)

Anlass: Tim, 24.12.2026: „Das wird das Game am Ende ein geiles Game machen, wenn eben die Kleinigkeiten passen.“ Befund: Die Räume sehen gut aus, aber fast nichts reagierte, wenn man es anfasste. „Band abspielen“ stand sogar da und tat nichts.

Leitgedanke: Tags benimmt sich alles, wie man es erwartet. Nachts **spricht es nach**.

| Requisite | Tags | Nachts |
|---|---|---|
| `empfang_anmeldung` (Klingel) | klingelt | gut drei Sekunden später klingelt sie selbst, im selben Takt. Beim zweiten Mal einmal zu oft, danach nie wieder in diesem Abschnitt |
| `aquarium` | der Schwarm stiebt auseinander | kein Fisch rührt sich, dann klopft es von innen im selben Takt |
| `foyer_automat` | der Knopf lässt nur die Tafel blinken. Wer davor spricht, bekommt eine Flasche | es kommt eine Spule, und der Automat sagt mit der Stimme des Spielers, was er haben wollte |
| `schnitt_band_b`, `archiv_band` | (nur nachts zu erreichen) | eigene Aufnahme rückwärts, beim nächsten Mal vorwärts, beim dritten Mal nur Atem |
| `empfang_telefon`, `tee_telefon` | Freizeichen | beim ersten Abheben ist schon jemand dran, danach Freizeichen |
| `maske_stuhl_1/2` | (nur nachts zu erreichen) | der Drehstuhl läuft aus und bleibt genau so stehen, dass er den Spieler ansieht |
| `empfang_bild`, `gang_bild1/3` | hängen schief, lassen sich gerade rücken | hängen wieder schief, schlimmer, sobald man wegsieht. Zweimal |
| `geraeusch_wind` | (nur nachts zu erreichen) | dreht sich noch einmal, wenn man sich abwendet |
| alle Lichtschalter | machen das Licht an und aus | geliehenes Licht: Nach sieben Sekunden flackert es, geht aus, und der Schalter klickt von selbst. Beim zweiten Mal nach drei, beim dritten sofort, danach klickt nur noch der Schalter |
| `sicherungen` | (nur nachts zu erreichen) | eine gezogene Sicherung legt sich nach gut einer Sekunde von selbst zurück |
| `regie_pegel` | (nur nachts zu erreichen) | wer den Pegel richtig einstellt und wegsieht, hört, wie ihn jemand ganz aufdreht. Zweimal |

## Regeln

- Nichts davon braucht die Geschichte, nichts kostet Vollständigkeit, nichts erklärt sich mit Text.
- Aufgaben gehen vor: Die Angebote sind `beiwerk` (`src/core/interaction.ts`) und treten zurück, sobald am selben Ding etwas anderes zu tun ist. Läuft ein Ziel mit Mikro oder Kamera, eine Situation oder ist die Bewegung gesperrt (`frei()`), gibt es sie gar nicht.
- Gehört ein Ding in einem Abschnitt der Geschichte, steht der Abschnitt in `ruht` (Telefone, Windmaschine). Am falschen Morgen (act4.morning) hängen alle Bilder gerade, weil dort Fehler gesucht werden.
- Eigene Aufnahmen kommen aus `clips` (nur im Speicher), der Name nie bei „Namen verbergen“ oder im Streamer-Modus. Ohne Aufnahme flüstert es.
- Jeder Abschnitt räumt auf (`abschnitt()`).

## Licht bei Nacht (`strom.ts`)

Vorher ließ sich ab Akt 2 in jedem Raum mit einem Druck das volle Licht anmachen, auch bei Stromausfall und in Szenen, die nur im Dunkeln funktionieren. Jetzt gilt:

- Was die Geschichte brennen lässt, darf der Spieler aus- und wieder anmachen.
- Alles andere ist geliehen (`Leihlicht` in `logik.ts`), je Raum gezählt, die ganze Nacht lang.
- Läuft eine Situation oder ein Mikro-Ziel, ist Stromausfall (act3.blackout), im Lichtstudio in act3.light und im Sonnengang in act3.blindwalk klickt der Schalter nur. Neue Szenen, die Dunkelheit brauchen, in `FINSTER` eintragen.
- Schaltet die Geschichte das Licht, gilt ab da nur noch sie. Mit „Blitze verringern“ fällt das Flackern weg.
- Am Sicherungskasten gehört act3.blackout der Geschichte.

## Aufbau

`logik.ts` rechnet (Drehstuhl, Echo), `dinge.ts` beschreibt jedes Ding, `index.ts` hängt sie an die Welt, `strom.ts` hört auf Schalter, die es in der Welt schon gibt. Neues Ding: Funktion in `dinge.ts`, Eintrag in `alleDinge`, Zeile in `tools/playtest/anfassen.mjs`. Ereignis: `anfassen:benutzt` {id}.

Prüfen: `node tools/playtest/anfassen.mjs` fasst alles einmal an, schreibt die Klänge mit und legt Bilder nach `playtest-out/anfassen`.

Dazu gehören zwei Kleinigkeiten an anderer Stelle: Stationen klingen, solange die Hand daran ist (`world:station` in `src/audio/house.ts`), und ein Ring um den Punkt zeigt, wie lange man noch halten muss (`ui.holdRing`).

Ungeprüft: Klang nach Gehör, Automat mit echtem Mikrofon.

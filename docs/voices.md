# Wer spricht (Sprecher sichtbar und hörbar)

Ziel: Man sieht und hört bei jeder gesprochenen Zeile, wer spricht und woher.

- **Untertitel** (`src/ui/ui.ts`, `subtitle`): Namensschild in der Farbe des Sprechers, Rolle klein daneben
  (Juna „Stimme im Studio“, Durchsage, „Nachhall“, Dr. Morgenroth, „Deine Kopie“ für 0417, Du „deine Aufnahme“, Radio),
  rechts die Quelle mit Richtung („aus dem Lautsprecher · ◀ links“). Die falsche Juna sieht genau aus wie Juna.
- **Welt** (`src/world/game/voiceSource.ts`): hört `story:line`, sucht die Quelle und lässt sie leuchten
  (Ring, Lämpchen, Schallwellen, pumpende Membran; `src/world/props/talk.ts`, API `setTalking(on, farbe)` an `lautsprecher` und `radio`).
  Juna: nächster Lautsprecher im Raum. Durchsage und Nachhall: alle Lautsprecher im Raum. Radio: das Radio.
  Der Mann aus dem Film (FILM): Fernseher im Wartezimmer, als Moderator der Sendung (`A3_SHW_*`) alle Lautsprecher im Sendesaal, dort trägt er weiter (`carry` in `speech.ts`).
  Feste Orte je Zeile stehen in `FROM` (Anrufer aus dem Hörer, Masken an ihrer Wand, das Band im Hallraum). Neue Zeile, die nicht aus dem üblichen Gerät ihres Sprechers kommt: dort eintragen.
  Summt Juna (`story:hum`), leuchtet der nächste Lautsprecher mit.
  Dr. Morgenroth: sein Sessel (EC_*) oder Band (BAND_*). Andenken: die Figur, wenn sie im Raum steht.
  Räume ohne Lautsprecher bekommen beim Start einen (neben einer Tür oder frei an der Wand), das Level bleibt unverändert.
  Meldet `voice:source` (Position, Art, Richtung; bei Drehung erneut mit `update: true`).
- **Ton** (`src/audio/babble.ts`): Silben-Gemurmel je Sprecher, so lang wie die Zeile, räumlich an der Quelle.
  Keine Worte, nur Stimmfarbe: Juna hell, Durchsage flach mit Hall, Nachhall zerhackt und doppelt, Morgenroth tief mit Bandrauschen.
- Farben: Juna gelb, Durchsage creme, Nachhall kaltblau, Morgenroth orange, Du mint. Rot bleibt allein der AUFNAHME-Lampe.
- **Lippen**: Steht der Sprecher als Figur im Raum, bewegt er den Mund zur Aufnahme (`docs/figuren.md`, „Gesicht, Blick und Lippen“). Neue Aufnahmen brauchen dafür nichts Zusätzliches

## Echte Sprechstimmen (ElevenLabs, eleven_v4)

- Alle Sprechzeilen DE und EN liegen als `public/voice/<de|en>/<id>.mp3` mit `public/voice/manifest.json` (Dauer `s`, Hash `h`). Die Stimme des Betriebssystems wird nie benutzt (Tim, 22.12.2026). Was sich ändert (`{n}`, `{prozent}`), steht in eckigen Klammern am Ende der Zeile: im Untertitel zu lesen, aber nicht gesprochen. Auch „Das Spiel kennt dich“ (`src/extras/lines.ts`) hat Aufnahmen: `extra.<id>.mp3`. `tests/speech.test.ts` meldet jede gesprochene Zeile ohne Aufnahme.
- Stimmen (in ElevenLabs gespeichert, IDs in `tools/voice/voices.json`): SMN Juna (auch falsche Juna), Haus Durchsage, Nachhall, Morgenroth, Andenken, Film, Margit (Vorgänger), Radio.
- Erzeugung: pro Sprache und Figur ein langer Text (≤ ~25 Zeilen) mit Spielanweisungen wie `[softly]`, Zeilen durch `[long pause]` getrennt; danach in Stücke geschnitten (Stille-Erkennung) und mit Tonband-Klang versehen (Hochpass, Tiefpass, leichtes Eiern, 12-Bit, Rauschen). Werkzeuge: `tools/voice/elevenlabs-batch/` (`plan.py`, `split.py`, `fetch.py`, `qa.py`, `mkfix.py`; Pfade dort sind die der Sandbox und müssen angepasst werden).
- Klang pro Figur (Tiefpass Hz, Rauschen, Eiern) steht in `split.py` (`TAPE`). Änderbar, ohne neu zu erzeugen, wenn man die Rohdateien hat.
- Nicht nach Gehör geprüft. Der Schnitt wurde nur über Sprechtempo je Zeile kontrolliert; auffällige Zeilen wurden einzeln neu erzeugt.
- Zusätzlich legt `speech.ts` je Figur noch einen Filter (lo/hi) über die Aufnahmen. Falls es zu dumpf klingt: `PROFILES` für Clips lockern.

## Fassung 9 (23.12.2026)

Neu, DE und EN: `A2_KUE_11`, `A3_ZIE_01`, `A3_PLN_05`, `A4_VAT_01`, `A4_ARC_12` (Juna), `A4_MAR_08` (Margit). Aus vorhandenen Aufnahmen gekürzt: `A4_ARC_10` (nur die ersten zwei Sätze), `FUND_01_J2` (ohne den ersten Satz). Geschnitten nach gemessenen Pausen, nicht nach Gehör geprüft.

## Gekürzte Aufnahmen (22.12.2026)

Diese Zeilen hatten einen falschen Teil. Er ist aus der vorhandenen Aufnahme herausgeschnitten, nichts wurde neu erzeugt, die Schnitte sind nur an der Lautstärkekurve geprüft, nicht nach Gehör:
DE und EN `A1_LIC_17`, `A1_STI_28`, `A3_STR_05`, `A3_FAL_10`, `BAND_3`, `A3_BLG_10`, `A3_LOC_06`, `EA_02B`; nur EN `A1_STI_16`, `A1_STI_18`, `A4_JUN_C8`.

Wunschliste, sobald wieder Guthaben da ist (nicht nötig, nur schöner):

- EN `A1_STI_16`: “Now my favourite part. The morning song. Three notes, like ‘Mor-gen-rot’: high, middle, low. I'll hum it twice, then you.”
- EN `A1_STI_18`: “Almost. It goes down twice, like a staircase: Mor, gen, rot. Listen again.”

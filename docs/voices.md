# Wer spricht (Sprecher sichtbar und hörbar)

Ziel: Man sieht und hört bei jeder gesprochenen Zeile, wer spricht und woher.

- **Untertitel** (`src/ui/ui.ts`, `subtitle`): Namensschild in der Farbe des Sprechers, Rolle klein daneben
  (Juna „Stimme im Studio“, Durchsage, „???“ für den Nachhall, Dr. Morgenroth, 0417 „dein Andenken“, Du „deine Aufnahme“, Radio),
  rechts die Quelle mit Richtung („aus dem Lautsprecher · ◀ links“). Die falsche Juna sieht genau aus wie Juna.
- **Welt** (`src/world/game/voiceSource.ts`): hört `story:line`, sucht die Quelle und lässt sie leuchten
  (Ring, Lämpchen, Schallwellen, pumpende Membran; `src/world/props/talk.ts`, API `setTalking(on, farbe)` an `lautsprecher` und `radio`).
  Juna: nächster Lautsprecher im Raum. Durchsage und Nachhall: alle Lautsprecher im Raum. Radio: das Radio.
  Dr. Morgenroth: sein Sessel (EC_*) oder Band (BAND_*). Andenken: die Figur, wenn sie im Raum steht.
  Räume ohne Lautsprecher bekommen beim Start einen (neben einer Tür oder frei an der Wand), das Level bleibt unverändert.
  Meldet `voice:source` (Position, Art, Richtung; bei Drehung erneut mit `update: true`).
- **Ton** (`src/audio/babble.ts`): Silben-Gemurmel je Sprecher, so lang wie die Zeile, räumlich an der Quelle.
  Keine Worte, nur Stimmfarbe: Juna hell, Durchsage flach mit Hall, Nachhall zerhackt und doppelt, Morgenroth tief mit Bandrauschen.
- Farben: Juna gelb, Durchsage creme, Nachhall kaltblau, Morgenroth orange, Du mint. Rot bleibt allein der AUFNAHME-Lampe.

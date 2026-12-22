# Sofortbildkamera (`src/photo`)

Das Haus versteckt sich vor Augen, nicht vor einem Foto. Ab `act2.darkroom` trägt der Spieler eine Sofortbildkamera (Flag `photo_camera`) und behält sie bis zum Ende.

**Bedienung.** Aktion `photo`: R antippen (Gamepad: linker Trigger) hebt und senkt die Kamera, `interact` (E, Klick, A) löst aus. Wer die Taste hält, löst beim Loslassen aus. Antippen ist der Normalfall, weil viele Touchpads die Maus sperren, solange eine Taste gedrückt ist (Rückmeldung von Tim, 22.12.). Solange der Sucher oben ist oder der Abzug groß liegt, gehört `interact` der Kamera.

**Sucher.** Pfeile und Nadel führen zum nächsten offenen Motiv im Raum. Der Rahmen wird grün, wenn es im Bild ist, sonst steht da, was fehlt („Näher heran“). Rechts liegt ein Streifen mit den Bildern einer Reihe (`slot`).

**Abzug.** Liegt 4,5 Sekunden groß in der Mitte (`interact` legt ihn weg), danach klein am Rand. Fehlschüsse erscheinen nur klein, mit Grund.

**Aufnahme.** Ein getroffenes Motiv rückt das Foto selbst zurecht: Die Kamera tritt bis 2,3 m zurück, soweit Platz ist, setzt das Motiv neben die Mitte und die Gestalt daneben (andere Seite, wenn etwas davor steht). Der Blitz sitzt an der Kamera, die Belichtung wird aus dem Bild gemessen.

| Datei | Inhalt |
|---|---|
| `frame.ts` | reine Rechnung: im Bild oder nicht, Ausschlag der Nadel, Zahlen fürs Schloss |
| `shot.ts` | zeichnet das Foto in ein eigenes Ziel. Schrift und Gestalten sind nur für diese eine Aufnahme sichtbar |
| `view.ts` | Sucher, Abzug, Zahlenschloss (HTML) |
| `index.ts` | Dienst `photo`, Kreideschrift, Eingabe |

**Ein Motiv anmelden:**

```ts
const off = ctx.services.get('photo').add({ id: 'x.1', obj: 'waiting.aquarium', y: 1.05, text: '7', figure: { at: 0.5, side: 0.4 }, onPhoto: () => {} });
```

`obj` ist ein Name aus `src/world/game/names.ts`, `y` die Höhe der Schrift darüber. Wer nah steht und auf den Gegenstand zielt, trifft auch. Ein Motiv zählt nur aus demselben Raum. `off()` meldet es ab. Jede Aufnahme meldet `photo:shot { motifs }` auf dem Bus.

**Gruppenbild.** `photo.group(…)` macht ein einzelnes Bild ohne Sucher, mit Figuren, die nur für diese Aufnahme da sind (`Extra.params`), und zieht eine davon auf Wunsch zu einem Strich (`smear()` in `shot.ts`). Benutzt von `act3.light`.

**Regeln**

- Zahl der Lichter bleibt gleich: Der Blitz ist das vorhandene Taschenlicht, für die eine Aufnahme heller, breiter und an die Kamera gesetzt.
- Schrift braucht dunklen Rand und volle Deckung, sonst verschwindet sie im Blitz auf hellem Papier. Sie ist überhell gefärbt, damit die Belichtung sie nicht grau macht.
- Die Fotos zeigen die Spielwelt, nie das Bild der Webcam. Sie liegen nur im Arbeitsspeicher. Nach dem Laden eines Spielstands sind sie weg, das Schloss zeigt dann leere Abzüge.

**Wo es vorkommt:** `src/story/extras/darkroom.ts` (vier Zahlen, Wahl des Bildes) und `extras/shadows.ts` (sechs freiwillige Schatten ab `act3.calls`, je 2 % weniger, alle sechs: `ERF_24`). Betritt man einen Raum mit einem Schatten, klickt die Kamera von selbst.

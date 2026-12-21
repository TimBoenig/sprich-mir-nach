# Notizen Grafikstil (Thread „Entwirf den Grafikstil“)

## Stand

- 20.12.: Tim hat den Bilderbuch-Look zweimal abgelehnt („nicht gruselig“, dann „sieht direkt Müll aus“) und aus drei Prototypen Richtung A gewählt: Videokassette. `docs/art.md` Fassung 4 und der Code unter `src/world/style/` sind komplett darauf umgestellt. Tims Urteil zum ausgebauten Stand steht noch aus.
- Geprüft mit three 0.187, TypeScript 7.1, Vite 8.4 und der `tsconfig.json` des Projekts.
- Gerendert wurde nur in Chrome ohne Grafikkarte (Software-Rendering). Bildrate auf echter Hardware ist noch nicht gemessen.

## Was sich an der Schnittstelle geändert hat

- Gleich geblieben: `createStyle`, `setDecay`, `update`, `render`, `materials.get/make/makeScreen`, `lights.addLamp`, `fx.*`, `cssVars`, `createRohling`, alle alten Vorlagennamen.
- Neu: Vorlagen `wainscot`, `trim`, `lino`, `cloth`; Muster `wallpaper`, `panel`, `ceiling`; `make({ map })`; `lights.createFlashlight`; `createTapeOsd`; `roughness`, `metalness`, `dimWithLamps` an Flächen.
- Geändert: `addLamp` baut ohne `kind` jetzt eine Deckenleuchte (Kegel nach unten). Für Tischlampen und rote Lampen `kind: 'point'`. `lights.sunScale` steht standardmäßig auf 0.
- Ohne Wirkung: `patternStrength`, `noJitter`, `rim` an Rohlingen entfernt.

## Annahmen

- `decay` wird von Kern oder Horror gesetzt, der Stil entscheidet nie selbst über den Wert.
- Die Kamera hängt in der Szene (macht der Kern), sonst leuchtet das Taschenlicht nicht.
- Boden liegt bei y = 0. Schmutz und Rußschatten rechnen mit dieser Höhe.

## Bekannte Grenzen

- Bei `decay` 1 ist es ohne Taschenlicht, Monitor oder unsterbliche Lampe schwarz. Das ist gewollt.
- Sehr viele Lampen gleichzeitig kosten Leistung. Pro Raum zwei bis vier, weit entfernte ausschalten.
- Figuren aus Grundformen tragen nur im Dunkeln, im Gegenlicht und aus der Ferne. Nah und hell beleuchtet sehen sie nach Puppe aus.

## Wünsche anderer Bereiche

(hier anhängen)

# QA-Befunde: DIE SCHICHT (Arbeitstitel)

Stand: 2026-12-20, 22:14 UTC. Letzter Lauf auf dem aktuellen Stand im geteilten Ordner.

## Ergebnis auf einen Blick

| Prüfung | Ergebnis |
|---|---|
| `npm install` | ok |
| `npm run typecheck` | ok, keine Fehler |
| `npm test` | ok, 16 Dateien, 159 Tests grün |
| `npm run build` | ok, Bundle ca. 1,06 MB (293 kB gzip), keine Warnung (Schwelle 2000 kB) |
| `npm run dev` | ok, `/`, `src/main.ts`, core, world, horror, story, audio, sensor/camera werden ausgeliefert, keine Fehler im Log |

## Befunde

### Offen

1. **Kern (jsdom-Ausgabe, niedrig):** Der Testlauf zeigt zweimal `Not implemented: HTMLCanvasElement's getContext()`. Die Tests sind grün, es ist nur Rauschen. Lösung: `@napi-rs/canvas` als Dev-Abhängigkeit oder die Canvas-Stelle in den betroffenen Tests stubben. Bereich: Kern (package.json) bzw. der Bereich, der den Canvas anlegt.
2. **Kern (Testlaufzeit, niedrig, gewachsen):** jsdom wird jetzt 16× erzeugt (9 s von 5,1 s Gesamtlaufzeit, weil die Erzeugung parallel läuft). Vorschlag für `vite.config.ts`: `pool: 'vmThreads'` oder `isolate: false` in der Test-Konfiguration, oder die DOM-Tests auf wenige Dateien bündeln. Bereich: Kern.
3. **Bundle-Größe (zur Beobachtung):** 1,06 MB unkomprimiert, Tendenz steigend. Kein Fehler, aber mit Three.js, MediaPipe-Modellen und Audio sollte jemand im Blick behalten, ob die Ladezeit im Browser noch passt. Bereich: Kern/Welt.

### Erledigt

- ui.test.ts lief ohne DOM und schlug 5× fehl (`document is not defined`). Der Kern hat jsdom ergänzt, die Datei ist grün.
- Die Bereiche Kamera, Welt, Ton, Horror und Story liegen jetzt im Ordner. Ihre Tests laufen grün (camera, audio, horror, mic, ui, core).

### Verifiziert, kein Fehler

- Die Tastatur-Ersatz-Tasten (C, V, B, G, `,`, `.`, H, F6–F9) kollidieren mit keiner Spiel-Taste aus `DEFAULT_BINDINGS`.
- Abdecken unter 1,2 s (Entprellung) löst keinen Lockdown aus. Abdecken über 1,2 s meldet `sensor:lost` mit Grund `covered`, Aufdecken meldet `sensor:restored`.
- Stummschalten (F7) meldet `sensor:lost` mit Grund `muted`.
- Gesicht weg (F8) setzt `faceVisible` auf false und löst bewusst keinen Sensor-Verlust aus (Gameplay-Entscheidung laut `sensors.ts`).

## Eigene Tests (tests/)

- `tests/qa.sensor-keys.test.ts`: 8 Tests für Tastenbelegung und Tastatur-Ersatz. Alle grün.

## Testplan als Nächstes

1. Gezielte Tests für den Director-Ablauf Akt 1 bis 4 und den Checkpoint-Respawn, mit den Story-Phasen aus `src/story/`. Vorhandene Director-Tests im Horror-Bereich decken nur Horror-Phasen ab.
2. Welt-Schnittstelle (`getSpawn`, `getColliders`) und Taschenlampe (F) prüfen, sobald `src/world` Code enthält, der über `index.ts` lädt.
3. Kamera-Pfad (MediaPipe) mit Fake-Quelle testen, da im Container keine echte Kamera ist.
4. Build, Typecheck und Dev-Start bei jedem neuen Stand wiederholen.

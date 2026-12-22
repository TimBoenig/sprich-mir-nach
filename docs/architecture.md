# Architektur & Schnittstellen (Kern-Thread)

Stand: lauffähiges Gerüst. Quelltext der Wahrheit: `src/core/types.ts`, `src/core/events.ts`, `src/core/context.ts`.
Bei Widerspruch gilt der Code. Fragen/Wünsche an den Kern: in `docs/core-notes.md` unter "Wünsche an den Kern" eintragen.

## Stack & Start

- TypeScript (strict), Vite, Three.js (0.187), WebAudio, getUserMedia, MediaPipe (lokal, im Sensor-Modul). Vitest für Tests.
- Projektwurzel = `/mnt/project-files/game/`. Lokal arbeiten, nur Quelltext/Doku zurückkopieren (kein `node_modules`, kein `dist`).
- `npm install` → `npm run dev` (http://localhost:5173) · `npm run build` · `npm test` · `npm run typecheck`
- Dev-URL-Parameter: `?debug=1` (Overlay F3, Phase vor F2, Sensor-Hotkeys), `?mock=1` (Tastatur-Ersatz), `?phase=act2.blind` (direkt in eine Phase springen, überspringt Menüs), `?fresh=1` (Speicherstand löschen).
- Aliase: `@core` (= `src/core/index.ts`), `@core/<datei>`, `@/<pfad>` (= `src/<pfad>`).

## Ordner & Zuständigkeit

| Ordner | Wer | Einstieg |
|---|---|---|
| `src/core/` | Kern | — |
| `src/sensor/camera/` | Kamera | `index.ts` |
| `src/sensor/mic/` | Mikro | `index.ts` |
| `src/world/` | Welt/Level/Grafik | `index.ts` |
| `src/audio/` | Ton | `index.ts` |
| `src/horror/` | Horror-Mechaniken | `index.ts` |
| `src/story/` | Story/Phasen/Dialoge | `index.ts` |
| `src/ui/` | Menüs/HUD | `index.ts` |
| `tests/` | alle, Datei pro Bereich (`tests/<bereich>.test.ts`) | |

**Andocken:** Jeder Bereich hat genau eine `src/<bereich>/index.ts` (bzw. `src/sensor/<x>/index.ts`), deren `default export` ein `GameModule` (oder ein Array davon) ist. `src/modules.ts` findet sie automatisch per `import.meta.glob`. Niemand muss `main.ts` oder Kern-Dateien anfassen.

```ts
import { defineModule } from '@core';
export default defineModule({
  id: 'world',
  priority: 20,           // Sensor 10, Welt 20, Audio 30, UI 40, Horror 50, Story 60
  async init(ctx) { ctx.services.provide('world', new MyWorld(ctx)); },
  update(dt, ctx) {},     // Spielzeit, pausiert nicht aufgerufen
  lateUpdate(dt, ctx) {}, // nach Spieler/Interaktion, vor Render
});
```

## Frame-Reihenfolge

`Input → SensorHub.update (Echtzeit, auch in Pause) → Recorder → [nicht pausiert: Timer → Director(Phase.update) → module.update → Spieler → Interaktion → module.lateUpdate] → Render → Input.endFrame`

## GameContext (`ctx`) – was jedes Modul bekommt

| Feld | Zweck |
|---|---|
| `bus` | Typisierter Ereignis-Bus: `on/once/next/emit/onAny` |
| `director` | Story-Zustandsmaschine: `register(PhaseDef)`, `goto(id)`, `advance()`, `current`, `act`, `time` |
| `timers` | Spielzeit-Timer: `after`, `every`, `wait`, `waitFor(pred, timeout)`, `cancelTag` |
| `input` | `isDown('forward')`, `wasPressed('interact')`, `isKeyDown('KeyF')`, `bind(action, codes)`, `enabled`, `locked` |
| `player` | Ego-Steuerung: `position` (Füße), `yaw/pitch`, `teleport`, `lookAt(punkt, dauer)`, `shake`, `movementLocked`, `lookLocked`, `runAllowed`, `extraRoll`, `camera` |
| `sensors` | **Einzige Lesestelle für Kamera/Mikro**: `sensors.camera.*`, `sensors.mic.*`, `mode`, `isLost(kind)`, `lossDetection` |
| `interaction` | `add({ id, object, prompt, range?, enabled?, onInteract, onFocus? })` → gibt `remove`-Funktion zurück |
| `save` / `flags` | Speicherstand (`save.data`, `save.settings`, `updateSettings`, `setCalibration`, `write`), Story-Flags `flags.get/set/inc/has` |
| `services` | `get('world'|'audio'|'ui')`, `provide(name, impl)` |
| `render` | `renderer`, `scene`, `camera`, `setPipeline(fn)`, `setRenderScale(x)`, `onResize(fn)` |
| `recorder` | Ringpuffer der letzten 15 s (Sensoren + Events) für Fail-Replay: `last(sekunden)` |
| `time` | `now, dt, realNow, realDt, scale, paused, frame` |
| `pause(grund)`, `resume()`, `lockPointer()`, `unlockPointer()` | |
| `killPlayer(ursache, erklärung)` | Tod mit nachvollziehbarem Grund → UI `death`-Menü mit Replay → Respawn am Checkpoint |
| `respawn()`, `startGame(neu)` | |

## Akte & Phasen (Director)

- Akte (`ActId`): `boot | act1 | act2 | act3 | act4 | ending`.
- Phasen sind String-IDs `"<akt>.<name>"`, z. B. `act1.start`, `act2.blind1`. Registriert vom Story-Thread (und Horror für eigene Sequenzen).
- `PhaseDef`: `{ id, act, checkpoint?, spawn?, next?, enter(ctx, from), update(ctx, dt, t), exit(ctx, to) }`.
  - `checkpoint: true` → Autosave beim Betreten, Respawn-Ziel nach Tod.
  - `spawn` → Spawn-ID, die `world.getSpawn(spawn)` bei Respawn/Sprung bekommt.
  - Timer mit `tag = phase.id` werden beim Verlassen automatisch abgebrochen.
  - `goto()` ist aus enter/update/exit heraus sicher (wird eingereiht). `enter` darf `async` sein.
- Ablauf: `boot.title` → `boot.optin` → `ctx.startGame()` → **`act1.start`** (`FIRST_STORY_PHASE`) bzw. letzter Checkpoint.
- Kern registriert `boot.title`, `boot.optin`, `act1.start` als **Fallback**. UI/Story überschreiben sie, indem sie dieselbe ID registrieren (kein `fallback`).

Beispiel (Story):
```ts
ctx.director.register({
  id: 'act1.fuses', act: 'act1', checkpoint: true, spawn: 'office', next: 'act1.call',
  async enter(c) {
    c.services.get('ui').subtitle('Guten Morgen! Drei Sicherungen, dann Kaffee.', { speaker: 'Dispo' });
    const ok = await c.timers.waitFor(() => c.flags.get('fuses_done') === true, 120, 'act1.fuses');
    if (ok) c.director.advance();
  },
});
```

Für Mechanik-interne Zustände: `new StateMachine<'idle'|'warn'|'blind'>(...)` aus `@core`.

## Sensoren

Gameplay liest **nur** `ctx.sensors.camera` / `ctx.sensors.mic` (Typen `CameraState`, `MicState` in `types.ts`). Werte:

- Kamera: `status, faceVisible, faceCount, eyesClosed, eyeOpenness, blinkCount, smile(0..1), smiling, mouthOpen, grimace('wink'|'puff'|'kiss'|'brows'|null), lookingAway, head{yaw,pitch,roll}, gaze{x,y}, brightness, covered, motion, confidence` (`handRaised/gesture` bleiben optional nutzbar, die Story braucht sie nicht)
- Mikro: `status, level(0..1), db, peak, silent, speaking, muted, pitchHz, voiceClass('silent'|'breath'|'whisper'|'speech'|'shout'|'noise'), humming, semitone, quietFor, screaming`
- Flanken-Ereignisse vom Hub: `sensor:blink {count}`, `sensor:scream {db}`, `sensor:grimace {id}`.

Sensor-Threads implementieren `CameraSource` / `MicSource` und melden sie im `init` an:
```ts
ctx.sensors.setCameraSource(cam);  // bzw. setMicSource(mic)
```
Pflicht: `state`, `start(): Promise<boolean>` (Erlaubnis anfragen), `stop()`, `update(realDt)`. Optional: `getVideo()`, `calibrate(sek)`, beim Mikro `getAnalyser()`, `recordClip(sek)`.
Der Kern ruft `start()` erst nach dem Opt-in auf (`runOptIn` in `boot.ts`). Kalibrierwerte → `ctx.save.setCalibration({...})` (`CalibrationData`).

**Sensor-Ausfall (Anti-Mute/Anti-Cheat):** Der Hub erkennt abgedeckte/schwarze Kamera bzw. stummes/verweigertes Mikro, entprellt (1,2 s) und sendet `sensor:lost {kind, reason}` / `sensor:restored {kind}`. Die *Reaktion* (Notfall-Lockdown, kürzere Timer) gehört dem Horror-Thread. `sensors.lossDetection = false` während Menüs/Kalibrierung/Sequenzen, in denen das egal ist.

**Tastatur-Ersatz (Mock)** – im Modus `mock` (kein Hardware-Spieler, `?mock=1`) und als Dev-Override bei `?debug=1` über echten Werten:

| Taste | Wirkung |
|---|---|
| C halten | Augen zu |
| J tippen | einmal blinzeln |
| N halten | lächeln |
| K halten | Kopf vom Bildschirm wegdrehen |
| V halten | sprechen (0.6) |
| B halten | flüstern (0.2) |
| L halten | summen (`humming`) |
| X halten | schreien (`screaming`, 1.0) |
| 7 / 8 / 9 / 0 halten | Grimasse zwinkern / Backen aufblasen / Kussmund / Augenbrauen hoch |
| F10 | zweites Gesicht im Bild (umschalten) |
| G halten | Hand heben (`gesture: 'hand_raise'`) |
| `,` / `.` halten | Kopf links/rechts neigen (roll ±0.45) |
| H halten | Kopf senken (pitch) |
| F6 / F7 / F8 | Kamera abdecken / Mikro stumm / Gesicht weg (umschalten) |
| F9 | live ↔ mock (nur Debug) |

Spiel-Tasten: WASD/Pfeile, Shift rennen, Strg ducken, E/Linksklick interagieren, F Taschenlampe (Aktion `flashlight`, Welt implementiert), Esc/P Pause. C, J, N, K, V, B, L, X, G, H, 7–0, `,`, `.` sind für den Sensor-Ersatz reserviert.

## Services (ersetzbar, Kern liefert Platzhalter)

- `WorldApi` (Welt): `getColliders(): Box3[]`, `getFloorHeight?(x,z)`, `getSpawn(id?)`, `loadArea?(id)`, `getObject?(name)`.
  Die Welt baut ihre Szene in `ctx.render.scene`. Eigene Postprocessing-Kette: `ctx.render.setPipeline(dt => composer.render(dt))`.
- `AudioApi` (Ton): `context`, `resume()`, `play(id, {volume, loop, rate, position, bus})`, `setAmbience`, `setMusic?`, `duck?`, `playBuffer?(buffer, {effect})` (Spielerstimme verfremdet abspielen).
- `UiApi` (UI): `showPrompt`, `subtitle`, `notice`, `openMenu(id, data) → Promise<Ergebnis>`, `closeMenu`, `isMenuOpen`, `fade?`.
  Menü-Verträge, die der Kern nutzt: `title` (data `{hasSave}`) → `'new'|'continue'`; `optin` → `'live'|'mic'|'back'`; `micgate` (data `{lost}`) → `'ok'|'back'`; `pause` → `'resume'|'quit'`; `death` (data `{cause, explanation, replay: RecorderSample[], deaths}`) → `'retry'|'quit'`.
- Neue Services per Declaration Merging:
```ts
declare module '@core/types' { interface Services { horror: HorrorApi } }
```

## Ereignisse

Kern-Ereignisse (siehe `events.ts`): `game:ready|pause|resume|start`, `act:change`, `phase:change`, `flag:set`, `interact:focus|use`, `sensor:status|lost|restored|mode`, `player:death|respawn`, `horror:scare`, `save:written`, `settings:change`, `ui:subtitle|notice`.
Eigene Ereignisse per Declaration Merging, Namensschema `<bereich>:<was>`:
```ts
declare module '@core/events' {
  interface GameEvents { 'horror:blind-start': { id: string; duration: number } }
}
```

## Speicherstand & Datenschutz

- `localStorage`: `horrorgame.save.v1` (Fortschritt), `horrorgame.settings.v1` (Einstellungen).
- `save.data.modules['<modul-id>']` für eigene, JSON-fähige Modul-Daten.
- **Keine Bild-/Tondaten speichern oder senden.** Nur Zahlen-Baselines (`CalibrationData`). Aufnahmen (Stimme, Kamerabild) nur im Speicher der laufenden Sitzung.

## Regeln für alle Threads

1. Nur im eigenen Ordner schreiben. Kern-Änderungswünsche in `docs/core-notes.md`.
2. `npm run typecheck` und `npm test` müssen grün sein, bevor ihr in den geteilten Ordner kopiert.
3. Keine neuen npm-Abhängigkeiten ohne Eintrag in eurer Notizdatei (Kern pflegt `package.json`). MediaPipe (`@mediapipe/tasks-vision`) ist für den Kamera-Thread vorgesehen; Modelle/WASM lokal unter `public/mediapipe/` ablegen.
4. Assets: `public/<bereich>/...` (wird unverändert ausgeliefert), Pfade relativ (`./audio/x.ogg`).

## Vollständigkeit (ersetzt Tod und Reset-Zellen)

`ctx.completeness` (src/core/completeness.ts), Wert im Flag `completeness` (0–100, gespeichert):
- `give(kind, punkte)` sofort, `giveRate(kind, proSekunde, dt)` pro Frame, `erase(punkte)` für „Band löschen", `frozen = true` in sicheren Räumen/Sequenzen.
- `kind` = UI-Protokollschlüssel `give.*` (`give.eyesOpen`, `give.noise`, `give.scream`, `give.blink`, `give.covered`, `give.muted`, `give.smile`, `give.fakeJuna`, `give.reached`, `give.looked`, `give.left`, `give.farewell`, `give.erased`). Schwierigkeit (`settings.difficulty`: visit 0.5×, donation 1×, full 1.5×) wird intern angewendet.
- Ereignisse: `completeness:change {from,to,kind}`, `completeness:threshold {threshold: 50|75|90}`, `completeness:full` (Story springt zu `ending.b`).
- `protocol()` liefert das Abgleichsprotokoll für die UI.
- `ctx.killPlayer` gibt es weiter, die Story nutzt es nur für „Rohling erreicht dich".

## Horror-Situationen (Service `horror`)

Die Story (Kern-Thread setzt `src/story/` um) ruft die sechs Situationen über `ctx.services.tryGet('horror')` auf, Vertrag `HorrorApi` in `types.ts`:
`blindPhase`, `listen`, `blinkRoom`, `voiceLock`, `dontLook`, `smileGate`, `exitDoor`, `abortAll`. Jede gibt ein Promise zurück, das endet, wenn die Situation vorbei ist; Vollständigkeit verbucht die Horror-Seite selbst. Solange `src/horror` fehlt, nutzt die Story einfache Ersatz-Abläufe.

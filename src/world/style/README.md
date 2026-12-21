# src/world/style: der Look „Band 1979“

Regeln und Begründung stehen in `docs/art.md`. Hier steht, wie man den Code benutzt.

## Einbau (Welt-Modul)

```ts
import { createStyle } from './style';

const style = createStyle({
  renderer: ctx.render.renderer,
  scene: ctx.render.scene,
  camera: ctx.render.camera,
  quality: 'medium',            // 'low' 420 Zeilen | 'medium' 540 | 'high' 720
});
ctx.render.setPipeline((dt) => {
  style.update(dt);
  style.render();
});
```

`createStyle` hängt Grundlicht, Nebel und Hintergrund in die Szene und stellt die Tonwertkurve des Renderers ab (`NoToneMapping`), weil Kamera und Band im Stil selbst nachgebildet werden. Die Szene wird in Videoauflösung gerechnet und dann hochgezogen. Das ist der Look und spart Leistung.

## Verfall

```ts
style.setDecay(0.4);                     // wandert langsam dorthin (0.05 pro Sekunde)
style.setDecay(0.8, { speed: 0.5 });     // schneller
style.setDecay(1, { instant: true });    // Sprung, für Schocks
style.decay; style.stage.id;             // aktueller Wert und benannte Stufe
```

Alle Zahlen hinter dem Verfall stehen in einer Tabelle in `decay.ts`. Wer den Look abstimmen will, ändert nur dort.

## Flächen

```ts
mesh.material = style.materials.get('wall');
mesh.material = style.materials.make({ color: 'petrol', pattern: 'tiles', patternColor: 'white', patternScale: 0.4 });
schild.material = style.materials.make({ color: 'paper', map: meineTextur });      // eigenes Bild, braucht UVs
monitor.material = style.materials.makeScreen(videoTexture, { mirror: true });     // Röhrenbild, auch für die Webcam
monitor.material.uniforms.uStatic.value = 0.6;                                     // Rauschen pro Bildschirm
```

Vorlagen: `wall`, `wallAccent`, `wainscot`, `trim`, `floor`, `carpet`, `lino`, `tiles`, `ceiling`, `wood`, `metal`, `plastic`, `fabric`, `plant`, `glass`, `prop`, `danger`, `glow`, `rohling`, `cloth`.
Muster: `none`, `wallpaper`, `stripes`, `planks`, `panel`, `carpet`, `tiles`, `checker`, `dots`, `ceiling`.
Die Texturen werden im Code gemalt und nach der Lage im Raum aufgelegt. Geometrie braucht dafür keine UVs.
Für alles, was sich bewegt: `patternInObjectSpace: true`, sonst schwimmt das Muster.
`roughness` klein (0.3) lässt Böden im Taschenlicht glänzen. `ghosts: true` erlaubt Rußschatten in Menschenform ab Verfall 0.6 (an bei `wall` und `wallAccent`).

## Licht

```ts
const lamp = style.lights.addLamp({ position: [0, 2.7, 0], castShadow: true });   // Deckenleuchte, strahlt nach unten
leuchtflaeche.material.emissiveIntensity = 2.4 * lamp.level;                      // folgt Flackern und Verfall
style.lights.addLamp({ position, kind: 'point', color: 'coral', range: 5, intensity: 0.2, immune: true });   // Aufnahme-Rot
lamp.setOn(false, 0.3);

const torch = style.lights.createFlashlight(ctx.render.camera);   // die Kamera muss in der Szene hängen
torch.setOn(true); torch.setBattery(0.3);                         // schwache Batterie flackert

style.lights.sunScale = 1;        // nur für Räume mit Tageslicht, Standard 0
style.lights.ambientScale = 0;    // fensterlose Räume
style.lights.fogScale = 1.5;
```

Das Hauslicht stirbt mit dem Verfall von selbst (`lamp` in `decay.ts`): bei 0.75 noch ein Drittel mit Flackern, bei 1 aus. Lampen mit `immune: true` und das Taschenlicht bleiben. Die Vorlage `glow` dimmt ihr Leuchten mit. Schatten sind teuer: höchstens zwei bis drei Lampen mit `castShadow` gleichzeitig im Bild.

## Rohlinge

```ts
import { createRohling } from './style';
const r = createRohling(style.materials, { smile: true, headTilt: 0.3 });   // Füße im Ursprung, schaut nach +Z
r.userData.head;   // Kopf-Gruppe zum Drehen
r.userData.face;   // Punkt für das Webcam-Gesicht
```

## Effekte für Horror, Kamera und Mikro

```ts
style.fx.glitch(0.9, 0.4);        // Bandriss: Stärke, Sekunden
style.fx.flash('coral', 0.15);    // Farbblitz
style.fx.setEyelid(1 - cam.eyeOpenness);   // Lid schließt sich mit den echten Augen
style.fx.setBreath(mic.level);    // Bild atmet mit dem Pegel
style.fx.setTape(0.5);            // dauerhafte Bandstörung
style.fx.setDarkness(1);          // Licht aus
style.setReduceFlashing(true);    // Stream-Modus und Lichtempfindlichkeit
```

## Einblendung und Menüs

```ts
import { createTapeOsd } from './style';
const osd = createTapeOsd(container);   // PLAY, Datum, Bandzähler. Kippt zu REC.
osd.update(style);                      // pro Bild oder seltener
for (const [k, v] of Object.entries(style.cssVars())) document.documentElement.style.setProperty(k, v);
```

## Testszene

`demo/index.html` über den Vite-Server öffnen (`/src/world/style/demo/index.html`). Regler und Knöpfe schalten die Stufen, Tasten G (Bandriss), F (Blitz), E halten (Lid). Die Szene zeigt pro Stufe auch Figuren und Taschenlicht und taugt als Vorlage für den Raumbau.
Für Vergleichsbilder: `?still=1&decay=0.75&t=12`.

## Ohne Browser testbar

`decayParams`, `decayStage` und `Palette` sind reine Rechnung ohne WebGL und eignen sich für `tests/world.test.ts`.

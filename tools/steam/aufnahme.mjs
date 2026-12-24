/**
 * Dreht Szenen aus dem echten Spiel für die Steam-Seite, Bild für Bild und unabhängig davon, wie schnell der Rechner ist.
 * Die Szenen stehen in szenen.mjs. Benutzt von bilder.mjs und trailer.mjs. Doku: docs/steam.md.
 */
import { gameUrl, launch, openPage } from '../playtest/common.mjs';

/** Läuft im Browser: Werkzeug `T`, das jede Szene bekommt. */
function werkzeug({ fps, hud, zeilen }) {
  const g = window.__game, B = window.__bot, w = window.__world, stage = g.services.get('worldStage');
  const cue = (id, data) => g.bus.emit('story:cue', { id, data });
  const mix = (a, b, u) => a + (b - a) * u, soft = (u) => u * u * (3 - 2 * u), clamp = (u) => Math.max(0, Math.min(1, u));
  const along = (p, u) => { if (typeof p[0] === 'number') return p; const k = clamp(u) * (p.length - 1), i = Math.min(p.length - 2, Math.floor(k)); return p[i].map((v, n) => mix(v, p[i + 1][n], k - i)); };
  const T = window.__T = {
    g, B, w, cue, stage, mix, soft, clamp, lid: 0, ruhig: false, lauf: 0,
    put: (id, room, x, z, rot, params = {}) => cue(`actor.place:${id}`, { room, wx: x, wz: z, rot, params }),
    call: (id, fn, ...args) => cue(`prop.call:${id}`, { fn, args }),
    licht: (room, on) => w.setRoomLights(room, on),
    tuer: (id, open) => { const d = w.door(id); if (!d) return; if (open) { d.unlock(); d.open('script'); } else d.close({ force: true }); },
    lampe: (on) => { if (window.__dread.state().torchOn !== on) { g.input.pressed.add('KeyF'); B.step(); } },
    lampe1: (room, i, on, o) => w.setLamp(room, i, on, o),
    /** Figur jedes Bild ein kleines Stück versetzen (Weltkoordinaten): Der Körper läuft dem Weg nach. */
    gehe(id, x, z) { const p = w.prop(id)?.group; if (p) { const a = p.parent.position; p.position.x = x - a.x; p.position.z = z - a.z; } },
    /** Aus den Augen des Spielers gehen: Weg [x, z] und Blickpunkt [x, y, z], u von 0 bis 1. */
    ich(weg, blick, u, { wippen = 1 } = {}) {
      const [x, z] = along(weg, u), [lx, ly, lz] = along(blick, u), V = g.player.position.clone();
      const d = Math.hypot(x - V.x, z - V.z); if (d < 1) T.lauf += d;
      V.set(x, w.floorHeight(x, z) ?? V.y, z);
      const dx = lx - x, dz = lz - z, yaw = Math.atan2(-dx, -dz);
      g.player.teleport(V, yaw);
      const e = g.player.eyePosition(), s = T.lauf * 4.2;
      g.player.yaw = yaw + Math.sin(s / 2) * 0.004 * wippen;
      g.player.pitch = Math.atan2(ly - e.y, Math.hypot(dx, dz)) + Math.sin(s) * 0.006 * wippen;
    },
    /** Freie Kamera (src/kino). */
    fahrt: (shot) => { void g.services.get('kino').play([{ seconds: 1e6, ...shot }], { bars: false }); },
  };
  T.stehen = () => { for (const c of [...g.input.down]) g.input.down.delete(c); };
  const style = document.createElement('style');
  // Nur Hinweise für Testmodus und Einsteiger ausblenden, die eigentliche Anzeige ist Teil des Spiels. Im Trailer (zeilen: false) bleibt davon nur die Anzeige für Kamera und Mikro.
  style.textContent = `.mock-keys, .obj-key, .lesson, .coach, .guide-mark, .kino { display: none !important } ${hud ? '' : '#ui-root, #ui-root * { visibility: hidden !important }'} ${zeilen ? '' : '#ui-root .caption, #ui-root .tasks, #ui-root .complete, #ui-root .toast { display: none !important }'}`;
  document.head.append(style);
  const SIM = { Tasten: 'an', keys: 'on' };
  B.dt = 1000 / fps;
  let ruhe = null; // geglättete Kamera für Szenen, die der Testspieler spielt
  T.zeichnen = (dt) => {
    const cam = g.render.camera;
    if (T.ruhig) { ruhe ??= cam.quaternion.clone(); ruhe.slerp(cam.quaternion, 1 - Math.exp(-dt * 3.2)); cam.quaternion.copy(ruhe); }
    stage.style.fx.setEyelid(T.lid);
    B.pipe(dt);
    // Der Testmodus schreibt „Tasten“ hinter Kamera und Mikro. Zeigen, was jemand mit echter Kamera dort sieht.
    if (hud) for (const e of document.querySelectorAll('#ui-root span')) if (!e.children.length && SIM[e.textContent]) e.textContent = SIM[e.textContent];
  };
  g.render.setPipeline(() => { g.render.scene.updateMatrixWorld(); });
}

/** Öffnet eine Szene und bringt sie bis kurz vor das erste Bild. */
export async function szene(browser, url, s, { size = [1920, 1080], lang = 'en', fps = 30, graphics = 'high', hud = s.hud ?? false, zeilen = true } = {}) {
  const page = await openPage(browser, { width: size[0], height: size[1] }, lang, { cap: s.cap ?? 60, until: '' });
  page.on('pageerror', (e) => console.error(`${s.id}: ${e.message}`));
  // Bis zum Drehbeginn nur rechnen: klein und ohne Zeichnen geht das zehnmal so schnell.
  await page.addInitScript(({ zeile, nach }) => {
    let t0 = null;
    const check = () => {
      const g = window.__game, B = window.__bot;
      if (g && B.phase && (!zeile || B.lines.includes(zeile))) { t0 ??= g.time.now; if (g.time.now - t0 >= nach) { B.hold = true; return; } }
      window.__realT(check, 1);
    };
    check();
  }, { zeile: s.zeile, nach: s.nach ?? 2 });
  await page.goto(gameUrl(url, s.phase, 0), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__bot.hold, null, { timeout: 120000, polling: 100 });
  await page.evaluate((o) => window.__game.save.updateSettings(o), { graphics, fov: 72, brightness: s.hell ?? 1 });
  await page.evaluate(werkzeug, { fps, hud, zeilen });
  await page.evaluate(({ auf, bild, spielt, anlauf, vorlauf, fps }) => {
    const T = window.__T, fn = (c) => (c ? new Function('T', 't', `return (${c})(T, t)`) : () => {});
    if (!spielt) T.stehen();
    T.ruhig = spielt;
    fn(auf)(T, 0);
    const frame = fn(bild);
    /** Ein Bild rechnen, `t` in Sekunden seit Drehbeginn. */
    T.weiter = (t, draw = true) => { if (spielt) T.B.play(); frame(T, t); T.B.step(); if (draw) T.zeichnen(1 / fps); };
    for (let i = 0; i < 6; i++) { frame(T, 0); T.B.step(); }
    for (let i = 0; i < anlauf * fps; i++) T.weiter(0, false); // Sieht der Spieler eine Figur zum ersten Mal, gibt seine Lampe kurz nach
    // Der Look (Verfall, Belichtung) wandert nur beim Zeichnen: vorlaufen lassen
    for (let i = 0; i < vorlauf; i++) T.zeichnen(0.4);
  }, { auf: s.auf?.toString(), bild: s.bild?.toString(), spielt: !!s.spielt, anlauf: s.anlauf ?? 0, vorlauf: 14, fps });
  return {
    page,
    /** Werte für die Szene setzen (T.format), etwa der Ausschnitt eines Werbebilds. */
    format: (f) => page.evaluate((f) => { window.__T.format = f; }, f),
    async groesse(width, height) { await page.setViewportSize({ width, height }); await page.evaluate(() => window.__game.render.resize()); },
    async bild(t, { hud: mitHud = hud, quality = 92 } = {}) {
      const jpg = await page.evaluate(({ t, holen, q }) => { window.__T.weiter(t); return holen ? window.__game.render.renderer.domElement.toDataURL('image/jpeg', q) : null; }, { t, holen: !mitHud, q: quality / 100 });
      return jpg ? Buffer.from(jpg.split(',')[1], 'base64') : page.screenshot({ type: 'jpeg', quality });
    },
    /** Ohne Bild bis t vorspulen. */
    async bis(von, t) { await page.evaluate(({ von, t, fps }) => { for (let i = Math.round(von * fps); i < Math.round(t * fps); i++) window.__T.weiter(i / fps, i > t * fps - 4); }, { von, t, fps }); },
    close: () => page.close(),
  };
}

export { launch };

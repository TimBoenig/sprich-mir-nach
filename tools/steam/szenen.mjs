/**
 * Szenen für Trailer und Screenshots. Orte in Weltkoordinaten (X Osten, Z Süden, Y oben).
 *   phase, zeile, nach: Abschnitt, Sprechzeile, nach der gedreht wird, und Spielsekunden danach
 *   hud: Anzeige des Spiels mitfilmen, spielt: der Testspieler spielt weiter, die Kamera folgt weich
 *   auf(T): einmal vor dem Dreh, bild(T, t): vor jedem Bild. T steht in aufnahme.mjs. Beide laufen im Browser und sehen nichts von hier draußen.
 */
const liste = {
  ankunft: {
    phase: 'act1.reception', nach: 1, sekunden: 3.6,
    auf: (T) => { T.tuer('glastuer', true); T.call('empfang_sonne', 'setTalk', true); T.call('bau_empfang_decke', 'setTalk', true); },
    bild: (T, t) => T.ich([[4, 9.6], [4, 6.2], [3.9, 3.9]], [[4, 1.5, 0], [3.2, 1.5, 0.6], [1.2, 1.5, 1.6]], t / 3.8),
  },
  kabine: {
    phase: 'act1.booth', zeile: 'A1_STI_S2', nach: 1.2, sekunden: 4.4, hud: true,
    auf: (T) => T.cue('lamp.on:booth1'),
    bild: (T, t) => { T.ich([[1.25, -7.9], [0.95, -7.35]], [[0.2, 1.4, -6.3], [0.2, 1.46, -6.3]], T.soft(T.clamp(t / 4.4))); T.g.input.down[t % 1.7 < 1.1 ? 'add' : 'delete']('KeyV'); },
  },
  auge: {
    phase: 'act1.light', nach: 1, sekunden: 3.2,
    auf: (T) => T.fahrt({ path: [[11.2, 1.35, -7.5]], look: [9.3, 1.32, -7.5], fov: 36, room: 'lichtstudio' }),
    bild: (T, t) => { const u = T.soft(T.clamp(t / 3.4)); T.fahrt({ path: [T.mix(11.2, 10.2, u), T.mix(1.35, 1.33, u), -7.5], look: [9.3, 1.32, -7.5], fov: T.mix(36, 24, u), room: 'lichtstudio' }); if (t >= 2 && !T.blitz) { T.blitz = true; T.call('light.camera', 'blitz'); } },
  },
  spiegel: {
    phase: 'act1.mirror', zeile: 'A1_ABG_04', nach: 0.5, sekunden: 6.8, hud: true,
    bild: (T, t) => { const d = T.g.input.down; d[t > 0.8 && t < 2.6 ? 'add' : 'delete']('Comma'); d[t > 3.4 && t < 5.2 ? 'add' : 'delete']('Period'); T.g.player.yaw = 0; T.g.player.pitch = -0.02; },
  },
  aehnlich: {
    phase: 'act1.mirror', zeile: 'A1_ABG_06', nach: 1.5, sekunden: 9.2,
    auf: (T) => T.g.input.down.add('KeyN'),
    bild: (T, t) => {
      const u = T.soft(T.clamp(t / 5.5)), v = T.clamp((t - 5.5) / 3.6);
      T.fahrt({ path: [T.mix(3.32, 3.3, u), T.mix(1.3, 1.5, u), T.mix(-21.9, -23.0, u) - 0.5 * v], look: [3.3, 1.45, -27], fov: T.mix(50, 34, u) - 8 * v, room: 'abgleich' });
      if (t >= 5.5 && !T.aus) { T.aus = true; T.licht('abgleich', false); T.licht('abgleich_spiegel', false); T.cue('decay:0.5'); }
      T.lid = T.soft(T.clamp((t - 8.1) / 0.9));
    },
  },
  lager: {
    phase: 'act1.waiting', nach: 1, sekunden: 6,
    auf: (T) => { T.cue('ambient:0.8'); T.cue('decay:0.3'); T.licht('rohlingslager', false); T.gaeste = [...T.stage.world.room('rohlingslager').props].filter(([id]) => id.startsWith('lager_r_')).map(([, p]) => p.api); },
    bild: (T, t) => { const u = t / 6; T.fahrt({ path: [T.mix(6.7, 7.1, u), 1.55, T.mix(-11.6, -12.1, u)], look: [11, 1.52, -15], fov: T.mix(46, 38, u), room: 'rohlingslager' }); if (t >= 3.9 && !T.an) { T.an = true; for (const r of T.gaeste) r.lookAt?.(7.1, -12.1, 85); T.licht('rohlingslager', true); } },
  },
  blind: {
    phase: 'act2.blind1', zeile: 'A2_BLI_03', nach: 0.3, sekunden: 4, hud: true, spielt: true, // Der Rohling kommt von der Seite und bleibt vor dem Gesicht stehen
    bild: (T, t) => { T.lid = T.mix(0.35, 0.8, T.soft(T.clamp(t / 0.7))); T.g.input.down.add('KeyC'); },
  },
  aufnahme: {
    phase: 'act2.listen1', zeile: 'A2_SON_04', nach: 1.5, sekunden: 4, hud: true,
    bild: (T, t) => T.ich([[4.3, -4.6], [4.3, -6.2]], [4.3, 1.5, -18], t / 4),
  },
  saal: {
    phase: 'act3.show', zeile: 'A3_SHW_03', nach: 1, sekunden: 3.6,
    bild: (T, t) => T.ich([[-8.6, -6.9], [-8.6, -5.9]], [-8.6, 1.35, -1], t / 3.6),
  },
  schnitt: { phase: 'act3.cutting', zeile: 'A3_SCH_05', nach: 1, sekunden: 3, spielt: true, hud: true },
  schlaf: {
    phase: 'act3.dorm', zeile: 'A3_SCL_02', nach: 2, sekunden: 3,
    bild: (T, t) => T.ich([[26.2, -9.0], [26.4, -7.8]], [[26.6, -1.9, -2.5], [26.6, -2.0, -2.5]], t / 3),
  },
  blick: {
    phase: 'act3.dontlook', zeile: 'A3_SIE_02', nach: 11, sekunden: 3, hud: true,
    bild: (T, t) => { T.cue('eye.open'); T.ich([[4.3, -9], [4.3, -10.4]], [4.3, 1.9, -18.2], t / 3); },
  },
  kessel: { phase: 'act3.boiler', nach: 6, sekunden: 2.4, bild: (T, t) => T.ich([[16.2, -8.4], [16.6, -7.7]], [[19.4, -1.3, -4.6], [19.4, -1.4, -4.6]], t / 2.4) },
  tuer: {
    phase: 'act4.margit', nach: 2, sekunden: 2.4, auf: (T) => T.licht('empfang', true), bild: (T, t) => T.ich([[4.2, 0.9], [4.1, 1.9]], [4, 1.5, 6], t / 2.4),
  },
  schleuse: { phase: 'act3.smilegate', zeile: 'A3_LAE_04', nach: 20, sekunden: 4.2, hud: true, spielt: true },
  gegenueber: {
    phase: 'act4.margit', nach: 1, sekunden: 3,
    auf: (T) => { T.put('st_ich', 'sonnengang', 4.3, -9, 0, { color: 'paper' }); T.call('st_ich', 'setPose', 'gerade'); T.licht('sonnengang', true); },
    bild: (T, t) => { T.fahrt({ path: [4.3, 1.62, T.mix(-6.6, -7.9, T.soft(T.clamp(t / 3)))], look: [4.3, 1.6, -9], fov: T.mix(44, 34, t / 3), room: 'sonnengang' }); T.call('st_ich', 'setHead', 0, 0, 24 * T.clamp((t - 0.9) / 1.2)); if (t > 1.9) T.call('st_ich', 'setFace', 'offen'); },
  },
  vater: {
    phase: 'act4.archive', nach: 10, sekunden: 4,
    bild: (T, t) => T.fahrt({ path: [T.mix(-5.5, -5.7, t / 4), T.mix(-1.2, -1.35, t / 4), T.mix(-24.0, -24.4, t / 4)], look: [-6.2, -1.2, -26.6], fov: 56, room: 'archiv' }),
  },
  telefon: { phase: 'act2.phone', zeile: 'A2_TEL_06', nach: 1, sekunden: 3, spielt: true, hud: true },
  foto: { phase: 'act2.darkroom', nach: 33, sekunden: 3, spielt: true, hud: true },
  // Trailer: die Kopie im dunklen Gang. Erst nichts, dann geht die Taschenlampe an.
  nachsprechen: {
    phase: 'act4.margit', nach: 1, sekunden: 3,
    auf: (T) => { T.licht('sonnengang', false); T.lampe(false); T.put('st_ich', 'sonnengang', 4.3, -9.2, 0, { color: 'paper' }); T.call('st_ich', 'setPose', 'gerade'); },
    bild: (T, t) => { { const an = t > 0.55 && !(t > 0.72 && t < 0.86); if (T.an !== an) { T.an = an; T.lampe(an); } } T.ich([[4.3, -7.2], [4.3, -8.25]], [4.3, 1.64, -9.2], T.soft(t / 3), { wippen: 0.4 }); T.call('st_ich', 'setHead', 0, 0, 20 * T.soft(T.clamp((t - 0.9) / 1.2))); T.call('st_ich', 'setFace', t > 1.1 ? 'offen' : null); },
  },
  // Alle Gäste stehen nachts vor dem Haus
  nacht: {
    phase: 'act4.margit', nach: 1, sekunden: 3,
    auf: (T) => {
      T.cue('night.outside'); T.stage.weather?.set({ rain: 0.6, cloud: 1, storm: 0 }, { instant: true });
      for (let i = 0; i < 11; i++) { T.put(`st_v${i}`, 'vorplatz', 4 + (i - 5) * 1.05, 10.2 + (i % 2) * 0.5, 0, { zustand: 'leer' }); T.call(`st_v${i}`, 'setPose', 'gerade'); }
    },
    bild: (T, t) => { const u = t / 3; T.fahrt({ path: [T.mix(4.6, 4.2, u), T.mix(2.3, 1.7, u), T.mix(19.5, 16.2, u)], look: [4, 1.7, 8], fov: 48, room: 'vorplatz' }); },
  },
  // Der Pförtner rennt durch den Gang, hinter ihm geht das Licht aus
  verfolger: {
    phase: 'act4.margit', nach: 1, sekunden: 3,
    auf: (T) => { T.cue('decay:0.8'); T.licht('sonnengang', true); T.put('st_jagd', 'sonnengang', 4.3, -17, 0, { wer: 'pfoertner' }); T.call('st_jagd', 'setGang', 'rennen'); T.call('st_jagd', 'setPose', 'packen'); },
    bild: (T, t) => {
      const z = -17 + 5.6 * t; T.gehe('st_jagd', 4.3 + 0.12 * Math.sin(t * 6), z); if (t > 1.4) T.call('st_jagd', 'setFace', 'schrei');
      const n = [5, 4, 3, 2, 1, 0][Math.min(5, Math.floor(t / 0.42))]; if (T.n !== n) { T.n = n; T.lampe1('sonnengang', n, false, { fade: 0.05 }); }
      const d = Math.max(1.0, 6.2 - 2.3 * t); T.fahrt({ path: [4.3 + 0.05 * Math.sin(t * 13), 1.5 + 0.05 * Math.sin(t * 19), Math.min(-0.6, z + d)], look: [4.3, 1.45, z], fov: 62, room: 'sonnengang' });
    },
  },
  // Der Kameramann kommt an der Decke näher
  decke: {
    phase: 'act4.margit', nach: 1, sekunden: 2.5,
    auf: (T) => { T.cue('decay:0.8'); T.licht('sonnengang', false); T.lampe(true); T.put('st_decke', 'sonnengang', 4.3, -14, 0, { wer: 'kameramann' }); T.call('st_decke', 'setGang', 'kriechen'); T.call('st_decke', 'setPose', 'kriechen'); T.call('st_decke', 'setHang', 2.75); },
    bild: (T, t) => { const z = -12.2 + 1.9 * t; T.gehe('st_decke', 4.3, z); T.ich([[4.3, -6.5], [4.3, -5.9]], [4.3, 2.1, z], t / 2.5); if (t > 1.2) T.call('st_decke', 'setFace', 'schrei'); },
  },
  // Das Licht setzt aus, und jedes Mal stehen sie näher
  naeher: {
    phase: 'act4.margit', nach: 1, sekunden: 2.5,
    auf: (T) => { T.cue('decay:0.8'); for (let i = 0; i < 9; i++) { T.put(`st_n${i}`, 'sonnengang', 3.3 + (i % 3) * 1.0, -15 - Math.floor(i / 3), 0, { zustand: 'leer' }); T.call(`st_n${i}`, 'setPose', 'gerade'); } },
    bild: (T, t) => {
      const k = Math.floor(t / 0.5), an = t % 0.5 < 0.34; if (T.an !== an) { T.an = an; T.licht('sonnengang', an); }
      if (T.k !== k) { T.k = k; for (let i = 0; i < 9; i++) T.gehe(`st_n${i}`, 3.35 + (i % 3) * 0.95 + 0.1 * Math.sin(i * 7 + k), [-15, -13, -11, -9.4, -8.2][Math.min(4, k)] - Math.floor(i / 3) * 0.95 + 0.15 * Math.sin(i * 5)); }
      T.fahrt({ path: [4.3, 1.6, -6.4 + 0.1 * t], look: [4.3, 1.55, -14], fov: 52, room: 'sonnengang' });
    },
  },
  // Wachskammer: Die Münder rufen zurück
  muender: {
    phase: 'act4.echo', nach: 2, sekunden: 2.5,
    auf: (T) => T.call('hall_anlage', 'run', true),
    bild: (T, t) => {
      const n = Math.floor(t / 0.45); if (T.n !== n) { T.n = n; if (n < 4) T.call('hall_kammer', 'welle', -23.6, -29, 0.5, 1); }
      const u = t / 2.5; T.fahrt({ path: [T.mix(-23.2, -24.6, u), -1.5, T.mix(-28.2, -28.6, u)], look: [-26.4, -1.4, -29.1], fov: 62, room: 'hallraum' });
    },
  },
  nachhall: {
    phase: 'act4.echo', nach: 2, sekunden: 2.5,
    auf: (T) => { T.put('st_nachhall', 'hallraum', -23.9, -29, 30, { type: 'nachhall' }); T.call('hall_kammer', 'welle', -23.6, -29, 1, 2); },
    bild: (T, t) => { if (t > 0.3 && !T.ruf) { T.ruf = true; T.call('st_nachhall', 'rufe', 1); T.call('hall_kammer', 'welle', -23.6, -29, 1, 2); } T.fahrt({ path: [T.mix(-22.5, -22.8, t / 2.5), -1.45, T.mix(-26.4, -27.0, t / 2.5)], look: [-23.9, -1.6, -29], fov: 52, room: 'hallraum' }); },
  },
  // Die Regale fahren zusammen, am Ende dreht jemand am Rad
  regale: {
    phase: 'act4.archive', nach: 2, sekunden: 2.5,
    auf: (T) => { T.lampe(true); T.call('archiv_rollregale', 'roll', 1, 0); T.licht('archiv', true); T.put('st_rad', 'archiv', -9.0, -30.2, 90, { color: 'paper' }); T.call('st_rad', 'setPose', 'gerade'); },
    bild: (T, t) => { if (!T.los) { T.los = true; T.call('archiv_rollregale', 'roll', 0.35, 3); } T.ich([[-4.0, -30.2], [-6.6, -29.95]], [-9.2, -1.45, -30.2], t / 2.5); },
  },
  // Inventur: Bei jeder Zahl geht über einer anderen Reihe das Licht an, bei der vierten sehen alle her
  inventur: {
    phase: 'act3.blackout', nach: 1, sekunden: 13,
    auf: (T) => { T.cue('ambient:0.9'); T.cue('decay:0.7'); T.licht('rohlingslager', false); T.gaeste = [...T.stage.world.room('rohlingslager').props].filter(([id]) => id.startsWith('lager_r_')).map(([, p]) => p.api); },
    bild: (T, t) => {
      const plan = [[0.2, 0, 1.6], [3.4, 1, 1.6], [6.6, 2, 2.0], [10.2, 3, 3]], u = T.soft(t / 13);
      for (const [ab, i, d] of plan) { const an = t >= ab && t < ab + d; if (T[`l${i}`] !== an) { T[`l${i}`] = an; T.lampe1('rohlingslager', i, an, { fade: an ? 0.03 : 0.2 }); } }
      if (t >= 9 && !T.her) { T.her = true; for (const r of T.gaeste) r.lookAt?.(7.3, -12.0, 100); }
      T.fahrt({ path: [T.mix(6.7, 7.3, u), 1.55, T.mix(-11.7, -12.0, u)], look: [11, 1.45, -15], fov: T.mix(58, 44, u), room: 'rohlingslager' });
    },
  },
  // „Hier.“ Der Blick geht zur Seite, und da steht er
  hier: {
    phase: 'act3.blackout', nach: 1, sekunden: 3,
    auf: (T) => { T.cue('ambient:0.9'); T.cue('decay:0.7'); T.licht('rohlingslager', false); T.lampe(true); T.put('st_ich', 'rohlingslager', 8.2, -12.6, -90, { color: 'paper' }); T.call('st_ich', 'setPose', 'gerade'); },
    bild: (T, t) => {
      const u = T.soft(T.clamp((t - 0.15) / 0.4)), v = T.clamp((t - 2.2) / 0.35);
      T.gehe('st_ich', T.mix(8.2, 7.75, v * v), -12.6); T.ich([7.2, -12.6], [T.mix(7.6, 8.2, u), T.mix(1.5, 1.66, u), T.mix(-16, -12.6, u)], 0, { wippen: 0 });
      T.call('st_ich', 'setHead', 0, 0, 14 * T.clamp((t - 0.7) / 1)); if (t > 0.8) T.call('st_ich', 'setFace', t > 2.2 ? 'schrei' : 'offen');
    },
  },
  // Werbebild: nur für bilder.mjs. `T.bildwinkel` und `T.seite` kommen vom Format.
  plakat: {
    phase: 'act4.margit', nach: 1, sekunden: 1,
    auf: (T) => {
      T.licht('sonnengang', true);
      T.g.render.scene.traverse((o) => { if (o.userData.setText) o.visible = false; }); // Auf Werbebildern darf nur der Titel stehen
      T.put('st_ich', 'sonnengang', 4.3, -9, 0, { color: 'paper' });
      T.call('st_ich', 'setPose', 'gerade');
      for (let i = 0; i < 10; i++) { T.put(`st_g${i}`, 'sonnengang', i % 2 ? 5.35 : 3.25, -10.6 - Math.floor(i / 2) * 1.25, i % 2 ? -35 : 35); T.call(`st_g${i}`, 'setPose', 'gerade'); }
    },
    bild: (T) => {
      const { fov = 34, seite = 0, nah = 1.25, hoch = 1.56 } = T.format ?? {};
      T.fahrt({ path: [4.3 + seite * 0.25, 1.6, -9 + nah], look: [4.3 + seite, hoch, -9.4], fov, room: 'sonnengang' });
      T.call('st_ich', 'setHead', 0, 0, 22); T.call('st_ich', 'setFace', 'offen');
    },
  },
  aquarium: { phase: 'act1.waiting', nach: 3, sekunden: 3, bild: (T, t) => T.ich([[9.2, 4.6], [9.5, 4.0]], [10.8, 1.5, 1.8], t / 3) },
};
export const SZENEN = Object.fromEntries(Object.entries(liste).map(([id, s]) => [id, { id, ...s }]));

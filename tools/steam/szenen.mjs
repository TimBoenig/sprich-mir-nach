/**
 * Szenen für Trailer und Screenshots. Orte in Weltkoordinaten (X Osten, Z Süden, Y oben).
 *   phase, zeile, nach: Abschnitt, Sprechzeile, nach der gedreht wird, und Spielsekunden danach
 *   anlauf: Spielsekunden mit der gestellten Szene vor dem ersten Bild
 *   hell: Bildhelligkeit aus den Einstellungen des Spiels (0.5 bis 1.5)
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
  // Das blasse Andenken steht am Ende des roten Gangs und darf nicht angesehen werden
  blick: {
    hell: 1.3, phase: 'act3.dontlook', zeile: 'A3_SIE_02', nach: 11, sekunden: 3,
    auf: (T) => { T.put('st_blass', 'sonnengang', 4.3, -14.6, 0, { color: 'paper' }); T.call('st_blass', 'setPose', 'gerade'); },
    bild: (T, t) => { T.cue('eye.open'); const u = T.clamp(t / 2); T.fahrt({ path: [4.3, 1.62, T.mix(-9.4, -12.9, u * u)], look: [4.3, 1.62, -14.6], fov: T.mix(46, 40, u), room: 'sonnengang' }); T.call('st_blass', 'setHead', 0, 0, 16 * u); T.call('st_blass', 'setFace', 'offen'); },
  },
  kessel: { phase: 'act3.boiler', nach: 6, sekunden: 2.4, bild: (T, t) => T.ich([[16.2, -8.4], [16.6, -7.7]], [[19.4, -1.3, -4.6], [19.4, -1.4, -4.6]], t / 2.4) },
  tuer: {
    phase: 'act4.margit', nach: 2, sekunden: 2.4, auf: (T) => T.licht('empfang', true), bild: (T, t) => T.ich([[4.2, 0.9], [4.1, 1.9]], [4, 1.5, 6], t / 2.4),
  },
  // In der Schleuse: Jemand lächelt mit, viel zu nah
  schleuse: {
    hell: 1.2, phase: 'act3.smilegate', zeile: 'A3_LAE_04', nach: 20, sekunden: 3,
    auf: (T) => { const p = T.g.player.eyePosition(), f = T.g.player.forward(); T.p = [p.x, p.y, p.z]; T.f = [f.x, f.z]; T.put('st_mit', T.w.currentRoom, p.x + f.x * 1.75, p.z + f.z * 1.75, Math.atan2(-f.x, -f.z) * 57.3, { zustand: 'leer', wer: 'dame' }); T.call('st_mit', 'setPose', 'gerade'); },
    bild: (T, t) => { const u = T.clamp(t / 2), [x, y, z] = T.p, [fx, fz] = T.f; T.fahrt({ path: [x + fx * 0.8 * u, y, z + fz * 0.8 * u], look: [x + fx * 1.75, y - 0.04, z + fz * 1.75], fov: T.mix(56, 44, u), room: T.w.currentRoom }); T.call('st_mit', 'setHead', 0, 0, 24 * u); T.call('st_mit', 'setFace', 'offen'); },
  },
  gegenueber: {
    phase: 'act4.margit', nach: 1, sekunden: 3,
    auf: (T) => { T.put('st_ich', 'sonnengang', 4.3, -9, 0, { color: 'paper' }); T.call('st_ich', 'setPose', 'gerade'); T.licht('sonnengang', true); },
    bild: (T, t) => { T.fahrt({ path: [4.3, 1.62, T.mix(-6.6, -7.9, T.soft(T.clamp(t / 3)))], look: [4.3, 1.6, -9], fov: T.mix(44, 34, t / 3), room: 'sonnengang' }); T.call('st_ich', 'setHead', 0, 0, 24 * T.clamp((t - 0.9) / 1.2)); if (t > 1.9) T.call('st_ich', 'setFace', 'offen'); },
  },
  // Morgenroth in seinem Sessel: Sein Mund spricht die Bänder mit
  vater: {
    hell: 1.3, phase: 'act4.archive', nach: 10, sekunden: 4,
    auf: (T) => { T.lampe1('archiv', 1, true, { level: 0.8 }); T.lampe1('archiv', 3, true, { level: 2 }); T.call('morgenroth', 'wach', true); T.call('morgenroth', 'kopf', -4, -10, 9, 0.1); T.call('morgenroth', 'mitsprechen', true); },
    bild: (T, t) => T.fahrt({ path: [T.mix(-6.75, -6.6, t / 4), T.mix(-1.72, -1.76, t / 4), T.mix(-27.75, -27.45, t / 4)], look: [-6.25, -1.84, -26.68], fov: 40, room: 'archiv' }),
  },
  // Wartezimmer am hellen Morgen: Bei der Nummer drehen sich alle im selben Augenblick um und lächeln
  aufruf: {
    phase: 'act1.waiting', nach: 3, sekunden: 11,
    auf: (T) => {
      for (const n of [3, 4, 5]) T.cue(`actor.hide:gast_wartet_${n}`);
      T.auge = [8.7, 1.5, 0.7];
      T.hoch = innerHeight > innerWidth;
      // Erst sieht jeder irgendwohin, nur nicht her. Hochkant stehen sie enger hintereinander.
      T.leute = (T.hoch
        ? [['vertreter', 10.65, 1.12, 150], ['student', 10.35, 1.96, 30], ['dame', 11.9, 0.8, 70], ['mutter', 11.4, 1.85, 100], ['lehrer', 12.55, 1.65, 60], ['opa', 12.4, 2.3, 20]]
        : [['vertreter', 10.15, 1.85, 150], ['dame', 11.35, 1.15, 70], ['student', 9.2, 3.35, -20], ['mutter', 12.3, 2.0, 40], ['lehrer', 9.75, 4.6, 60], ['opa', 8.75, 4.9, 10]]
      ).map(([wer, x, z, rot], i) => {
        T.put(`st_a${i}`, 'wartezimmer', x, z, rot, { wer, zustand: 'heil', pose: i % 2 ? 'hoeflich' : 'locker' }); return [`st_a${i}`, x, z];
      });
    },
    bild: (T, t) => {
      const [x, y, z] = T.auge, u = t / 11;
      if (t >= (T.hoch ? 5.1 : 0.6) && !T.her) {
        T.her = true;
        for (const [id, px, pz] of T.leute) { const p = T.w.prop(id); p.group.rotation.y = Math.atan2(x - px, z - pz); T.call(id, 'lookAt', x, z, 88); T.call(id, 'setFace', 'laecheln'); }
        for (const n of [1, 2]) { T.call(`gast_wartet_${n}`, 'lookAt', x, z, 88); T.call(`gast_wartet_${n}`, 'setFace', 'laecheln'); }
      }
      T.fahrt({ path: T.hoch ? [x + 0.45 * u, y, z + 0.16 * u] : [x + 0.2 * u, y, z + 0.2 * u], look: T.hoch ? [11.5, 1.3, 1.72] : [11.2, 1.3, 3.6], fov: T.hoch ? 66 : 60, room: 'wartezimmer' });
    },
  },
  telefon: { phase: 'act2.phone', zeile: 'A2_TEL_06', nach: 1, sekunden: 3, spielt: true, hud: true },
  foto: { phase: 'act2.darkroom', nach: 33, sekunden: 3, spielt: true, hud: true },
  // Trailer: die Kopie im dunklen Gang. Erst nichts, dann geht die Taschenlampe an.
  nachsprechen: {
    hell: 1.4, phase: 'act4.margit', nach: 1, sekunden: 3,
    auf: (T) => { T.licht('sonnengang', false); T.lampe(false); T.put('st_ich', 'sonnengang', 4.3, -9.2, 0, { color: 'paper' }); T.call('st_ich', 'setPose', 'gerade'); },
    bild: (T, t) => { { const an = t > 0.55 && !(t > 0.72 && t < 0.86); if (T.an !== an) { T.an = an; T.lampe(an); } } T.ich([[4.3, -7.2], [4.3, -8.25]], [4.3, 1.64, -9.2], T.soft(t / 3), { wippen: 0.4 }); T.call('st_ich', 'setHead', 0, 0, 20 * T.soft(T.clamp((t - 0.9) / 1.2))); T.call('st_ich', 'setFace', t > 1.1 ? 'offen' : null); },
  },
  // Alle Gäste stehen nachts vor dem Haus
  nacht: {
    hell: 1.5, phase: 'act4.margit', nach: 1, sekunden: 3,
    auf: (T) => {
      T.cue('night.outside'); T.stage.weather?.set({ rain: 0.6, cloud: 1, storm: 0 }, { instant: true });
      for (let i = 0; i < 11; i++) { T.put(`st_v${i}`, 'vorplatz', 4 + (i - 5) * 1.05, 10.2 + (i % 2) * 0.5, 0, { zustand: 'leer' }); T.call(`st_v${i}`, 'setPose', 'gerade'); }
    },
    bild: (T, t) => { if (!T.blitz) { T.blitz = true; T.stage.weather?.fire?.(0.02); } const u = t / 3; T.fahrt({ path: [T.mix(3.4, 3.7, u), T.mix(2.4, 1.75, u), T.mix(19.5, 15.4, u)], look: [4, 1.8, 8], fov: 48, room: 'vorplatz' }); },
  },
  // Der Pförtner rennt durch den Gang, hinter ihm geht das Licht aus
  verfolger: {
    hell: 1.4, phase: 'act4.margit', nach: 1, sekunden: 3,
    auf: (T) => { T.cue('decay:0.8'); T.licht('sonnengang', true); T.put('st_jagd', 'sonnengang', 4.3, -17, 0, { wer: 'pfoertner' }); T.call('st_jagd', 'setGang', 'rennen'); T.call('st_jagd', 'setPose', 'packen'); },
    bild: (T, t) => {
      const z = -17 + 5.6 * t; T.gehe('st_jagd', 4.3 + 0.12 * Math.sin(t * 6), z); if (t > 1.4) T.call('st_jagd', 'setFace', 'schrei');
      const n = [5, 4, 3, 2, 1, 0][Math.min(5, Math.floor(t / 0.42))]; if (T.n !== n) { T.n = n; T.lampe1('sonnengang', n, false, { fade: 0.05 }); }
      const d = Math.max(1.0, 6.2 - 2.3 * t); T.fahrt({ path: [4.3 + 0.05 * Math.sin(t * 13), 1.5 + 0.05 * Math.sin(t * 19), Math.min(-0.6, z + d)], look: [4.3, 1.45, z], fov: 62, room: 'sonnengang' });
    },
  },
  // Der Lauscher sucht mit seinen Trichtern, wer da atmet
  lauscher: {
    hell: 1.3, phase: 'act4.margit', nach: 1, sekunden: 2.5,
    auf: (T) => { T.cue('decay:0.8'); T.licht('sonnengang', false); T.lampe1('sonnengang', 3, true); T.lampe(true); T.put('st_horch', 'sonnengang', 4.15, -10.6, 0, { wer: 'lauscher' }); T.call('st_horch', 'setGang', 'schleppen'); },
    bild: (T, t) => { const z = -10.6 + 0.75 * t; T.gehe('st_horch', 4.15, z); T.call('st_horch', 'horche', 4.3, -7); T.fahrt({ path: [4.55, 1.5, T.mix(-7.4, -7.25, t / 2.5)], look: [4.15, 1.62, z], fov: 48, room: 'sonnengang' }); },
  },
  // Der Kameramann kommt an der Decke näher
  decke: {
    hell: 1.45, phase: 'act4.margit', nach: 1, sekunden: 2.5,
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
    auf: (T) => { T.lampe(false); T.call('hall_anlage', 'run', true); T.call('hall_licht', 'set', -24.0, -28.2, 0.55); },
    bild: (T, t) => {
      const n = Math.floor(t / 0.45); if (T.n !== n) { T.n = n; T.call('hall_kammer', 'welle', -23.9, -29, 1.3, n % 2); }
      const u = t / 2.5; T.fahrt({ path: [T.mix(-23.2, -24.6, u), -1.5, T.mix(-28.2, -28.6, u)], look: [-26.4, -1.4, -29.1], fov: 62, room: 'hallraum' });
    },
  },
  // Die Regale fahren zusammen, am Ende dreht jemand am Rad
  regale: {
    hell: 1.5, phase: 'act4.archive', nach: 2, sekunden: 2.5,
    auf: (T) => { T.lampe(true); T.call('archiv_rollregale', 'roll', 1, 0); T.licht('archiv', true); T.put('st_rad', 'archiv', -9.0, -30.2, 90, { color: 'paper' }); T.call('st_rad', 'setPose', 'gerade'); },
    bild: (T, t) => { if (!T.los) { T.los = true; T.call('archiv_rollregale', 'roll', 0.35, 3); } T.ich([[-4.0, -30.2], [-6.6, -29.95]], [-9.2, -1.45, -30.2], t / 2.5); },
  },
  // Inventur: Bei jeder Zahl geht über einer anderen Reihe das Licht an, bei der vierten sehen alle her
  inventur: {
    hell: 1.15, phase: 'act3.blackout', nach: 1, sekunden: 12.4,
    auf: (T) => { T.cue('ambient:0.9'); T.cue('decay:0.7'); T.licht('rohlingslager', false); T.gaeste = [...T.stage.world.room('rohlingslager').props].filter(([id]) => id.startsWith('lager_r_')).map(([, p]) => p.api); },
    bild: (T, t) => {
      const plan = [[3.8, 0, 1.5], [6, 1, 1.5], [8.2, 2, 1.7], [10.8, 3, 1.6]], u = T.soft(t / 12.4);
      for (const [ab, i, d] of plan) { const an = t >= ab && t < ab + d; if (T[`l${i}`] !== an) { T[`l${i}`] = an; T.lampe1('rohlingslager', i, an, { fade: an ? 0.03 : 0.2 }); } }
      if (t >= 9.8 && !T.her) { T.her = true; for (const r of T.gaeste) r.lookAt?.(7.3, -12.0, 100); }
      T.fahrt({ path: [T.mix(6.7, 7.3, u), 1.55, T.mix(-11.7, -12.0, u)], look: [11, 1.45, -15], fov: T.mix(58, 44, u), room: 'rohlingslager' });
    },
  },
  // „Hier.“ Der Blick geht zur Seite, und da steht er
  hier: {
    hell: 1.3, phase: 'act3.blackout', nach: 1, sekunden: 3,
    auf: (T) => { T.cue('ambient:0.9'); T.cue('decay:0.7'); T.licht('rohlingslager', false); T.lampe1('rohlingslager', 2, true, { level: 0.22 }); T.lampe(true); T.put('st_ich', 'rohlingslager', 8.3, -12.6, -90, { color: 'paper' }); T.call('st_ich', 'setPose', 'gerade'); },
    bild: (T, t) => {
      const u = T.soft(T.clamp((t - 0.1) / 0.35)), v = T.soft(T.clamp((t - 0.6) / 2)), a = T.mix(-1.5, 0, u); // Schwenk von Norden nach Osten, dann langsam heran
      const x = T.mix(7.35, 7.72, v), z = -12.6;
      T.ich([7.2, z], [8.3, 1.62, z], 0, { wippen: 0 }); // Spieler und Lampe schauen ihn an, erst dann gehen seine Augen auf
      T.fahrt({ path: [x, 1.62, z], look: [x + Math.cos(a), T.mix(1.5, 1.63, u), z + Math.sin(a)], fov: T.mix(52, 44, v), room: 'rohlingslager' });
      T.call('st_ich', 'setHead', 0, 0, 16 * T.clamp((t - 0.7) / 1.4)); if (t > 0.75) T.call('st_ich', 'setFace', 'offen');
    },
  },
  // Clips (clips.mjs). Hochkant ist das Bild schmal: Figuren mittig und nah.
  // Die Stimme aus dem Dunkeln, dann steht er da
  antwort: {
    anlauf: 5, hell: 1.4, phase: 'act4.margit', nach: 1, sekunden: 5.4,
    auf: (T) => { T.cue('decay:0.8'); T.licht('sonnengang', false); T.lampe(true); T.put('st_ich', 'sonnengang', 4.3, -10, 0, { color: 'paper' }); T.call('st_ich', 'setPose', 'gerade'); },
    bild: (T, t) => {
      const an = t === 0 || t > 1.1 && !(t > 1.3 && t < 1.45) && !(t > 3.1 && t < 3.35); if (T.an !== an) { T.an = an; T.lampe(an); }
      if (t > 3.2 && !T.vor) { T.vor = true; T.put('st_ich', 'sonnengang', 4.3, -9.05, 0, { color: 'paper' }); T.call('st_ich', 'setPose', 'gerade'); } // Im Dunkeln ist er näher gekommen
      const v = T.soft(T.clamp(t / 5.2)); T.ich([4.3, -7.9], [4.3, 1.62, -10], 0, { wippen: 0 });
      T.fahrt({ path: [4.3, 1.6, T.mix(-7.7, -8.05, v)], look: [4.3, 1.6, -10], fov: 46, room: 'sonnengang' });
      T.call('st_ich', 'setHead', 0, 0, 20 * T.clamp((t - 3.4) / 1.4)); T.call('st_ich', 'setFace', t > 3.3 ? 'offen' : null);
    },
  },
  // Er steht am Ende des Gangs und redet mit dir. Bei jedem Flackern ist er näher.
  hinterdir: {
    anlauf: 5, hell: 1.45, phase: 'act4.margit', nach: 1, sekunden: 15.6,
    auf: (T) => { T.cue('decay:0.8'); T.licht('sonnengang', false); T.lampe(true); T.put('st_ich', 'sonnengang', 4.3, -9.9, 0, { color: 'paper' }); T.call('st_ich', 'setPose', 'gerade'); },
    bild: (T, t) => {
      const dunkel = [[5.2, 5.6], [9.3, 10.1], [12.6, 12.8]], an = !dunkel.some(([a, b]) => t >= a && t < b); if (T.an !== an) { T.an = an; T.lampe(an); }
      const k = t < 5.4 ? 0 : t < 9.7 ? 1 : t < 12.7 ? 2 : 3; if (T.k !== k) { T.k = k; T.put('st_ich', 'sonnengang', 4.3, [-9.9, -9.4, -8.75, -8.5][k], 0, { color: 'paper' }); T.call('st_ich', 'setPose', 'gerade'); }
      T.ich([4.3, -7.3], [4.3, 1.62, -10], 0, { wippen: 0 });
      T.fahrt({ path: [4.3 + 0.012 * Math.sin(t * 1.3), 1.62 + 0.01 * Math.sin(t * 1.9), -7.45 - 0.012 * t], look: [4.3, 1.62, -10], fov: 44, room: 'sonnengang' });
      T.call('st_ich', 'setHead', 0, 0, k === 0 ? 0 : k === 1 ? 14 : -18 + 4 * Math.sin(t)); T.call('st_ich', 'setFace', k >= 2 ? 'offen' : null);
    },
  },
  // Augen zu, hören, und wer der falschen Stimme glaubt, macht zu früh auf
  augenzu: {
    anlauf: 5, hell: 1.4, phase: 'act4.margit', nach: 1, sekunden: 15.8,
    auf: (T) => { T.cue('decay:0.8'); T.licht('sonnengang', false); T.lampe1('sonnengang', 3, true); T.lampe(true); T.put('st_zu', 'sonnengang', 4.3, -14.5, 0, { zustand: 'leer', wer: 'dame' }); T.call('st_zu', 'setPose', 'gerade'); },
    bild: (T, t) => {
      T.lid = t < 13.2 ? T.soft(T.clamp((t - 1.6) / 2)) : 0;
      if (t > 6 && !T.vor) { T.vor = true; T.put('st_zu', 'sonnengang', 4.3, -8.3, 0, { zustand: 'leer', wer: 'dame' }); T.call('st_zu', 'setPose', 'gerade'); }
      const v = T.clamp((t - 13.2) / 2.6); T.ich([4.3, -7.2], [4.3, 1.55, -10], 0, { wippen: 0 });
      T.fahrt({ path: [4.3, 1.58, -7.25 - 0.18 * v], look: [4.3, 1.55, -10], fov: 48, room: 'sonnengang' });
      if (T.vor) { T.call('st_zu', 'setHead', 0, 0, 22 * v); T.call('st_zu', 'setFace', 'offen'); }
    },
  },
  // Bei jedem Lidschlag stehen sie näher
  blinzeln: {
    anlauf: 5, hell: 1.15, phase: 'act4.margit', nach: 1, sekunden: 13.6,
    auf: (T) => { T.cue('decay:0.8'); T.licht('sonnengang', true); for (let i = 0; i < 7; i++) { T.put(`st_b${i}`, 'sonnengang', 4.3, -17, 0, { zustand: 'leer' }); T.call(`st_b${i}`, 'setPose', 'gerade'); } },
    bild: (T, t) => {
      const zeiten = [2.75, 5.0, 7.2, 9.2, 10.9, 12.3, 12.95], k = zeiten.filter((z) => t >= z).length;
      T.lid = Math.max(0, ...zeiten.map((z) => 1 - Math.abs(t - z) / 0.12));
      if (T.k !== k) { T.k = k; const vorn = [-17, -14.8, -12.8, -11, -9.6, -8.6, -7.55][Math.min(6, k)]; for (let i = 0; i < 7; i++) { const reihe = Math.ceil(i / 2); T.put(`st_b${i}`, 'sonnengang', 4.3 + (i === 0 ? 0 : (i % 2 ? -1 : 1) * (0.42 + 0.12 * reihe)), vorn - reihe * 0.8, 0, { zustand: 'leer' }); T.call(`st_b${i}`, 'setPose', 'gerade'); T.call(`st_b${i}`, 'setFace', k > 3 ? 'offen' : null); T.call(`st_b${i}`, 'setHead', 0, 0, k > 2 ? 16 * Math.sin(i * 5 + k) : 0); } }
      T.fahrt({ path: [4.3, 1.6, -6.5], look: [4.3, 1.5, -14], fov: 50, room: 'sonnengang' });
    },
  },
  // Der Spieler lächelt allein. Das Licht geht aus, dann lächelt jemand mit.
  laecheln: {
    hell: 1.2, phase: 'act3.smilegate', zeile: 'A3_LAE_04', nach: 20, sekunden: 14.6,
    auf: (T) => { const p = T.g.player.eyePosition(), f = T.g.player.forward(); T.p = [p.x, p.y, p.z]; T.f = [f.x, f.z]; T.raum = T.w.currentRoom; },
    bild: (T, t) => {
      const [x, y, z] = T.p, [fx, fz] = T.f, an = t < 7.9 || t > 8.8; if (T.an !== an) { T.an = an; T.licht(T.raum, an); }
      if (t > 8.3 && !T.da) { T.da = true; T.put('st_mit', T.raum, x + fx * 1.75, z + fz * 1.75, Math.atan2(-fx, -fz) * 57.3, { zustand: 'leer', wer: 'dame' }); T.call('st_mit', 'setPose', 'gerade'); }
      const u = T.clamp(t / 7.9), v = T.soft(T.clamp((t - 8.8) / 5.8)), w = 0.25 * u * (t < 8.3 ? 1 : 0) + (t < 8.3 ? 0 : 0.2 + 0.72 * v);
      T.fahrt({ path: [x + fx * w, y, z + fz * w], look: [x + fx * 3, y - 0.03, z + fz * 3], fov: 50, room: T.raum });
      if (T.da) { T.call('st_mit', 'setHead', 0, 0, 24 * v); T.call('st_mit', 'setFace', 'offen'); }
    },
  },
  // Werbebild: nur für bilder.mjs. `T.bildwinkel` und `T.seite` kommen vom Format.
  plakat: {
    hell: 1.4, phase: 'act4.margit', nach: 1, sekunden: 1,
    auf: (T) => {
      T.cue('decay:0.8'); T.licht('sonnengang', true); T.lampe(false);
      T.g.render.scene.traverse((o) => { if (o.userData.setText) o.visible = false; }); // Auf Werbebildern darf nur der Titel stehen
      T.put('st_ich', 'sonnengang', 4.3, -9, 0, { color: 'paper' });
      T.call('st_ich', 'setPose', 'gerade');
      for (let i = 0; i < 10; i++) { T.put(`st_g${i}`, 'sonnengang', i % 2 ? 5.35 : 3.25, -10.6 - Math.floor(i / 2) * 1.25, i % 2 ? -20 : 20, { zustand: 'leer' }); T.call(`st_g${i}`, 'setPose', 'gerade'); T.call(`st_g${i}`, 'setFace', 'offen'); }
      T.ich([4.3, -7.2], [4.3, 1.6, -9], 0, { wippen: 0 }); // Er macht die Augen erst auf, wenn ihn jemand ansieht
    },
    bild: (T) => {
      const { fov = 34, seite = 0, nah = 1.25, hoch = 1.56 } = T.format ?? {};
      T.fahrt({ path: [4.3 + seite * 0.25, 1.6, -9 + nah], look: [4.3 + seite, hoch, -9.4], fov, room: 'sonnengang' });
      T.call('st_ich', 'setHead', 0, 0, 22); T.call('st_ich', 'setFace', 'offen');
    },
  },
  aquarium: { phase: 'act1.waiting', nach: 3, sekunden: 3, bild: (T, t) => T.ich([[9.2, 4.6], [9.5, 4.0]], [10.8, 1.5, 1.8], t / 3) },
};
// Dasselbe Bild im Trailer: mit Schildern und einer kleinen Fahrt
liste.meute = { ...liste.plakat, sekunden: 1.2, bild: (T, t) => { T.fahrt({ path: [4.3, 1.6, -7.3 - 0.35 * t], look: [4.3, 1.58, -9.4], fov: 40, room: 'sonnengang' }); T.call('st_ich', 'setHead', 0, 0, 22); T.call('st_ich', 'setFace', 'offen'); } };
// Inventur hochkant: Das Bild ist schmal, also schwenkt der Blick zu der Reihe, über der das Licht angeht
liste.abzaehlen = {
  ...liste.inventur, sekunden: 14,
  bild: (T, t) => {
    const plan = [[3.8, 0, 1.6, 9.2, -16.6], [6, 1, 1.6, 11, -15], [8.2, 2, 1.8, 10.4, -15.4], [10.8, 3, 3.2, 12, -13.2]], u = T.soft(t / 14);
    T.zx ??= 11; T.zz ??= -15;
    for (const [ab, i, d, x, z] of plan) { const an = t >= ab && t < ab + d; if (T[`l${i}`] !== an) { T[`l${i}`] = an; T.lampe1('rohlingslager', i, an, { fade: an ? 0.03 : 0.2 }); } if (t >= ab - 0.25 && t < ab + d) { T.zx += (x - T.zx) * 0.14; T.zz += (z - T.zz) * 0.14; } }
    if (t >= 9.8 && !T.her) { T.her = true; for (const r of T.gaeste) r.lookAt?.(7.3, -12.0, 100); }
    T.fahrt({ path: [T.mix(6.7, 7.1, u), 1.55, T.mix(-11.7, -12.0, u)], look: [T.zx, 1.45, T.zz], fov: 58, room: 'rohlingslager' });
  },
};
export const SZENEN = Object.fromEntries(Object.entries(liste).map(([id, s]) => [id, { id, ...s }]));

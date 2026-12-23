// Handgriffe für Abschnitte, deren Aufgabe sich nicht allein aus dem Ziel ergibt. true = übernimmt diesen Schritt.
(() => {
  let st = {}, wiredG = null;
  const wire = (g) => {
    wiredG = g; st = { ch: null, loud: false, line: null, use: 0 };
    g.bus.on('phase:change', () => { st.loud = false; st.asked = {}; });
    g.bus.on('story:line', (e) => { if (/^(A|E)\d?_?/.test(e.id) && !e.id.startsWith('extra')) { st.line = e.id; } });
    g.bus.on('story:cue', (e) => {
      const on = e.id === 'prop.on:gang_aufnahme_3';
      if (e.id.startsWith('prop.change:gang') || e.id.startsWith('actor.place:morgen') || (on && e.data?.on)) st.ch = e.id;
      if (e.id.startsWith('prop.reset:gang') || e.id.startsWith('actor.hide:morgen') || (on && !e.data?.on)) st.ch = null;
      if (e.id === 'prop.call:spiegelbild' && e.data?.fn === 'setHead') { // vorgemachte Haltung in act3.reverse
        const [y, p, r] = e.data.args; st.pose = r > 5 ? 'Comma' : r < -5 ? 'Period' : y > 5 ? 'KeyK' : p > 1 ? 'KeyH' : y || p || r ? st.pose : null;
      }
      if (e.id.startsWith('marsch:')) st.march = e.id.slice(7);
      if (e.id === 'prop.call:boiler.furnace' && e.data?.fn === 'setGlow') st.loud = e.data.args[0] === 0.75;
    });
    g.bus.on('story:goal', (e) => { if (!e.clear) st.goalAt = g.time.now; });
    const a = g.services.tryGet('audio');
    if (a) { const play = a.play.bind(a); a.play = (id, o) => { if (id === 'hum.wrong' ) st.ch = 'hum.wrong'; return play(id, o); }; }
  };
  const HANDS = ['KeyN', 'KeyC', 'KeyK', 'KeyV', 'KeyH', 'KeyB'];
  window.__botExtra = (g, goal, api) => {
    if (wiredG !== g) wire(g);
    const ph = g.director.current, now = api.now;
    if (!/^act2\.(foley|darkroom)|^act3\.(calls|light|decoy|mask|slides|reverse|show|boiler|cutting|dorm|plan|regler|home)|^act4\.(memory|return|morning|erase|place|door|echo|corridor)/.test(ph)) return false;
    const only = (o) => { window.__bot.own = true; for (const c of HANDS) api.key(c, !!o[c]); };
    const press = (id) => { // hingehen, ansehen, E
      const it = g.interaction.get(`${ph}:${id}`); if (!it) return false;
      const w = window.__bot.last = api.walk(id, 1.2 + (Math.floor((now - st.goalAt) / 12) % 4) * 0.3);
      if (w !== 'walk' && w !== 'door') { api.key('KeyW', false); api.aim(it.object, Math.floor(now * 5)); if (g.interaction.focusedId === it.id && now - st.use > 1.2) { api.tap('KeyE'); st.use = now; } }
      return true;
    };
    if (ph === 'act4.corridor') { // die Saaltür klemmt: hinlaufen und dreimal dagegenstoßen
      const it = g.interaction.get(`${ph}:klemmt`); if (!it) return false;
      const w = api.walk('door:tuer_saal', 1.1);
      if (w !== 'walk' && w !== 'door') { api.key('KeyW', false); api.aim(it.object, 0); if (now - st.use > 0.35) { api.tap('KeyE'); st.use = now; } }
      return true;
    }
    if (ph === 'act3.calls' && goal?.sense === 'head') { if (/ANR_H\dB$/.test(st.line)) only({ KeyH: Math.floor(now * 2) % 2 }); else only({ KeyK: Math.floor(now * 2) % 2 }); return true; }
    if (ph === 'act3.light') { // auslösen, dann Kopf schütteln (__bot.still: stillhalten)
      if (goal?.rule === 'exposure') { only(window.__bot.still ? {} : { KeyK: Math.floor(now * 2) % 2 }); return true; }
      if (goal?.kind === 'use') { only({}); return press(goal.target); }
      return false;
    }
    if (ph === 'act3.slides') { // blinzeln, wo es verlangt ist; das Nicht-Blinzeln macht der Bot selbst
      if (goal?.sense !== 'blink') return false;
      only({}); if (now - (st.blink || 0) > 1.3) { st.blink = now; api.tap('KeyJ'); } return true;
    }
    if (ph === 'act3.reverse') { // erst nachmachen, dann stillhalten, dann drei eigene Bewegungen
      if (goal?.kind !== 'do' || goal.sense === 'eyes') { for (const c of ['Comma', 'Period']) api.key(c, false); return false; }
      const lead = Math.floor((now - st.goalAt) / 1.2) % 8, own = lead % 2 ? null : ['Comma', 'Period', 'KeyK', 'KeyH'][lead / 2];
      const k = goal.sense !== 'head' ? null : goal.text === st.copyText || !st.copyText ? (st.copyText = goal.text, st.pose) : own;
      const o = k === 'KeyH' ? { KeyH: Math.floor(now * 2) % 2 } : { [k]: 1 };
      only(o); for (const c of ['Comma', 'Period']) api.key(c, k === c); return true;
    }
    if (ph === 'act4.echo') { // Flüstern macht Licht, alle paar Sekunden
      if (goal?.target === 'zone.archive' && window.__bot.echoOff !== false && g.interaction.get('act4.echo:hall.machine')) { only({}); return press('hall.machine'); } // __bot.echoOff = false: Band laufen lassen
      if (goal?.sense !== 'whisper' && !/^hall\.curtain/.test(goal?.target || '')) return false;
      only({ KeyB: now % 4 < 1.4 ? 1 : 0 }); if (goal.target) return press(goal.target); return true;
    }
    if (ph === 'act4.return') { // Im Gleichschritt: dem Schild nach, stehen, wenn alle stehen (__bot.stur: immer weitergehen)
      if (goal?.rule !== 'march') return false;
      only({});
      const m = g.services.get('world').getObject('marsch_haken'); if (!m || !st.march) return false;
      const p = g.player.position, dx = m.position.x - p.x, dz = m.position.z - p.z, far = Math.hypot(dx, dz);
      if (far > 0.05) g.player.yaw = Math.atan2(-dx, -dz); g.player.pitch = 0;
      api.key('KeyW', window.__bot.stur || (st.march !== 'halt' && far > 0.3)); return true;
    }
    if (ph === 'act4.place') { // Monitor ansehen; __bot.turn: umdrehen
      if (goal?.kind === 'do') { only({}); api.key('KeyW', false); g.player.yaw = window.__bot.turn && now - st.goalAt > 12 ? Math.PI : 0; return true; }
      return false;
    }
    if (ph === 'act4.door') { // __bot.letter: Einladung mitnehmen
      if (goal?.target === 'zone.forecourt.door' && window.__bot.letter && !g.flags.get('letter_taken')) { only({}); return press('reception.printer'); }
      return false;
    }
    if (ph === 'act4.erase') { if (goal?.sense === 'cover') { only({ KeyC: 1 }); api.key('KeyW', false); return true; } only({}); if (goal?.kind === 'use') return press(goal.target); return true; }
    if (ph === 'act3.show') { // Kommandos auch ohne eigenes Ziel befolgen
      const m = /^A3_SHW_J(\d)$/.exec(st.line || '');
      const o = {}; if (m) { const k = HANDS[m[1] - 1]; o[k] = k === 'KeyH' ? Math.floor(now * 2) % 2 : 1; }
      if (goal && goal.kind === 'go') return false;
      only(o); return true;
    }
    if (ph === 'act2.darkroom') { // Fotos: hingehen, zielen, Kamera heben und auslösen. Schloss: Pfeiltasten. Danach ein Bild wählen und wiegen.
      const lock = document.querySelector('#photo-lock');
      if (lock) {
        if ((st.tick = (st.tick || 0) + 1) % 2) return true;
        const code = g.flags.get('dark_code'), cells = [...lock.querySelectorAll('.walze')], at = cells.findIndex((c) => c.classList.contains('an')), have = cells.map((c) => c.querySelector('b').textContent).join('');
        const bad = [0, 1, 2, 3].find((i) => have[i] !== code[i]);
        const k = bad === undefined ? 'Enter' : at < bad ? 'ArrowRight' : at > bad ? 'ArrowLeft' : 'ArrowUp';
        for (const type of ['keydown', 'keyup']) window.dispatchEvent(new KeyboardEvent(type, { code: k, key: k })); return true;
      }
      if (goal?.kind !== 'do') { for (const c of ['KeyR', 'KeyA', 'KeyD']) api.key(c, false); return false; } // sonst läuft er nach dem Wiegen seitwärts weiter
      if (g.player.movementLocked) { only({}); const right = Math.floor(now / 0.8) % 2; api.key('KeyD', !!right); api.key('KeyA', !right); return true; }
      api.key('KeyA', false); api.key('KeyD', false);
      const pick = 'dark.photo_' + (window.__bot.fixed || 'margit');
      if (g.interaction.get(`${ph}:${pick}`)) return press(pick);
      const found = String(g.flags.get('dark_found') || '').split(','), spot = goal.target || ['foley.door', 'waiting.aquarium', 'kitchen.calendar', 'reception.phone'].find((_, i) => !found.includes(`dark.${i + 1}`));
      if (!spot) return true;
      const zone = { 'waiting.aquarium': ['wartezimmer', 'zone.waiting'], 'kitchen.calendar': ['teekueche', 'zone.kitchen'], 'reception.phone': ['empfang', 'zone.reception'] }[spot]; // erst in den Raum, sonst bleibt er hinter der Wand stehen
      const w = api.walk(zone && window.__world.roomAt(g.player.position.x, g.player.position.z) !== zone[0] ? zone[1] : spot, 0.9 + (Math.floor((now - st.goalAt) / 15) % 4) * 0.4);
      if (w === 'walk' || w === 'door') { api.key('KeyR', false); return true; }
      api.key('KeyW', false); api.aim(g.services.get('world').getObject(spot), 0); { // Kamera antippen, wenn sie unten ist, dann auslösen
        const up = document.querySelector('#photo-finder.on'); if (now - st.use > (up ? 0.6 : 2.4)) { api.tap(up ? 'KeyE' : 'KeyR'); st.use = now; } }
      return true;
    }
    if (ph === 'act4.memory') { // Bei jedem zweiten Satz sprechen, sonst schweigen
      if (goal?.kind !== 'do') { only({}); return false; }
      st.asked ??= {};
      if (st.asked.at !== st.goalAt) { st.asked.at = st.goalAt; st.asked.n = (st.asked.n || 0) + 1; }
      only({ KeyV: st.asked.n % 2 && now - st.goalAt > 1 }); return true;
    }
    if (ph === 'act3.decoy') { // Band in die Kabine legen, durch die Regie hinaus, im Gang warten, zumachen
      if (goal?.kind !== 'do' || goal.sense) return false;
      const W = window.__world, room = (st.room = W.roomAt(g.player.position.x, g.player.position.z) || st.room), open = (id) => W.door(id).target !== 0;
      const shut = (id) => { api.key('KeyW', false); api.aim(W.door(id).object, Math.floor(now * 5)); if (now - st.use > 1.2 && g.interaction.focusedId === `world:${id}`) { api.tap('KeyE'); st.use = now; } return true; };
      const go = (id, reach) => { const w = api.walk(id, reach); if (w !== 'walk' && w !== 'door') api.key('KeyW', false); return w; };
      if (goal.target === 'diktiergeraet') { // daneben gelegt: wieder aufheben
        if (go(goal.target, 0.8) === 'there') { api.aim(g.services.get('world').getObject(goal.target), Math.floor(now * 5)); if (now - st.use > 1.2 && g.interaction.focusedId === 'act3.decoy:band') { api.tap('KeyE'); st.use = now; } }
        return true;
      }
      if (goal.target) { if (go(goal.target, now - st.goalAt > 12 ? 0.4 : 0.8) === 'there' && now - st.use > 1) { api.tap('KeyQ'); st.use = now; } return true; }
      if (room === 'stimmkabine_1') { go('zone.control', 1); return true; }
      if (room === 'regie') { if (open('tuer_kabine_regie')) return shut('tuer_kabine_regie'); go('zone.hall.back', 1); return true; }
      if (!/\d (von|of) \d/.test(goal.text)) {
        if (!open('tuer_kabine_1')) { // eine Tür muss offen stehen, sonst kommt er nicht hinein
          const k = W.door('tuer_kabine_1').center, q = g.player.position;
          if (Math.hypot(k.x - q.x, k.z - q.z) < 1.6) return shut('tuer_kabine_1'); // E schaltet um
          go('zone.hall.blind', 1); return true;
        }
        go('zone.hall.back', 1); return true;
      }
      const c = W.door('tuer_kabine_1').center, p = g.player.position;
      if (Math.hypot(c.x - p.x, c.z - p.z) < 1.6 && open('tuer_kabine_1')) return shut('tuer_kabine_1');
      go('zone.hall.blind', 1); // führt an der Tür vorbei
      return true;
    }
    if (ph === 'act2.foley') {
      const t = goal?.text || '', m = /(\d)\D+(\d)\D*$/.exec(t);
      if (!goal) return false;
      if (goal.kind === 'do' && !goal.sense) {
        const n = m ? +m[1] : 0; const seq = ['foley.keys', 'foley.stairs', 'foley.gravel', 'foley.thunder', 'foley.door'];
        if (seq[n]) return press(seq[n]);
      }
      if (goal.target === 'foley.script') { const m2 = document.querySelector('#story-mappe.on'); if (m2) return false; const it = g.interaction.get('fund:14'); if (it) { const w = api.walk('foley.script', 1.2); if (w !== 'walk' && w !== 'door') { api.key('KeyW', false); api.aim(it.object, Math.floor(now * 5)); if (g.interaction.focusedId === it.id && now - st.use > 1.5) { api.tap('KeyE'); st.use = now; } } return true; } }
      return false;
    }
    if (ph === 'act3.mask' && goal?.target === 'mask.book') {
      st.heard ??= new Set(); const ms = ['0388', '0402', '0411', '0416', '0415'];
      const all = { A3_MAS_M1: '0388', A3_MAS_M2: '0402', A3_MAS_M3: '0411', A3_MAS_M5: '0416', A3_MAS_M4: '0415' }; if (all[st.line]) st.heard.add(all[st.line]);
      const next = ms.find((x) => !st.heard.has(x)) || '0415'; return press('mask.' + next);
    }
    if (ph === 'act3.boiler') {
      if (goal?.target === 'boiler.reel2') return press('boiler.reel2');
      if (goal?.kind === 'do' && !goal.sense) {
        const v = [1, 2, 3].map((i) => 'boiler.valve' + i).find((x) => { const it = g.interaction.get('act3.boiler:' + x); return it && it.enabled(); });
        if (!v) return false;
        if (st.loud) return press(v); api.walk(v, 1.2); return true;
      }
    }
    if (ph === 'act3.dorm' && goal?.kind === 'go' && goal.target === 'dorm.bed0416') { api.walk('dorm.bed0416', 1.7); return true; }
    if (ph === 'act3.dorm' && goal?.kind === 'use') return press(goal.target);
    if (ph === 'act3.home' && goal?.sense === 'speak') { only({ KeyV: window.__bot.silent ? 0 : 1 }); return true; } // __bot.silent: nicht dazwischenrufen
    if (ph === 'act3.cutting') { if (goal?.sense !== 'speak' || !window.__bot.silent) return false; only({}); return true; } // __bot.silent: das Wort verweigern
    if (ph === 'act3.regler') { // Schieber hörbar herunterfahren, dann bestätigen; __bot.fader: Sekunden mit gedrückter Taste
      if (goal?.kind !== 'do' || goal.sense) { api.key('KeyS', false); return false; }
      const down = now - st.goalAt < (window.__bot.fader ?? 1.2);
      only({}); api.key('KeyW', false); api.key('KeyS', down);
      if (!down && now - st.use > 1.2) { st.use = now; api.tap('KeyE'); }
      return true;
    }
    if ((ph === 'act3.dorm' || ph === 'act3.plan') && goal?.sense === 'head') { only({ KeyH: Math.floor(now * 2) % 2 }); return true; }
    if (ph === 'act4.morning' && goal?.kind === 'go' && !goal.target) {
      if (st.lastGoal !== goal.id) { st.lastGoal = goal.id; st.half = false; }
      const z = g.player.position.z; st.z0 = Math.max(st.z0 ?? -99, z);
      if (st.ch && now - st.goalAt > 3) { api.walk('zone.hall.back', 0.5); if (st.ch === 'hum.wrong') st.clearHum = goal.id; return true; }
      api.walk('zone.hall.end', 0.5); return true;
    }
    if (ph === 'act4.morning' && !goal && st.ch === 'hum.wrong') st.ch = null;
    for (const c of HANDS) if (c === 'KeyH') api.key(c, false);
    return false;
  };
})();

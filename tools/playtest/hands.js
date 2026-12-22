// Handgriffe für Abschnitte, deren Aufgabe sich nicht allein aus dem Ziel ergibt. true = übernimmt diesen Schritt.
(() => {
  let st = {}, wiredG = null;
  const wire = (g) => {
    wiredG = g; st = { ch: null, demo: [], loud: false, line: null, use: 0 };
    g.bus.on('phase:change', () => { st.demo = []; st.loud = false; st.asked = {}; });
    g.bus.on('story:line', (e) => { if (/^(A|E)\d?_?/.test(e.id) && !e.id.startsWith('extra')) { st.line = e.id; if (e.id === 'A2_FOL_03' || e.id === 'A2_FOL_04') st.demo = []; } });
    g.bus.on('story:cue', (e) => {
      const on = e.id === 'prop.on:gang_aufnahme_3';
      if (e.id.startsWith('prop.change:gang') || e.id.startsWith('actor.place:morgen') || (on && e.data?.on)) st.ch = e.id;
      if (e.id.startsWith('prop.reset:gang') || e.id.startsWith('actor.hide:morgen') || (on && !e.data?.on)) st.ch = null;
      if (e.id === 'prop.call:spiegelbild' && e.data?.fn === 'setHead') { // vorgemachte Haltung in act3.reverse
        const [y, p, r] = e.data.args; st.pose = r > 5 ? 'Comma' : r < -5 ? 'Period' : y > 5 ? 'KeyK' : p > 1 ? 'KeyH' : y || p || r ? st.pose : null;
      }
      if (e.id === 'prop.call:boiler.furnace' && e.data?.fn === 'setGlow') st.loud = e.data.args[0] === 0.75;
    });
    g.bus.on('story:goal', (e) => { if (!e.clear) st.goalAt = g.time.now; });
    const a = g.services.tryGet('audio');
    if (a) { const play = a.play.bind(a); a.play = (id, o) => { const m = { keys: 'foley.keys', foley_stairs: 'foley.stairs', foley_gravel: 'foley.gravel', foley_thunder: 'foley.thunder', door_slam: 'foley.door' }[id]; if (m && st.demoOpen) st.demo.push(m); if (id === 'hum.wrong' ) st.ch = 'hum.wrong'; return play(id, o); }; }
  };
  const HANDS = ['KeyN', 'KeyC', 'KeyK', 'KeyV', 'KeyH', 'KeyB'];
  window.__botExtra = (g, goal, api) => {
    if (wiredG !== g) wire(g);
    const ph = g.director.current, now = api.now;
    if (!/^act2\.foley|^act3\.(calls|mask|slides|reverse|show|boiler|dorm)|^act4\.(morning|erase|place|door|echo)/.test(ph)) return false;
    const only = (o) => { window.__bot.own = true; for (const c of HANDS) api.key(c, !!o[c]); };
    const press = (id) => { // hingehen, ansehen, E
      const it = g.interaction.get(`${ph}:${id}`); if (!it) return false;
      const w = window.__bot.last = api.walk(id, 1.2 + (Math.floor((now - st.goalAt) / 12) % 4) * 0.3);
      if (w !== 'walk' && w !== 'door') { api.key('KeyW', false); api.aim(it.object, Math.floor(now * 5)); if (g.interaction.focusedId === it.id && now - st.use > 1.2) { api.tap('KeyE'); st.use = now; } }
      return true;
    };
    if (ph === 'act3.calls' && goal?.sense === 'head') { if (/ANR_H\dB$/.test(st.line)) only({ KeyH: Math.floor(now * 2) % 2 }); else only({ KeyK: Math.floor(now * 2) % 2 }); return true; }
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
    if (ph === 'act2.foley') {
      const t = goal?.text || '', m = /(\d)\D+(\d)\D*$/.exec(t);
      if (!goal) { st.demoOpen = st.line === 'A2_FOL_03' || st.line === 'A2_FOL_04'; return false; }
      st.demoOpen = false; st.re = false;
      if (goal.kind === 'do' && !goal.sense) {
        const n = m ? +m[1] : 0; const seq = m && +m[2] === 3 ? st.demo.slice(0, 3) : ['foley.keys', 'foley.stairs', 'foley.gravel', 'foley.thunder', 'foley.door'];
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
      if (goal?.target === 'boiler.furnace') return press('boiler.reel2');
      if (goal?.kind === 'do' && !goal.sense) {
        const v = [1, 2, 3].map((i) => 'boiler.valve' + i).find((x) => { const it = g.interaction.get('act3.boiler:' + x); return it && it.enabled(); });
        if (!v) return false;
        if (st.loud) return press(v); api.walk(v, 1.2); return true;
      }
    }
    if (ph === 'act3.dorm' && goal?.kind === 'go' && goal.target === 'dorm.bed0416') { api.walk('dorm.bed0416', 1.7); return true; }
    if (ph === 'act3.dorm' && goal?.kind === 'use') return press(goal.target);
    if (ph === 'act3.dorm' && goal?.sense === 'head') { only({ KeyH: Math.floor(now * 2) % 2 }); return true; }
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

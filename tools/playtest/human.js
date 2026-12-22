// Was Menschen tun und der Testspieler sonst nie: nichts, das Falsche, mittendrin gehen, 100 % erreichen. Läuft vor jedem Schritt von bot.js.
//   --mode idle    zu Beginn jedes Ziels 30 s nichts tun
//   --mode wander  zu Beginn jedes Ziels Türen, Fundstücke und fremde Knöpfe benutzen, zwischendurch pausieren
//   --mode full    in jedem Abschnitt einmal 100 % erreichen, danach über das Hauptmenü weiterspielen
//   --mode stay    einmal 100 % erreichen und von dort weiterspielen, wohin das Spiel zurückführt
//   --mode quit    in jedem Abschnitt einmal ins Hauptmenü gehen und weiterspielen
//   --mode die     in jedem Abschnitt einmal vom Rohling erreicht werden
//   --mode look    alle 15 s wegsehen, dem Nachgänger ins Gesicht starren, Lockvogel und Nachgänger je Abschnitt einmal rufen
// __bot.at verschiebt den Zeitpunkt der Störung (Sekunden im Abschnitt, 0 = Zufall). Immer an: checkState meldet, was nach einer Situation hängen geblieben ist.
(() => {
  const B = window.__bot;
  let seed = 7, g, wired = false, lid = 0, black = 0, hit = new Set(), due = 0, dueFor = null, back = null, bad = 0, said = new Set(), toy = null, toyAt = 0, pauseAt = 0, pausedN = 0, gone = 0;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const wire = () => {
    wired = true;
    if (B.resumed) { back = B.resumed; B.quit = 1; B.only = 'nichts'; } // reload.mjs: Seite neu geladen, jetzt „Weiter“
    if (B.seed) seed = B.seed;
    if (B.stay) B.full = 1;
    g.bus.on('horror:event', (e) => { if (e.type === 'eyelid') lid = e.amount; });
    const ui = g.services.get('ui'), fade = ui.fade.bind(ui);
    ui.fade = (to, ...a) => { black = to; return fade(to, ...a); };
  };
  const report = (what) => { const k = g.director.current + ' ' + what; if (said.has(k)) return; said.add(k); B.stuck.push({ phase: g.director.current, state: what, goal: goalText }); };
  let goalText = null;

  /** Bei einem Geh- oder Benutzen-Ziel muss der Spieler sehen, gehen und greifen können. */
  function checkState(goal, goalAt) {
    goalText = goal?.text ?? goal?.target ?? null;
    if (!goal || goal.kind === 'do' || goal.sense || g.time.now - goalAt < 6 || g.time.paused) { bad = 0; return; }
    const p = g.player, wrong = [];
    if (p.movementLocked) wrong.push('Bewegung gesperrt');
    if (p.lookLocked) wrong.push('Blick gesperrt');
    if (p.noclip) wrong.push('geht durch Wände');
    if (!g.input.enabled) wrong.push('Eingabe aus');
    if (lid > 0.05) wrong.push('Lid zu ' + lid);
    if (black > 0.05) wrong.push('Bild schwarz ' + black);
    // Benutzt der Testspieler etwas durch eine Wand, kommt ein Mensch dort nicht hin.
    if (goal.kind === 'use' && /nopath/.test(B.last || '')) {
      const o = g.services.get('world').getObject(goal.target), m = o?.matrixWorld.elements, there = m && window.__world.roomAt(m[12], m[14]);
      if (there && B.room && there !== B.room) wrong.push('Ziel hinter verschlossener Tür: ' + there);
    }
    if (g.completeness.value >= 100) wrong.push('läuft mit 100 % weiter');
    if (document.body.classList.contains('film-on')) wrong.push('Film hängt');
    if (!g.interaction.enabled && !document.querySelector('#photo-finder.on')) wrong.push('Greifen aus');
    const old = [...g.interaction.items.keys()].filter((id) => /^(act\d|ending)\.\w+:/.test(id) && !id.startsWith(g.director.current + ':'));
    if (old.length) wrong.push('alte Knöpfe ' + old.join());
    bad = wrong.length ? bad + 1 : 0;
    if (bad > 40) wrong.forEach(report); // 2 s am Stück
  }

  const story = (id) => /^act[234]\./.test(id || '');
  /** Stört jeden Abschnitt genau einmal und merkt sich, wo es weitergehen soll. */
  function disturb(api) {
    const cur = g.director.current;
    if (dueFor !== cur) { dueFor = cur; due = B.at || 2 + rnd() * 40; }
    if (!story(cur) || hit.has(cur) || g.time.now - api.phaseAt < due || g.time.paused) return false;
    if (B.only && B.only !== cur || B.stay && hit.size) return false;
    hit.add(cur); (B.disturbed ??= []).push(cur + '@' + due.toFixed(0));
    api.release();
    if (B.full) { B.cap = 0; back = cur; g.completeness.frozen = false; g.completeness.give('give.noise', 300); if (g.director.current !== 'ending.b') report('100 % ohne Ende'); }
    else if (B.quit) { back = cur; g.save.data.checkpoint ??= cur; g.save.write(); g.director.goto('boot.title'); }
    else if (B.die) { back = cur; g.save.data.checkpoint ??= cur; /* mitten hinein gesprungen: sonst ginge es an den Anfang des Spiels */ g.killPlayer('cause.reached', 'Test'); }
    return true;
  }

  window.__human = (game, goal, api) => {
    g = game; if (!wired) wire();
    const cur = g.director.current, now = g.time.now;
    checkState(goal, api.goalAt);
    if (B.full || B.quit || B.die) {
      if (back && cur.startsWith('ending')) { // Filme und Abspann überspringen
        if (B.frames % 20 === 0) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', key: ' ' }));
        return false;
      }
      if (cur === 'boot.title') {
        if (!back) return false; // ein richtiges Ende: bot.js hört hier auf
        const b = [...document.querySelectorAll('.screen.on button')].find((x) => /^(Weiter|Continue)/.test(x.textContent.trim()) && x.offsetParent !== null);
        if (b && B.frames % 10 === 0) b.click();
        return true;
      }
      if (back && story(cur)) { // wieder im Spiel
        const from = back; back = null;
        (B.returned ??= []).push(from + '>' + cur);
        if (B.full) B.cap = 60;
        if (cur !== from && B.full && !B.stay) { g.completeness.set(30); if (g.services.get('ui').isMenuOpen()) return false; g.director.goto(from); } // der Rückweg selbst ist geprüft, hier geht es am Störpunkt weiter
        return false;
      }
      return disturb(api);
    }
    if (B.idle) return !!goal && now - api.goalAt < 30 && story(cur) && (api.release(), !g.services.get('ui').isMenuOpen() && !g.time.paused);
    if (B.look) {
      const D = window.__dread, st = D?.state();
      if (!st || !story(cur) || !goal || goal.kind === 'do' || goal.sense || g.player.movementLocked || g.services.get('ui').isMenuOpen()) { if (gone) { gone = 0; api.key('KeyK', false); } return false; }
      if (g.flags.get('nachgaenger_rennt') && !said.has('rennt')) { said.add('rennt'); console.info('[dread] follower:rennt'); }
      if (st.wesen === 'follower' && st.where) {
        const p = g.player.position;
        api.release(); g.player.yaw = Math.atan2(-(st.where.x - p.x), -(st.where.z - p.z)); g.player.pitch = 0;
        return true;
      }
      if (st.wesen === 'lockvogel') { api.release(); if (st.where) g.player.yaw = Math.atan2(-(st.where.x - g.player.position.x), -(st.where.z - g.player.position.z)); return true; }
      for (const id of ['lockvogel', 'follower']) {
        const k = cur + id;
        if (!hit.has(k) && now - api.phaseAt > 8 && !st.wesen && !st.busy && B.frames % 10 === 0 && st.can.includes(id) && D.fire(id)) { hit.add(k); return true; }
      }
      if (now - pauseAt > 15) { pauseAt = now; gone = now + 2.5; }
      if (now < gone) { api.release(); api.key('KeyK', true); return true; }
      if (gone) { gone = 0; api.key('KeyK', false); }
      return false;
    }
    if (B.wander) {
      if (g.time.paused && !pausedN) return false; // ein Fundstück liegt offen: bot.js legt es weg
      if (g.time.paused && pausedN > 0) { if (--pausedN === 0) g.resume(); return true; }
      if (!goal || !story(cur) || goal.kind === 'do' || now - api.goalAt > 14 || g.services.get('ui').isMenuOpen()) { if (toy) { toy = null; api.key('KeyW', false); } return false; }
      if (now - pauseAt > 9) { pauseAt = now; g.pause('test'); pausedN = 12; return true; }
      if (!toy || now - toyAt > 4.5) {
        toyAt = now;
        const p = g.player.position, near = [...g.interaction.items.values()].filter((i) => {
          if (goal.target && i.id.endsWith(':' + goal.target)) return false;
          const m = i.object.matrixWorld.elements; return Math.hypot(m[12] - p.x, m[14] - p.z) < 6;
        });
        toy = near[Math.floor(rnd() * near.length)] ?? null;
      }
      if (!toy) return false;
      const m = toy.object.matrixWorld.elements, p = g.player.position, d = Math.hypot(m[12] - p.x, m[14] - p.z);
      api.aim(toy.object, Math.floor(now * 5)); api.key('KeyW', d > 1);
      if (g.interaction.focusedId === toy.id && B.frames % 14 === 0) { api.tap('KeyE'); ((B.toys ??= {})[toy.id] ??= 0); B.toys[toy.id]++; }
      return true;
    }
    return false;
  };
})();

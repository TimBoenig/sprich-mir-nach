// Testspieler: läuft im Browser vor dem Spiel, treibt die Bildschleife schneller an und spielt nach den Zielen (story:goal). Aufruf über play.mjs.
(() => {
  const rT = window.setTimeout.bind(window), rI = window.setInterval.bind(window);
  window.__realT = rT;
  window.setTimeout = (f, d = 0, ...a) => rT(f, d / 15, ...a);
  window.setInterval = (f, d = 0, ...a) => rI(f, Math.max(4, d / 15), ...a);
  let cbs = [], vt = 1000, id = 0; const STEP = 50;
  window.requestAnimationFrame = (f) => { cbs.push(f); return ++id; };
  const ch = new MessageChannel();
  const B = window.__bot = { log: [], phases: [], stuck: [], assists: [], stop: false, frames: 0, cap: 60, hold: false, lines: [], lowSay: 0 };
  /** Ein Bild weiter (auch von Hand, wenn `hold` gesetzt ist: spuk.mjs). `dt`: Millisekunden je Bild, für Filme (tools/steam). */
  B.step = () => { const l = cbs; cbs = []; vt += B.dt ?? STEP; for (const f of l) { try { f(vt); } catch (e) { console.error('raf', e); } } B.frames++; };
  ch.port1.onmessage = () => { if (!B.stop && !B.hold) { try { before(); if (B.pad) padFrame(); } catch (e) { B.log.push('BOT ' + e.stack); if (B.log.length > 200) B.stop = true; } B.step(); } B.hold ? rT(() => ch.port2.postMessage(0), 20) : ch.port2.postMessage(0); };
  ch.port2.postMessage(0);
  let g, w, wired = false, goal = null, goalAt = 0, eyeOpen = false, smileEyes = false, path = null, pathAt = -9, held = new Set(), useT = 0, menuT = 0, lampOn = false, lastPos = [0, 0], still = 0, phaseAt = 0;
  // --mode pad: dieselben Handgriffe über ein nachgemachtes Gamepad (nur das Mikrofon bleibt auf Tasten).
  const PAD = { KeyE: [0], KeyF: [3], KeyM: [2], KeyR: [6], KeyQ: [13], KeyC: [5], KeyN: [4, 0], KeyJ: [4, 1], KeyG: [4, 2], KeyK: [4, 3], Comma: [4, 14], Period: [4, 15], KeyH: [4, 13], Digit7: [4, 6], Digit8: [4, 11], Digit9: [4, 7], Digit0: [4, 12], KeyW: [], KeyA: [], KeyS: [], KeyD: [] };
  const padHeld = new Set(); let padTaps = new Set(), padLast = new Set();
  const pad = { index: 0, id: 'Testspieler', connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })) };
  const realPads = navigator.getGamepads?.bind(navigator);
  navigator.getGamepads = () => (B.pad ? [pad] : realPads?.() ?? []);
  function padFrame() {
    const taps = new Set([...padTaps].filter((c) => !padLast.has(c))), on = new Set([...padHeld, ...taps].flatMap((c) => PAD[c]));
    pad.buttons.forEach((b, i) => { b.pressed = on.has(i); b.value = +b.pressed; if (b.pressed) (B.padUsed ??= {})[i] = 1; });
    const h = (c) => +padHeld.has(c); pad.axes[0] = h('KeyD') - h('KeyA'); pad.axes[1] = h('KeyS') - h('KeyW');
    padLast = taps; padTaps = new Set();
  }
  const key = (c, on) => { if (B.pad && PAD[c]) { on ? padHeld.add(c) : padHeld.delete(c); return; } const i = g.input; if (on) { if (!i.down.has(c)) i.pressed.add(c); i.down.add(c); held.add(c); } else if (i.down.has(c)) { i.down.delete(c); held.delete(c); } };
  const tap = (c) => { if (B.pad && PAD[c]) { padTaps.add(c); return; } g.input.pressed.add(c); };
  function wire() {
    wired = true;
    Object.defineProperty(g.input, 'locked', { get: () => true, set() {} });
    B.pipe = g.render.pipeline; g.render.setPipeline(() => { g.render.scene.updateMatrixWorld(); });
    if (B.ohneBild) g.render.renderer.render = () => {}; // auch die Kamera im Haus (src/dread/cctv.ts) malt dann nichts, das spart ohne Grafikkarte Minuten
    { const cw = console.warn; console.warn = (...a) => { if (/unknown line/.test(a[0])) B.log.push(a[0] + ' ' + B.phase + ' ' + new Error().stack.split('\n').slice(2, 7).join('<')); cw(...a); }; }
    g.lockPointer = () => {}; g.unlockPointer = () => {};
    const a = g.services.tryGet('audio'); if (a) a.voiceBusy = () => false;
    g.bus.on('phase:change', (e) => { const p = B.phases.at(-1); if (p) p.dur = +(g.time.now - p.t).toFixed(0); B.phases.push({ id: e.to, t: +g.time.now.toFixed(0), c: Math.round(g.completeness.value) }); phaseAt = g.time.now; goal = null; path = null; eyeOpen = smileEyes = false; });
    g.bus.on('story:goal', (e) => { if (e.clear) { if (goal && goal.id === e.id) { goal = null; path = null; } return; } goal = e; goalAt = g.time.now; path = null; useT = 0; smileEyes = false; });
    let fv = []; g.bus.on('world:station', (e) => { if (e.value && e.value.values) B.fuse = [...e.value.values]; });
    if (!g.director.current.startsWith('boot')) { const c = g.director.current; B.w = [c, g.director.get(c).spawn, V().x, V().z]; const sp = g.services.get('world').getSpawn(g.director.get(c).spawn); g.player.teleport(sp.position, sp.yaw); g.director.goto(c); B.w.push(sp.position.x, sp.position.z, V().x, V().z); }
    g.bus.on('story:line', (e) => B.lines.push(e.id));
    g.bus.on('story:cue', (e) => { if (e.id.startsWith('actor.place:flucht_')) B.chaseAt = g.time.now; });
    g.bus.on('game:stuck', (e) => B.log.push(`GAME:STUCK ${e.phase} ${e.error && e.error.stack}`));
    g.bus.on('completeness:change', (e) => { (B.gives ??= {})[e.kind] = (B.gives[e.kind] || 0) + (e.to - e.from); });
    g.bus.onAny && g.bus.onAny((t, p) => { if (t !== 'horror:event') return; const e = p && (p.event || p); if (!e) return; if (e.type === 'eye_sign') eyeOpen = e.open; if (e.type === 'lamp') lampOn = !!e.on; if (e.type === 'line' && e.id === 'smile.eyes') smileEyes = true; if (e.type === 'line' && e.id === 'smile.restart') smileEyes = false; });
  }
  const V = () => g.player.position;
  function targetPos(name) {
    const o = g.services.get('world').getObject(name); if (!o) return null;
    o.updateWorldMatrix(true, true); const m = o.matrixWorld.elements;
    if (!m[12] && !m[14]) { const b = box(o); return { x: (b[0] + b[3]) / 2, y: b[1], z: (b[2] + b[5]) / 2, zone: false, sx: 0, sz: 0 }; } // Türen liegen im Ursprung, ihre Form steht woanders
    return { x: m[12], y: m[13], z: m[14], zone: name.startsWith('zone.'), sx: Math.hypot(m[0], m[1], m[2]), sz: Math.hypot(m[8], m[9], m[10]) };
  }
  // A* over 0.12 m grid, unlocked doors passable
  function plan(t, reach) {
    const R = 0.13, r = 0.285, p = V(), W = window.__world; const boxes = [];
    for (const b of W.colliders()) {
      if (b.enabled === false) continue;
      if (b.owner && b.owner.startsWith('door:')) { const d = W.door(b.owner.slice(5)); if (d && !d.locked) continue; }
      boxes.push(b);
    }
    const H = 1.75, cache = new Map();
    const blocked = (i, j) => { const k = i * 100003 + j; let v = cache.get(k); if (v !== undefined) return v; const x = i * R, z = j * R, y = g.services.get('world').getFloorHeight(x, z); v = false; if (![[0,0],[.25,0],[-.25,0],[0,.25],[0,-.25]].some((q) => W.roomAt(x + q[0], z + q[1]))) v = true; else for (const b of boxes) { if (y + H <= b.minY || y + 0.3 >= b.maxY) continue; const dx = x - Math.max(b.minX, Math.min(x, b.maxX)), dz = z - Math.max(b.minZ, Math.min(z, b.maxZ)); if (dx * dx + dz * dz < r * r) { v = true; break; } } cache.set(k, v); return v; };
    const s = [Math.round(p.x / R), Math.round(p.z / R)];
    const inGoal = (i, j) => { const x = i * R, z = j * R; if (t.zone) return Math.abs(x - t.x) < Math.max(0.1, t.sx / 2 - 0.15) && Math.abs(z - t.z) < Math.max(0.1, t.sz / 2 - 0.15); return Math.hypot(x - t.x, z - t.z) < reach; };
    const h = (i, j) => Math.max(0, Math.hypot(i * R - t.x, j * R - t.z) - (t.zone ? Math.max(t.sx, t.sz) / 2 : reach)) / R;
    const heap = []; const push = (f, n) => { heap.push([f, n]); let c = heap.length - 1; while (c) { const q = (c - 1) >> 1; if (heap[q][0] <= heap[c][0]) break; [heap[q], heap[c]] = [heap[c], heap[q]]; c = q; } };
    const pop = () => { const top = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; let c = 0; for (;;) { let m = c; for (const q of [2 * c + 1, 2 * c + 2]) if (q < heap.length && heap[q][0] < heap[m][0]) m = q; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
    const G = new Map(), P = new Map(), K = (i, j) => i + ',' + j; G.set(K(...s), 0); push(h(...s), s); let n = 0;
    while (heap.length && n++ < 500000) { const [, [i, j]] = pop(); if (inGoal(i, j)) { const out = []; let k = K(i, j); while (k) { const [a, b] = k.split(',').map(Number); out.push([a * R, b * R]); k = P.get(k); } return out.reverse(); }
      const gc = G.get(K(i, j)); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { if (!a && !b) continue; const ni = i + a, nj = j + b; if (blocked(ni, nj) && !(Math.abs(ni - s[0]) < 3 && Math.abs(nj - s[1]) < 3)) continue; if (a && b && (blocked(i + a, j) || blocked(i, j + b))) continue; const c = gc + Math.hypot(a, b), k = K(ni, nj); if (c < (G.get(k) ?? 1e9)) { G.set(k, c); P.set(k, K(i, j)); push(c + 1.4 * h(ni, nj), [ni, nj]); } } }
    B.planInfo = { n, cells: G.size, start: [p.x, p.z], startBlocked: blocked(...s), goal: t, nearest: [...G.keys()].map((k) => k.split(',').map((v) => +(v * R).toFixed(2))).sort((a, b) => Math.hypot(a[0] - t.x, a[1] - t.z) - Math.hypot(b[0] - t.x, b[1] - t.z)).slice(0, 2), around: boxes.filter((b) => b.maxX > p.x - 0.8 && b.minX < p.x + 0.8 && b.maxZ > p.z - 0.8 && b.minZ < p.z + 0.8).map((b) => [b.minX, b.maxX, b.minZ, b.maxZ, b.minY, b.maxY].map((v) => +v.toFixed(2)).join() + ' ' + b.tag + ' ' + b.owner) };
    return null;
  }
  const face = (x, z) => { const p = V(); g.player.yaw = Math.atan2(-(x - p.x), -(z - p.z)); };
  function aim(o, n) { // point at an interactable, try several spots on it
    const e = g.player.eyePosition(); const bb = box(o); const f = [[.5, .5, .5], [.5, .7, .5], [.5, .3, .5], [.3, .5, .3], [.7, .5, .7], [.5, .9, .5], [.3, .5, .7], [.7, .5, .3], [.5, .1, .5]][n % 9];
    const x = bb[0] + (bb[3] - bb[0]) * f[0], y = bb[1] + (bb[4] - bb[1]) * f[1], z = bb[2] + (bb[5] - bb[2]) * f[2];
    g.player.yaw = Math.atan2(-(x - e.x), -(z - e.z)); g.player.pitch = Math.max(-1.45, Math.min(1.45, Math.atan2(y - e.y, Math.hypot(x - e.x, z - e.z))));
  }
  function box(o) { const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9]; o.updateWorldMatrix(true, true); o.traverse((c) => { const ge = c.geometry; if (!ge || c.isPoints || c.isSprite) return; if (!ge.boundingBox) ge.computeBoundingBox(); const q = ge.boundingBox.clone().applyMatrix4(c.matrixWorld); b[0] = Math.min(b[0], q.min.x); b[1] = Math.min(b[1], q.min.y); b[2] = Math.min(b[2], q.min.z); b[3] = Math.max(b[3], q.max.x); b[4] = Math.max(b[4], q.max.y); b[5] = Math.max(b[5], q.max.z); }); if (b[0] > 1e8) { const m = o.matrixWorld.elements; return [m[12], m[13], m[14], m[12], m[13], m[14]]; } return b; }
  function walk(name, reach) {
    const t = targetPos(name); if (!t) return 'missing'; const now = g.time.now, p = V();
    const md = Math.hypot(p.x - lastPos[0], p.z - lastPos[1]); if (md > 0.25) { lastPos = [p.x, p.z]; still = now; }
    if (planKey !== name + reach) { path = null; pathAt = -9; planKey = name + reach; }
    if ((!path && now - pathAt > 3) || (path && now - still > 1.2 && now - pathAt > 1.2) || now - pathAt > 12) { path = plan(t, reach); pathAt = now; }
    // Zwischen Möbel gequetscht (wander): Das Raster ist gröber als die echte Kollision. Wie ein Mensch reihum in alle Richtungen gehen, bis Platz ist.
    if (!path && B.planInfo?.startBlocked && now - pathAt < 2.8) { g.player.yaw = Math.floor(pathAt / 3) * 2.4; key('KeyW', true); return 'frei'; }
    if (!path) { key('KeyW', false); if (B.holdNo && goal && now - goalAt > 8) B.hold = true; return 'nopath'; }
    while (path.length > 1 && Math.hypot(path[0][0] - p.x, path[0][1] - p.z) < 0.22) path.shift();
    const last = path[path.length - 1];
    if (path.length <= 1 && Math.hypot(last[0] - p.x, last[1] - p.z) < 0.2) { key('KeyW', false); return 'there'; }
    // closed door in the way?
    for (const id of (B.doorIds ??= window.__world.passages().map((q) => q.id))) { const d = window.__world.door(id); if (!d || d.locked || !d.collider.enabled) continue; if (Math.hypot(d.center.x - p.x, d.center.z - p.z) < 1.5 && path.slice(0, 16).some((q) => Math.hypot(q[0] - d.center.x, q[1] - d.center.z) < 0.35)) { B.door = id; key('KeyW', false); aim(d.object, Math.floor(now * 4)); if (g.interaction.focusedId === `world:${id}` ) { if (now - useT > 0.6 && !d.target) { tap('KeyE'); useT = now; } } return 'door'; } }
    face(path[Math.min(1, path.length - 1)][0], path[Math.min(1, path.length - 1)][1]); g.player.pitch = 0; key('KeyW', true); return 'walk';
  }
  const inPulse = (on, off) => ((g.time.now - goalAt) % (on + off)) < on;
  let turn = 0, planKey = '';
  const now0 = () => g.time.now;
  B.play = () => before(); // eine Entscheidung des Testspielers, wenn das Bild von Hand weitergestellt wird
  function before() {
    g = window.__game; if (!g || !window.__world || !g.director.current) return; if (!wired) wire();
    B.now = g.time.now; B.phase = g.director.current; B.goal = goal && { text: goal.text, kind: goal.kind, target: goal.target, sense: goal.sense, age: g.time.now - goalAt }; B.pos = [V().x, V().z].map((v) => +v.toFixed(2)); B.room = window.__world.roomAt(V().x, V().z); B.c = g.completeness.value;
    if (B.cap && g.completeness.value > B.cap && !g.completeness.frozen) { B.capped = (B.capped || 0) + g.completeness.value - B.cap; g.completeness.set(B.cap); }
    if (window.__human?.(g, goal, { goalAt, phaseAt, key, tap, aim, walk, held, release: () => { for (const c of [...held]) key(c, false); } })) return; // human.js: Verhalten, das der Testspieler sonst nie zeigt
    if (g.player.view?.close && goal && goal.sense !== 'smile' && now0() - goalAt > 15 && !g.time.paused) { if (B.frames % 20 === 0) tap('KeyE'); return; } // steht noch vor einem Bildschirm (wander): zurück in den Raum
    if (B.phase === 'boot.title' && B.phases.at(-2)?.id.startsWith('ending')) { B.done = true; B.stop = true; return; }
    if (document.querySelector('.screen.on .demo-ende')) { B.done = true; B.stop = true; return; } // letzte Tafel der Demo
    if (B.until && B.phase === B.until) { B.done = true; B.stop = true; return; }
    if (now0() > 4 * 3600) { B.stop = true; }
    // menus
    if (menuT-- <= 0) { menuT = 6;
      const pr = document.querySelector('#story-mappe.on .pruefung [data-notiz]:not(.weg)'); if (pr) { pr.click(); return; }
      const sm = document.querySelector('#story-mappe.on'); if (sm) { (sm.querySelector('.inhalt.dok, .dok') || sm).click(); if (document.querySelector('#story-mappe.on')) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyM', key: 'm' })), window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyM' })); }
      const sc = document.querySelector('.screen.on'); if (sc && (g.time.paused || g.services.get('ui').isMenuOpen())) { sc.querySelectorAll('input[type=checkbox]:not(:checked):not(:disabled)').forEach((c) => c.click()); const b = [...sc.querySelectorAll('button:not(:disabled)')].filter((x) => x.offsetParent !== null); if (b.length) { (B.menus ??= {})[sc.className + ':' + b.map((x) => x.textContent.slice(0, 14)).join('|')] = 1; (b.find((x) => !x.classList.contains('ghost')) || b[0]).click(); } }
      if (g.time.paused && document.querySelector('#egg-tv')) { window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE', key: 'e' })); return; } // das Telespiel läuft, bis man aufhört
      if (!sc && g.time.paused) { B.pausedN = (B.pausedN || 0) + 1; if (B.pausedN % 40 === 0) { B.log.push('paused without menu ' + B.phase + ' ' + [...document.body.children].filter((x) => x.offsetParent !== null || getComputedStyle(x).position === 'fixed').map((x) => x.id || x.className).join(',')); const bt = [...document.querySelectorAll('button')].filter((x) => x.offsetParent !== null); if (bt[0]) bt[0].click(); } }
    }
    const now = g.time.now; let want = {}; B.own = false; const hands = window.__botExtra && window.__botExtra(g, goal, { walk, key, tap, aim, now, inPulse });
    if (!hands) act(want, now); if (B.lazy) want = {};
    if (!(hands && B.own)) for (const c of ['KeyC', 'KeyN', 'KeyK', 'KeyV', 'KeyB', 'KeyL', 'KeyX', 'Comma', 'Digit7', 'Digit8', 'Digit9', 'Digit0']) key(c, !!want[c]);
    key('ShiftLeft', !!goal && goal.kind === 'go' && (goal.rule === 'racks' || g.time.now - (B.chaseAt ?? -9) < 4) && !B.slow); // auf der Flucht und zwischen den Rollregalen rennen; __bot.slow: gehen
    if (!goal || goal.kind === 'do') { if (!want.walk && !hands) key('KeyW', false); }
    // stuck handling
    if (goal && now - goalAt > (goal.sense === 'silent' || /listen|smile|eyes/.test(goal.sense || '') ? 260 : 150)) {
      if (B.holdStuck) { B.hold = true; return; } const rec = { phase: B.phase, goal: goal.text, target: goal.target, kind: goal.kind, sense: goal.sense, pos: B.pos, room: B.room, last: B.last, focus: g.interaction.focusedId, canUse: g.interaction.enabled, view: !!g.player.view, look: [g.player.yaw, g.player.pitch, g.player.eyePosition().y].map((v) => +v.toFixed(2)) }; B.stuck.push(rec); goalAt = now;
      if (goal.target) { const t = targetPos(goal.target); if (t) { g.player.teleport(g.player.position.clone().set(t.x, V().y, t.z)); B.assists.push(B.phase + ':' + goal.target); path = null; } }
      if (B.stuck.length > 8) B.stop = true;
    }
    if (!goal && now - Math.max(phaseAt, B.lastGoal || 0) > (B.phase === 'ending.d' ? 600 : 420)) { B.stuck.push({ phase: B.phase, nogoal: true, lastLine: B.lines.at(-1) }); B.lastGoal = now; if (B.stuck.length > 12) B.stop = true; }
    if (goal) B.lastGoal = now;
  }
  const its0 = (t) => /fuse/.test(t) ? [...g.interaction.items.keys()].filter((i) => /sicher/.test(i)).join() + JSON.stringify(B.fuse) : '';
  const itemAt = (n) => { const o = g.services.get('world').getObject(n); return o && [...g.interaction.items.values()].find((i) => { if (i.id.startsWith('world:') && g.interaction.items.size && !/^act/.test(i.id) && i.prompt === null) return false; let q = i.object; while (q) { if (q === o) return true; q = q.parent; } return false; }); };
  function act(want, now) {
    if (B.blinky && now - (B.lb || 0) > 1.3) { B.lb = now; tap('KeyJ'); }
    if (!goal) return; const s = goal.sense, age = now - goalAt;
    if (eyeOpen) want.KeyK = 1;
    if (goal.kind === 'use') { const it = [...g.interaction.items.values()].find((i) => i.id === `${B.phase}:${goal.target}`) || itemAt(goal.target);
      const st = walk(goal.target, 0.9 + (Math.floor(age / 12) % 4) * 0.3); B.last = 'use:' + st; if (!['walk', 'door', 'frei'].includes(st) && it) { key('KeyW', false); aim(it.object, Math.floor(now * 5)); if (g.interaction.focusedId === it.id) tap('KeyE'); } return; }
    if (goal.kind === 'go') { const st = walk(goal.target, 0.5 + (Math.floor(age / 10) % 4) * 0.5); B.last = 'go:' + st + (st === 'door' ? ':' + B.door + '/' + g.interaction.focusedId : st === 'nopath' ? ':' + window.__world.doors().filter((d) => d.locked).map((d) => d.id).join() : '') + (its0(goal.target));
      if (st === 'there' || st === 'nopath') { const its = [...g.interaction.items.values()].filter((i) => /sicherungen/.test(i.id) && /fuse/.test(goal.target)); if (its.length) { const off = its.filter((q, n) => !(B.fuse && B.fuse[n])); const it = (off.length ? off : its)[Math.floor(now / 9) % (off.length || its.length)]; aim(it.object, Math.floor(now * 5)); if (g.interaction.focusedId === it.id && now - useT > 2.4) { tap('KeyE'); useT = now; } } } return; }
    if (s === 'speak') { if (!lampOn && inPulse(1.6, 0.8)) want.KeyV = 1; }
    else if (s === 'whisper') { if (inPulse(1.6, 0.8)) want.KeyB = 1; }
    else if (s === 'shout') { if (inPulse(1, 1.5)) want.KeyX = 1; }
    else if (s === 'hum') want.KeyL = 1;
    else if (s === 'smile') { want.KeyN = 1; if (smileEyes) want.KeyC = 1; }
    else if (s === 'eyes') { want.KeyC = 1; }
    else if (s === 'noBlink') { if (age > 6) tap('KeyJ'); }
    else if (s === 'head') { if (inPulse(1, 1)) want.Comma = 1; else want.KeyK = 1; }
    else if (s === 'grimace') { const k = ['Digit7', 'Digit8', 'Digit9', 'Digit0'][Math.floor(age / 2) % 4]; if (age % 2 < 1.4) want[k] = 1; }
    else if (!s) { g.player.yaw += 0.04; }
  }
})();

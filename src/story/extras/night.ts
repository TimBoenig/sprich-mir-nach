/**
 * Zwei Horror-Szenen, die sich in bestehende Abschnitte einklinken (docs/horror.md, „Überwachungsbild“ und „Inventur“).
 * - watchMonitor: act2.control. Der Regiemonitor zeigt den Raum von oben. Wo der Spieler steht, steht eine Schlafende.
 * - inventory: act4.return, Rohlingslager. Etwas zählt die Reihe ab, der Spieler steht darin und darf nicht auffallen.
 */
import * as THREE from 'three';
import type { Script } from '../script';
import { tr } from '../../i18n/lang';
import { T } from './text';

const MONITOR = 'regie_monitor';

export async function watchMonitor(s: Script): Promise<void> {
  const { ctx } = s;
  const cctv = ctx.services.tryGet('cctv');
  if (ctx.flags.get('hor_kam') || !cctv) return;
  if (!cctv.start({ monitor: MONITOR, corner: [4.6, 0.35], label: tr('KAM 4 REGIE') })) return;
  ctx.flags.set('hor_kam', true);
  const cam = ctx.sensors.camera;
  /** Steht der Spieler nah genug vor dem Monitor und sieht hin? */
  const watching = (): boolean => {
    const o = s.obj(MONITOR);
    if (!o) return false;
    const to = o.getWorldPosition(new THREE.Vector3()).sub(ctx.player.position).setY(0);
    const f = ctx.player.forward().setY(0);
    return to.length() < 3.4 && f.normalize().angleTo(to.normalize()) < THREE.MathUtils.degToRad(36);
  };
  s.cue('situation.on');
  let watch = 0;
  try {
    s.cue('sfx:static_burst');
    await s.say('HOR_KAM_01');
    const g = s.goal(T('HOR_KAM_Z1'), { kind: 'go', target: MONITOR });
    const came = await s.until(watching, 40);
    s.clearGoal(g);
    if (!came) return;
    watch = s.goal(tr('Behalt den Monitor im Auge'), { kind: 'go', target: MONITOR });
    await s.wait(1.2);
    await s.say('HOR_KAM_02');
    // Beim nächsten Blinzeln (oder nach ein paar Sekunden) steht im Bild noch jemand.
    let blinks = cam.blinkCount;
    const blinked = (): boolean => cam.blinkCount > blinks;
    await s.until(blinked, 3);
    s.cue('torch:off');
    ctx.services.get('audio').duck?.(0.7, 6);
    s.cue('sfx:sub_boom');
    cctv.intruder(2.4);
    await s.wait(2);
    void s.say('HOR_KAM_04', { wait: false }).catch(() => {});
    // Mit jedem Blinzeln und jedem Blick über die Schulter rückt es im Bild näher. Im Raum ist nie jemand.
    for (const d of [1.7, 1.1, 0.6]) {
      blinks = cam.blinkCount;
      let turned = false;
      await s.until(() => { turned ||= !watching(); return blinked() || turned; }, 3.5);
      cctv.intruder(d);
      s.cue('sfx:creak');
      if (turned) await s.until(watching, 6);
      await s.wait(1);
    }
    s.sub('HOR_KAM_S1');
    s.cue('sfx:breath_headphones');
    await s.wait(1.6);
    cctv.lookUp();
    await s.wait(2.2);
    s.cue('sfx:static_burst');
    ctx.services.tryGet('horror')?.scriptedShock?.('ueberwachung', 0.75);
    cctv.empty();
    await s.wait(1.8);
    await s.say('HOR_KAM_05');
  } finally { if (watch) s.clearGoal(watch); cctv.stop(); s.cue('torch:on'); s.cue('situation.off'); }
}

export async function inventory(s: Script): Promise<void> {
  const { ctx } = s;
  const h = ctx.services.tryGet('horror');
  if (ctx.flags.get('hor_inv') || !h?.inventory || !s.obj('zone.blanks.middle')) return;
  await s.reach('zone.blanks', { goal: T('HOR_INV_Z0') });
  s.cue('sfx:gong');
  s.brief('inventory');
  await s.say('HOR_INV_01');
  await s.say('HOR_INV_02');
  await s.reach('zone.blanks.middle', { goal: T('HOR_INV_Z1'), rule: 'inventory' });
  s.ui('HOR_INV_03');
  ctx.player.movementLocked = true;
  let moved = 0;
  try {
    const r = await s.task(T('HOR_INV_Z2'), () => h.inventory!({
      id: 'inventur', arriveAt: 15, duration: 31,
      lines: [
        { at: 3.5, id: 'HOR_INV_05' }, { at: 9, id: 'HOR_INV_06' }, { at: 11.8, id: 'HOR_INV_07' },
        { at: 16, id: 'HOR_INV_08' }, { at: 21, id: 'HOR_INV_09' }, { at: 25, id: 'HOR_INV_10' }, { at: 28, id: 'HOR_INV_11' },
      ],
    }), { kind: 'do', sense: 'eyes', rule: 'inventory', hint: T('HOR_INV_Z2H') });
    moved = r.moved;
  } finally { ctx.player.movementLocked = false; }
  s.check();
  ctx.flags.set('hor_inv', true);
  // Wer für den Spieler geantwortet hat, steht noch neben ihm. Alle anderen haben sich zu ihm gedreht.
  const p = ctx.player.position, f = ctx.player.forward().setY(0).normalize();
  const at = new THREE.Vector3(p.x + f.z * 0.75 + f.x * 0.75, 0, p.z - f.x * 0.75 + f.z * 0.75);
  s.cue('actor.place:inv_antwort', { room: 'rohlingslager', wx: at.x, wz: at.z, face: true, params: { color: 'paper' } });
  const world = ctx.services.tryGet('worldStage')?.world;
  for (const [id, prop] of world?.room('rohlingslager')?.props ?? []) {
    if (id.startsWith('lager_r_')) (prop.api as unknown as { lookAt?(x: number, z: number, limit: number): void }).lookAt?.(p.x, p.z, 100);
  }
  h.scriptedShock?.('inventur', 0.72);
  await s.say(moved > 1 ? 'HOR_INV_13' : 'HOR_INV_12');
  s.cue('actor.hide:inv_antwort');
}

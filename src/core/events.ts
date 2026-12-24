/**
 * Typed event bus. Other modules ADD their own events via declaration merging:
 *
 *   declare module '@core/events' {
 *     interface GameEvents { 'horror:blind-start': { id: string } }
 *   }
 *
 * Naming: '<area>:<what>' (core:, act:, phase:, sensor:, player:, horror:, world:, audio:, ui:, story:).
 */
import type { ActId, FlagValue, SensorKind, SensorLossReason, SensorStatus, Settings } from './types';

export interface GameEvents {
  'game:ready': {};
  'game:pause': { reason: string };
  'game:resume': {};
  /** Ein Story-Abschnitt ist mit einem Fehler abgebrochen und käme allein nicht weiter. */
  'game:stuck': { phase: string; error: unknown };
  /** Wirksame Grafikstufe hat sich geändert (Einstellung oder Automatik). */
  'graphics:quality': { level: import('./quality').QualityLevel };
  /** Die Automatik rechnet das Bild der Szene kleiner, 1 ist voll. */
  'graphics:scale': { scale: number };
  'game:start': { newGame: boolean };
  'act:change': { from: ActId | null; to: ActId };
  'phase:change': { from: string | null; to: string; act: ActId };
  'flag:set': { key: string; value: FlagValue };
  'interact:focus': { id: string | null; prompt: string | null };
  'interact:use': { id: string };
  /** Taste gedrückt, aber nichts im Fadenkreuz. */
  'interact:miss': Record<string, never>;
  /** Zeile für den Technik-Bericht (report.ts). Keine persönlichen Angaben. */
  'report:note': { text: string };
  'sensor:status': { kind: SensorKind; status: SensorStatus };
  /** Debounced: fires once when a sensor becomes unusable (covered cam, muted mic, ...). */
  'sensor:lost': { kind: SensorKind; reason: SensorLossReason };
  'sensor:restored': { kind: SensorKind };
  'sensor:mode': { mode: 'live' | 'mock' };
  /** Camera switched between the real device and the keys (player's choice, failure or recovery). */
  'sensor:camera': { live: boolean; reason: 'choice' | 'failed' | 'unseen' | 'back' };
  /** The camera runs but does not recognise this player well enough: the camera keys now count as well. */
  'sensor:assist': { on: boolean };
  /** Player blinked (camera blinkCount increased). */
  'sensor:blink': { count: number };
  /** Rising edge of a scream/shout. */
  'sensor:scream': { db: number };
  /** Grimace started being held. */
  'sensor:grimace': { id: import('./types').GrimaceId };
  'player:death': { cause: string; explanation: string };
  'player:respawn': { checkpoint: string | null };
  'horror:scare': { id: string; intensity: number };
  'save:written': { slot: string };
  'save:deleted': { slot: number };
  /** Visual decay 0..1 (docs/art.md). Story sets it per act/scene; world/ui/art follow. */
  'decay:set': { value: number; instant?: boolean };
  /** Vollständigkeit changed. kind = give.* key, null for direct set. */
  'completeness:change': { from: number; to: number; kind: string | null };
  /** Crossed 50 / 75 / 90. */
  'completeness:threshold': { threshold: number };
  /** Reached 100 % -> ending B (story handles). */
  'completeness:full': {};
  'settings:change': { settings: Settings };
  /** Player switched between keyboard/mouse and gamepad (button names in texts change). */
  'input:device': { device: 'keyboard' | 'pad' };
  'ui:subtitle': { text: string; duration?: number; speaker?: string };
  /**
   * Woher eine gesprochene Zeile kommt. Die Welt sucht die Quelle (Lautsprecher, Radio, Figur),
   * der Ton spielt dort eine Stimme, die Untertitel zeigen Richtung und Quelle.
   * update: true = dieselbe Zeile, nur neue Richtung (Spieler hat sich gedreht).
   */
  'voice:source': {
    line: string; speaker: string; text: string; seconds: number;
    at: { x: number; y: number; z: number } | null;
    kind: 'speaker' | 'all' | 'radio' | 'figure' | 'tape' | 'phone' | 'none';
    dir: 'front' | 'left' | 'right' | 'behind' | 'here' | null;
    update?: boolean;
  };
  'ui:notice': { text: string; kind?: 'info' | 'warn' | 'system' };
}

export type EventName = keyof GameEvents;
export type Handler<K extends EventName> = (payload: GameEvents[K]) => void;
type AnyHandler = (type: EventName, payload: unknown) => void;

export class EventBus {
  private handlers = new Map<EventName, Set<(p: any) => void>>();
  private anyHandlers = new Set<AnyHandler>();

  on<K extends EventName>(type: K, fn: Handler<K>): () => void {
    let set = this.handlers.get(type);
    if (!set) this.handlers.set(type, (set = new Set()));
    set.add(fn);
    return () => this.off(type, fn);
  }

  once<K extends EventName>(type: K, fn: Handler<K>): () => void {
    const off = this.on(type, (p) => {
      off();
      fn(p);
    });
    return off;
  }

  /** Promise that resolves on the next event of this type (optionally matching a filter). */
  next<K extends EventName>(type: K, filter?: (p: GameEvents[K]) => boolean): Promise<GameEvents[K]> {
    return new Promise((resolve) => {
      const off = this.on(type, (p) => {
        if (filter && !filter(p)) return;
        off();
        resolve(p);
      });
    });
  }

  off<K extends EventName>(type: K, fn: Handler<K>): void {
    this.handlers.get(type)?.delete(fn);
  }

  onAny(fn: AnyHandler): () => void {
    this.anyHandlers.add(fn);
    return () => this.anyHandlers.delete(fn);
  }

  emit<K extends EventName>(type: K, payload: GameEvents[K]): void {
    const set = this.handlers.get(type);
    if (set) {
      for (const fn of [...set]) {
        try {
          fn(payload);
        } catch (err) {
          console.error(`[bus] handler for "${String(type)}" threw`, err);
        }
      }
    }
    for (const fn of this.anyHandlers) fn(type, payload);
  }

  clear(): void {
    this.handlers.clear();
    this.anyHandlers.clear();
  }
}

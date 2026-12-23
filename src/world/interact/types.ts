import type * as THREE from 'three';
import type { WorldEvents } from '../core/events';
import type { LampHandle, LampSpec, WorldStyle } from '../core/styleBridge';
import type { Box } from '../core/collision';
import type { MaterialRef } from '../core/defs';

/** Ein Gegenstand, den man in der Hand tragen kann. */
export interface CarryItem {
  id: string;
  /** Merkmale, auf die Ablagen und Schlösser reagieren, z. B. ['tasse'] oder ['schluessel', 'archiv']. */
  tags: string[];
  name: string;
  object: THREE.Object3D;
}

export interface UseContext {
  world: WorldContext;
  held: CarryItem | null;
}

/** Alles, worauf das Fadenkreuz reagiert. */
export interface Interactable {
  id: string;
  /** Art, z. B. 'door', 'item', 'station:schalter'. Für Töne und Oberfläche. */
  kind: string;
  /** Dieses Objekt (samt Kindern) wird vom Blickstrahl getroffen. */
  object: THREE.Object3D;
  enabled: boolean;
  /** Reichweite in Metern, Standard 2,2. */
  range?: number;
  /** Text für die Einblendung („Öffnen“). null: nicht benutzbar. */
  prompt(ctx: UseContext): string | null;
  use(ctx: UseContext): void;
  /** Wird aufgerufen, solange die Benutzen-Taste gehalten wird. */
  hold?(ctx: UseContext, dt: number): void;
  release?(ctx: UseContext): void;
}

/** Was Requisiten, Türen und Stationen von der Welt sehen. */
export interface WorldContext {
  readonly events: WorldEvents;
  readonly style: WorldStyle;
  mat(ref: MaterialRef): THREE.Material;
  /** Lampe über das Lichtgerüst des Stils anlegen. */
  addLamp(spec: LampSpec): LampHandle;
  readonly playerPosition: { x: number; y: number; z: number };
  /** Kamera des Spielers, für Dinge, die wissen müssen, ob man hinsieht. */
  readonly camera: THREE.PerspectiveCamera;
  /** Der Spieler hat gerade die Augen zu (Webcam). */
  readonly eyesClosed: boolean;
  /** Wie laut der Spieler gerade spricht, 0 bis 1. 0 auch bei Geräuschen, die keine Stimme sind. */
  readonly stimme?: number;
  /** Spieler an einen Platz binden (Stationen) und wieder lösen. */
  pinPlayer(pin: PlayerPin | null, owner?: string): void;
  setRoomLights(roomId: string, on: boolean, by?: 'player' | 'script'): void;
  roomLightsOn(roomId: string): boolean;
  held(): CarryItem | null;
  /** Gegenstand in die Hand nehmen bzw. aus der Hand an ein Objekt übergeben. */
  takeItem(item: CarryItem): boolean;
  releaseItem(): CarryItem | null;
  addCollider(box: Box): void;
  removeCollider(box: Box): void;
  addInteractable(i: Interactable): void;
  removeInteractable(id: string): void;
  /** Objekt aus seinem Raum lösen, damit es einen Umbau des Raums überlebt. */
  detach(propId: string): void;
  playerTouches(box: Box): boolean;
}

export interface PlayerPin {
  x: number; z: number;
  eyeHeight?: number;
  /** Blickziel in Weltkoordinaten. */
  lookAt?: { x: number; y: number; z: number };
  /** Wie weit man sich vom Blickziel wegdrehen darf (Grad). Ohne Angabe: frei umsehen. */
  lookLimit?: number;
}

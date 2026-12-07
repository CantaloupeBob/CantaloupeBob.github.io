import { Vector3 } from "three";

/**
 * DOM markers register here with their world-space anchor; the in-canvas
 * projector writes their screen position every frame without React renders.
 */
export interface MarkerEntry {
  el: HTMLElement;
  pos: Vector3;
}

export const markerRegistry = new Map<string, MarkerEntry>();

import { Vector3 } from "three";
import {
  CAMERA,
  CITY_X0,
  CITY_X1,
  CITY_Z0,
  CITY_Z1,
} from "./config";
import type { CameraFocus } from "./locations";

// ─── Camera state ────────────────────────────────────────────────────────────

export interface CamState {
  tx: number;
  ty: number;
  tz: number;
  /** Pixels per world unit (orthographic zoom). */
  zoom: number;
  az: number;
  el: number;
  /** Screen-space shift (px) so the focus clears the content panel. */
  offX: number;
  offY: number;
}

/** The live, base camera state (before ambient sway is applied). */
export const cam: CamState = {
  tx: 0,
  ty: 0,
  tz: 0,
  zoom: 6,
  az: CAMERA.introAzimuth,
  el: CAMERA.introElevation,
  offX: 0,
  offY: 0,
};

const UP = new Vector3(0, 1, 0);

export function basis(az: number, el: number) {
  const dir = new Vector3(
    Math.sin(az) * Math.cos(el),
    Math.sin(el),
    Math.cos(az) * Math.cos(el),
  );
  const forward = dir.clone().negate();
  const right = new Vector3().crossVectors(forward, UP).normalize();
  const up = new Vector3().crossVectors(right, forward).normalize();
  return { dir, right, up };
}

// ─── Panel layout (mirrors the CSS in ui/Panel.css) ──────────────────────────

export const SIDE_PANEL_MIN_WIDTH = 860;

export function panelLayout(w: number, h: number) {
  const side = w >= SIDE_PANEL_MIN_WIDTH;
  const panelW = side ? Math.min(480, w * 0.42) + 32 : 0;
  const sheetH = side ? 0 : Math.round(h * 0.56);
  return { side, panelW, sheetH };
}

// ─── Framing ─────────────────────────────────────────────────────────────────

const OVERVIEW_BOUNDS = {
  x0: CITY_X0 - 2,
  x1: CITY_X1 + 2,
  z0: CITY_Z0 - 12,
  z1: CITY_Z1 + 6,
  y0: 0,
  y1: 13,
};

function projectedBounds(az: number, el: number) {
  const { right, up } = basis(az, el);
  const b = OVERVIEW_BOUNDS;
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  const p = new Vector3();
  for (const x of [b.x0, b.x1])
    for (const y of [b.y0, b.y1])
      for (const z of [b.z0, b.z1]) {
        p.set(x, y, z);
        const sx = p.dot(right);
        const sy = p.dot(up);
        minX = Math.min(minX, sx);
        maxX = Math.max(maxX, sx);
        minY = Math.min(minY, sy);
        maxY = Math.max(maxY, sy);
      }
  return { minX, maxX, minY, maxY, right, up };
}

/** Zoom that frames the whole city in a w×h viewport. */
export function fitZoom(w: number, h: number, az = CAMERA.azimuth, el = CAMERA.elevation) {
  const b = projectedBounds(az, el);
  const fill = w / h < 1 ? 1.3 : 0.98;
  return Math.min(w / (b.maxX - b.minX), h / (b.maxY - b.minY)) * fill;
}

export function overviewState(w: number, h: number): CamState {
  const az = CAMERA.azimuth;
  const el = CAMERA.elevation;
  const b = projectedBounds(az, el);
  const c = b.right
    .clone()
    .multiplyScalar((b.minX + b.maxX) / 2)
    .addScaledVector(b.up, (b.minY + b.maxY) / 2);
  return { tx: c.x, ty: c.y, tz: c.z, zoom: fitZoom(w, h), az, el, offX: 0, offY: 0 };
}

export function introState(w: number, h: number): CamState {
  const o = overviewState(w, h);
  return { ...o, zoom: o.zoom * 0.62, az: CAMERA.introAzimuth, el: CAMERA.introElevation };
}

export function focusState(f: CameraFocus, w: number, h: number): CamState {
  const { side, panelW, sheetH } = panelLayout(w, h);
  // Leave room for the top HUD buttons when the sheet covers the bottom.
  const topPad = side ? 0 : 64;
  const availW = w - panelW;
  const availH = h - sheetH - topPad;
  const zoom = Math.min(
    Math.min(availW, availH * 1.15) / f.span,
    fitZoom(w, h) * CAMERA.maxZoomFactor,
  );
  return {
    tx: f.focus[0],
    ty: f.focus[1],
    tz: f.focus[2],
    zoom,
    az: CAMERA.azimuth + f.azOffset,
    el: f.elevation,
    offX: side ? panelW / 2 : 0,
    offY: side ? 0 : (topPad - sheetH) / 2,
  };
}

// ─── Controller ──────────────────────────────────────────────────────────────
// Registered by <CameraRig/> inside the canvas so UI code outside the canvas
// can request camera moves.

export interface FlyOptions {
  duration?: number;
  ease?: string;
  /** Fraction of the flight after which `onArrive` fires. */
  arriveAt?: number;
  onArrive?: () => void;
}

export interface CameraController {
  ready: boolean;
  flyTo: (to: CamState, opts?: FlyOptions) => void;
  jump: (to: CamState) => void;
  isFlying: () => boolean;
}

export const cameraController: CameraController = {
  ready: false,
  flyTo: () => {},
  jump: () => {},
  isFlying: () => false,
};

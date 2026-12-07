import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BoxGeometry,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  EdgesGeometry,
  IcosahedronGeometry,
} from "three";
import {
  makeLineMaterial,
  makeSolidMaterial,
  rawColor,
  type LineMaterial,
  type SolidMaterial,
} from "./materials";

// ─── Cached geometry ─────────────────────────────────────────────────────────
// Landmarks reuse a handful of primitive shapes; each is built once together
// with its edge outline.

export interface Shape {
  geo: BufferGeometry;
  edges: BufferGeometry;
}

const cache = new Map<string, Shape>();

function cached(key: string, make: () => BufferGeometry, threshold = 20): Shape {
  let s = cache.get(key);
  if (!s) {
    const geo = make();
    s = { geo, edges: new EdgesGeometry(geo, threshold) };
    cache.set(key, s);
  }
  return s;
}

/** Box with its base sitting on y = 0. */
export const box = (w: number, h: number, d: number) =>
  cached(`box:${w}:${h}:${d}`, () => new BoxGeometry(w, h, d).translate(0, h / 2, 0));

export const cylinder = (rTop: number, rBottom: number, h: number, seg = 24) =>
  cached(
    `cyl:${rTop}:${rBottom}:${h}:${seg}`,
    () => new CylinderGeometry(rTop, rBottom, h, seg).translate(0, h / 2, 0),
    30,
  );

export const crown = () =>
  cached("crown", () => new IcosahedronGeometry(1, 0), 1);

export const pyramid = (r: number, h: number) =>
  cached(`pyr:${r}:${h}`, () =>
    new ConeGeometry(r, h, 4).rotateY(Math.PI / 4).translate(0, h / 2, 0),
  );

// ─── Materials ───────────────────────────────────────────────────────────────

export interface Mats {
  solid: SolidMaterial;
  line: LineMaterial;
}

export function useMats(tint: string, floors = true): Mats {
  return useMemo(() => {
    const solid = makeSolidMaterial({ floors });
    solid.uniforms.uTint.value = rawColor(tint);
    const line = makeLineMaterial();
    return { solid, line };
  }, [tint, floors]);
}

/** Eases a material pair's tint towards `target` every frame. */
export function useTint(mats: Mats, target: number) {
  useFrame((_, dt) => {
    const u = mats.solid.uniforms.uTintAmt;
    u.value += (target - u.value) * Math.min(1, dt * 7);
  });
}

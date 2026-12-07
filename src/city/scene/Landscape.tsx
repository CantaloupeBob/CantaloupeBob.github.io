import { useMemo } from "react";
import { BufferAttribute, BufferGeometry, Float32BufferAttribute } from "three";
import { BOARD, MOUNTAINS, OCEAN_Z1, SEAWALL_Z } from "../config";
import type { Quality } from "../generate";
import { RIVER, riverFloor, shoreZ, terrainHeight } from "../geo";
import { makeTerrainMaterial, makeWaterMaterial } from "./materials";

/** Mountain range, river, beach, ocean and organic road surfaces. */
export function Landscape({ quality, roads }: { quality: Quality; roads: Float32Array }) {
  const geos = useMemo(
    () => ({
      mountains: mountainGeometry(quality),
      roads: roadGeometry(roads),
      river: riverGeometry(),
      beach: coastStrip(SEAWALL_Z + 0.3, null),
      ocean: coastStrip(null, OCEAN_Z1),
    }),
    [quality, roads],
  );
  const mats = useMemo(
    () => ({
      terrain: makeTerrainMaterial(),
      river: makeWaterMaterial("river"),
      ocean: makeWaterMaterial("ocean"),
      beach: makeWaterMaterial("beach"),
      road: makeWaterMaterial("road"),
    }),
    [],
  );

  return (
    <>
      <mesh geometry={geos.mountains} material={mats.terrain} frustumCulled={false} />
      <mesh geometry={geos.beach} material={mats.beach} frustumCulled={false} />
      <mesh geometry={geos.ocean} material={mats.ocean} frustumCulled={false} />
      <mesh geometry={geos.roads} material={mats.road} frustumCulled={false} />
      <mesh geometry={geos.river} material={mats.river} frustumCulled={false} renderOrder={1} />
    </>
  );
}

function mountainGeometry(quality: Quality) {
  const nx = quality === "low" ? 110 : 190;
  const nz = quality === "low" ? 40 : 66;
  const x0 = BOARD.x0;
  const x1 = BOARD.x1;
  const z0 = MOUNTAINS.z0;
  const z1 = MOUNTAINS.z1 + 0.5;
  const pos = new Float32Array((nx + 1) * (nz + 1) * 3);
  let k = 0;
  for (let j = 0; j <= nz; j++) {
    const z = z0 + ((z1 - z0) * j) / nz;
    for (let i = 0; i <= nx; i++) {
      const x = x0 + ((x1 - x0) * i) / nx;
      pos[k++] = x;
      pos[k++] = terrainHeight(x, z);
      pos[k++] = z;
    }
  }
  const index: number[] = [];
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i;
      const b = a + 1;
      const c = a + nx + 1;
      const d = c + 1;
      index.push(a, c, b, b, c, d);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(pos, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function roadGeometry(roads: Float32Array) {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(roads, 3));
  g.setAttribute("aFlow", new BufferAttribute(new Float32Array((roads.length / 3) * 2), 2));
  return g;
}

function riverGeometry() {
  const pos: number[] = [];
  const flow: number[] = [];
  const index: number[] = [];
  RIVER.forEach((p, i) => {
    const a = RIVER[Math.max(0, i - 1)];
    const b = RIVER[Math.min(RIVER.length - 1, i + 1)];
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const l = Math.hypot(dx, dz) || 1;
    const nx = -dz / l;
    const nz = dx / l;
    const y = riverFloor(p.z) + 0.03;
    for (const side of [-1, 1]) {
      pos.push(p.x + nx * p.halfW * side, y, p.z + nz * p.halfW * side);
      flow.push(p.s, side);
    }
    if (i > 0) {
      const v = i * 2;
      index.push(v - 2, v - 1, v, v - 1, v + 1, v);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("aFlow", new Float32BufferAttribute(flow, 2));
  g.setIndex(index);
  return g;
}

/** A strip between a fixed z (or the shoreline when null) across the board. */
function coastStrip(zFrom: number | null, zTo: number | null) {
  const n = 160;
  const pos: number[] = [];
  const flow: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= n; i++) {
    const x = BOARD.x0 + ((BOARD.x1 - BOARD.x0) * i) / n;
    const shore = shoreZ(x);
    const za = zFrom ?? shore;
    const zb = zTo ?? shore;
    pos.push(x, 0, za, x, 0, zb);
    flow.push(za - shore, 0, zb - shore, 0);
    if (i > 0) {
      const v = i * 2;
      index.push(v - 2, v - 1, v, v, v - 1, v + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(pos, 3));
  g.setAttribute("aFlow", new Float32BufferAttribute(flow, 2));
  g.setIndex(index);
  return g;
}

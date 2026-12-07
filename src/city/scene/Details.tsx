import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import {
  BufferGeometry,
  EdgesGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Shape as ThreeShape,
} from "three";
import { INTRO } from "../config";
import type { CityData } from "../generate";
import { makeLineMaterial, makeSolidMaterial, rawColor, shared } from "./materials";
import { Rise, Solid } from "./primitives";
import { box, useMats, type Shape } from "./shapes";

// ─── Cruise ship moored in the harbour ───────────────────────────────────────

type Outline = [number, number][];

/** A vertical prism from a top-view outline (x along the ship, y across). */
function prism(pts: Outline, h: number): Shape {
  const s = new ThreeShape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) s.lineTo(x, y);
  s.closePath();
  const geo = new ExtrudeGeometry(s, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2);
  return { geo, edges: new EdgesGeometry(geo, 25) };
}

/** Deck outline with a rounded, tapering front. */
const deckOutline = (x0: number, x1: number, hw: number): Outline => [
  [x0, -hw],
  [x1 - 0.9, -hw],
  [x1, -hw * 0.45],
  [x1, hw * 0.45],
  [x1 - 0.9, hw],
  [x0, hw],
];

// Deck heights line up with the facade shader's 0.42 floor rhythm.
const HULL_H = 1.26;
const TIER_H = 0.84;

export function CruiseShip({ ship }: { ship: CityData["ship"] }) {
  const radar = useRef<Group>(null);
  const L = ship.length / 2;
  const B = ship.beam / 2;

  const mats = useMemo(() => {
    const line = makeLineMaterial();
    const paint = (hex: string | null, amt: number, floors = false) => {
      const solid = makeSolidMaterial({ floors });
      if (hex) {
        solid.uniforms.uTint.value = rawColor(hex);
        solid.uniforms.uTintAmt.value = amt;
      }
      return { solid, line };
    };
    const pool = makeSolidMaterial();
    pool.uniforms.uTint = shared.uWater;
    pool.uniforms.uTintAmt.value = 1;
    return {
      hull: { solid: makeSolidMaterial({ inkTint: 0.85 }), line },
      decks: paint(null, 0, true),
      white: paint(null, 0),
      orange: paint("#f0602e", 0.9),
      pool: { solid: pool, line },
    };
  }, []);

  const shapes = useMemo(() => {
    const hull: Outline = [
      [-L, -B * 0.9],
      [L * 0.42, -B],
      [L * 0.8, -B * 0.68],
      [L, 0],
      [L * 0.8, B * 0.68],
      [L * 0.42, B],
      [-L, B * 0.9],
      [-L - 0.35, B * 0.5],
      [-L - 0.35, -B * 0.5],
    ];
    return {
      keel: prism(hull, 0.92),
      band: prism(hull, HULL_H - 0.92),
      tier0: prism(deckOutline(-L + 0.9, L * 0.56, B * 0.86), TIER_H),
      tier1: prism(deckOutline(-L + 1.9, L * 0.44, B * 0.8), TIER_H),
      tier2: prism(deckOutline(-L + 4.2, L * 0.36, B * 0.74), 0.42),
      wings: box(0.7, 0.3, ship.beam * 0.98),
      funnel: box(1.4, 1.15, 0.95),
      cap: box(1.5, 0.16, 1.05),
      pool: box(1.9, 0.06, 0.9),
      mast: box(0.08, 1, 0.08),
      radar: box(0.1, 0.06, 0.7),
      lifeboat: box(0.72, 0.26, 0.28),
      mooring: new BufferGeometry().setAttribute(
        "position",
        new Float32BufferAttribute(
          [
            -L + 0.4, 1.1, -B * 0.85, -L - 1.2, 0.36, -1.55,
            -L + 2.4, 1.1, -B * 0.9, -L + 3.6, 0.36, -1.55,
            L * 0.6, 1.1, -B * 0.85, L * 0.45, 0.36, -1.55,
            L * 0.78, 1.1, -B * 0.6, L + 0.8, 0.36, -1.55,
          ],
          3,
        ),
      ),
    };
  }, [L, B, ship.beam]);

  useFrame(({ clock }) => {
    if (radar.current) radar.current.rotation.y = clock.elapsedTime * 1.4;
  });

  const y1 = HULL_H + TIER_H;
  const y2 = HULL_H + TIER_H * 2;
  const top = y2 + 0.42;
  const fx = -L + 5.4;

  return (
    <Rise delay={INTRO.details + 0.1} duration={1.2} position={[ship.x, 0, ship.z]}>
      <Solid shape={shapes.keel} mats={mats.hull} />
      <Solid shape={shapes.band} mats={mats.white} position={[0, 0.92, 0]} />
      <Solid shape={shapes.tier0} mats={mats.decks} position={[0, HULL_H, 0]} />
      <Solid shape={shapes.tier1} mats={mats.decks} position={[0, y1, 0]} />
      <Solid shape={shapes.tier2} mats={mats.decks} position={[0, y2, 0]} />
      <Solid shape={shapes.wings} mats={mats.white} position={[L * 0.36 - 0.6, y2 + 0.12, 0]} />
      <Solid shape={shapes.pool} mats={mats.pool} position={[-1.2, top, 0]} />
      <group position={[fx, top, 0]} rotation={[0, 0, 0.1]}>
        <Solid shape={shapes.funnel} mats={mats.orange} />
        <Solid shape={shapes.cap} mats={mats.hull} position={[0, 1.15, 0]} />
      </group>
      <Solid shape={shapes.mast} mats={mats.white} position={[L * 0.36 - 1.4, top, 0]} />
      <group ref={radar} position={[L * 0.36 - 1.4, top + 0.85, 0]}>
        <Solid shape={shapes.radar} mats={mats.white} />
      </group>
      {[-1, 1].map((side) =>
        Array.from({ length: 7 }, (_, i) => (
          <Solid
            key={`${side}:${i}`}
            shape={shapes.lifeboat}
            mats={mats.orange}
            position={[-L + 2.6 + i * 1.25, HULL_H + 0.24, side * (B * 0.86 + 0.16)]}
          />
        )),
      )}
      <lineSegments geometry={shapes.mooring} material={mats.decks.line} renderOrder={1} />
    </Rise>
  );
}

// ─── Boats drifting along the harbour ────────────────────────────────────────

export function Boats({ boats }: { boats: CityData["boats"] }) {
  const mats = useMats("#ffffff", false);
  const refs = useRef<(Group | null)[]>([]);

  const wake = useMemo(
    () =>
      new BufferGeometry().setAttribute(
        "position",
        new Float32BufferAttribute(
          [-0.85, 0, 0.1, -2.2, 0, 0.6, -0.85, 0, -0.1, -2.2, 0, -0.6, -1.4, 0, 0, -2.8, 0, 0],
          3,
        ),
      ),
    [],
  );

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    boats.forEach((b, i) => {
      const g = refs.current[i];
      if (!g) return;
      const len = b.x1 - b.x0;
      const u = (b.phase + (b.speed < 0 ? 1 : 0) + (t * Math.abs(b.speed)) / len) % 2;
      const forward = u < 1;
      g.position.set(
        forward ? b.x0 + u * len : b.x1 - (u - 1) * len,
        0.02 + Math.sin(t * 1.3 + i) * 0.03,
        b.z,
      );
      g.rotation.set(0, forward ? 0 : Math.PI, Math.sin(t * 0.9 + i * 2) * 0.03);
    });
  });

  return (
    <Rise delay={INTRO.details + 0.4} duration={0.8} uniform>
      {boats.map((b, i) => (
        <group key={i} ref={(g) => void (refs.current[i] = g)} scale={b.scale}>
          <Solid shape={box(1.7, 0.26, 0.6)} mats={mats} />
          <Solid shape={box(0.6, 0.32, 0.42)} mats={mats} position={[-0.25, 0.26, 0]} />
          <lineSegments geometry={wake} material={mats.line} renderOrder={1} />
        </group>
      ))}
    </Rise>
  );
}

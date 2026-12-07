import { useMemo, useRef, type ReactNode } from "react";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  SphereGeometry,
} from "three";
import { INTRO } from "../config";
import { useCityFocus, useGo } from "../hooks";
import {
  COMMONS,
  MELON_HOUSE,
  SIGNAL_TOWER,
  STUFF_LOTS,
  WORK_TOWER,
  type LocationId,
} from "../layout";
import { LOCATION_BY_ID } from "../locations";
import { useCityStore } from "../store";
import { makeAccentMaterial, makeLineMaterial, shared } from "./materials";
import { Rise, Solid } from "./primitives";
import { box, cylinder, pyramid, useMats, useTint, type Mats } from "./shapes";

// ─── Interaction helpers ─────────────────────────────────────────────────────

const lineGeo = (pts: number[]) =>
  new BufferGeometry().setAttribute("position", new Float32BufferAttribute(pts, 3));

/** Tint level for a landmark (or one of its sub-buildings). */
function useHighlight(id: LocationId, subKey?: string) {
  const focus = useCityFocus();
  const hovered = useCityStore((s) => s.hovered);
  const here = focus.location?.id === id;
  if (subKey) {
    if (focus.sub?.key === subKey) return 0.62;
    if (hovered === subKey) return 0.4;
    if (here && !focus.sub) return 0.22;
    if (hovered === id) return 0.2;
    return 0;
  }
  if (here) return focus.sub ? 0.12 : 0.5;
  if (hovered === id) return 0.35;
  return 0;
}

/** Invisible hit volume that turns a landmark into a clickable target. */
function Hit({
  route,
  hoverKey,
  size,
  position,
}: {
  route: string;
  hoverKey: string;
  size: [number, number, number];
  position: [number, number, number];
}) {
  const go = useGo();
  const setHovered = useCityStore((s) => s.setHovered);
  const shape = box(...size);
  return (
    <mesh
      geometry={shape.geo}
      position={position}
      visible={false}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        if (e.delta > 6) return;
        go(route);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(hoverKey);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        if (useCityStore.getState().hovered === hoverKey) setHovered(null);
        document.body.style.cursor = "";
      }}
    />
  );
}

function useLandmarkMats(id: LocationId, subKey?: string, floors = true): Mats {
  const mats = useMats(LOCATION_BY_ID[id].tint, floors);
  useTint(mats, useHighlight(id, subKey));
  return mats;
}

const landmarkDelay = (i: number) => INTRO.landmarks + i * 0.16;

export function Landmarks() {
  return (
    <>
      <MelonHouse />
      <ExchangeTower />
      <WorkshopRow />
      <Commons />
      <SignalTower />
      <FocusHalo />
    </>
  );
}

// ─── About: Melon House ──────────────────────────────────────────────────────

function MelonHouse() {
  const m = MELON_HOUSE;
  const mats = useLandmarkMats("about");
  const domeMats = useMats("#efa868", false);
  const level = useHighlight("about");
  useTint(domeMats, 0.45 + level * 0.6);

  const { dome, net } = useMemo(() => {
    const dome = new SphereGeometry(m.domeR, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2);
    const pts: number[] = [];
    const R = m.domeR * 1.002;
    const merid = 14;
    const steps = 12;
    for (let i = 0; i < merid; i++) {
      const a = (i / merid) * Math.PI * 2;
      for (let s = 0; s < steps; s++) {
        const p0 = (s / steps) * (Math.PI / 2);
        const p1 = ((s + 1) / steps) * (Math.PI / 2);
        pts.push(
          Math.cos(a) * Math.cos(p0) * R, Math.sin(p0) * R, Math.sin(a) * Math.cos(p0) * R,
          Math.cos(a) * Math.cos(p1) * R, Math.sin(p1) * R, Math.sin(a) * Math.cos(p1) * R,
        );
      }
    }
    for (const lat of [0, 0.3, 0.6, 0.9, 1.2]) {
      const r = Math.cos(lat) * R;
      const y = Math.sin(lat) * R;
      for (let i = 0; i < 40; i++) {
        const a0 = (i / 40) * Math.PI * 2;
        const a1 = ((i + 1) / 40) * Math.PI * 2;
        pts.push(Math.cos(a0) * r, y, Math.sin(a0) * r, Math.cos(a1) * r, y, Math.sin(a1) * r);
      }
    }
    // finial
    pts.push(0, R, 0, 0, R + 0.7, 0, 0, R + 0.7, 0, 0.45, R + 0.55, 0, 0.45, R + 0.55, 0, 0, R + 0.4, 0);
    return { dome, net: lineGeo(pts) };
  }, [m.domeR]);

  const cols = 12;
  return (
    <Rise delay={landmarkDelay(0)} position={[m.cx, 0, m.cz]}>
      <Solid shape={box(m.baseSize, m.baseH, m.baseSize)} mats={mats} />
      <Solid shape={box(2.2, 0.35, 1.2)} mats={mats} position={[0, 0, m.baseSize / 2 + 0.6]} />
      <Solid shape={box(m.baseSize + 0.3, 0.22, m.baseSize + 0.3)} mats={mats} position={[0, m.baseH, 0]} />
      {Array.from({ length: cols }, (_, i) => {
        const a = (i / cols) * Math.PI * 2;
        return (
          <Solid
            key={i}
            shape={box(0.16, m.drumH, 0.16)}
            mats={mats}
            position={[Math.cos(a) * (m.drumR + 0.25), m.baseH + 0.22, Math.sin(a) * (m.drumR + 0.25)]}
          />
        );
      })}
      <Solid shape={cylinder(m.drumR, m.drumR, m.drumH + 0.22, 28)} mats={mats} position={[0, m.baseH, 0]} />
      <group position={[0, m.baseH + m.drumH + 0.22, 0]}>
        <mesh geometry={dome} material={domeMats.solid} />
        <lineSegments geometry={net} material={domeMats.line} renderOrder={1} />
      </group>
      <Hit route="/about" hoverKey="about" size={[m.baseSize, m.top + 0.6, m.baseSize]} position={[0, 0, 0]} />
    </Rise>
  );
}

// ─── Work: Exchange Tower ────────────────────────────────────────────────────

function ExchangeTower() {
  const t = WORK_TOWER;
  const mats = useLandmarkMats("work");
  const spire = useMemo(() => {
    const y0 = t.top + t.crownH;
    return lineGeo([
      0, y0, 0, 0, y0 + t.spireH, 0,
      -0.25, y0, -0.25, 0, y0 + t.spireH * 0.55, 0,
      0.25, y0, 0.25, 0, y0 + t.spireH * 0.55, 0,
      -0.3, y0 + t.spireH * 0.3, 0, 0.3, y0 + t.spireH * 0.3, 0,
    ]);
  }, [t]);

  return (
    <Rise delay={landmarkDelay(1)} position={[t.cx, 0, t.cz]}>
      <Solid shape={box(t.lobbySize, t.lobbyH, t.lobbySize)} mats={mats} />
      <Solid shape={box(2.4, 0.18, 0.9)} mats={mats} position={[0, 1.1, t.lobbySize / 2 + 0.45]} />
      {t.tiers.map((tier) => (
        <Tier key={tier.slug} tier={tier} />
      ))}
      <Solid shape={box(t.crownSize, t.crownH, t.crownSize)} mats={mats} position={[0, t.top, 0]} />
      <lineSegments geometry={spire} material={mats.line} renderOrder={1} />
      <Hit route="/work" hoverKey="work" size={[t.lobbySize, t.lobbyH, t.lobbySize]} position={[0, 0, 0]} />
      <Hit
        route="/work"
        hoverKey="work"
        size={[t.crownSize + 0.4, t.crownH + t.spireH, t.crownSize + 0.4]}
        position={[0, t.top, 0]}
      />
    </Rise>
  );
}

function Tier({ tier }: { tier: (typeof WORK_TOWER)["tiers"][number] }) {
  const key = `work/${tier.slug}`;
  const mats = useLandmarkMats("work", key);
  return (
    <>
      <Solid shape={box(tier.size, tier.h, tier.size)} mats={mats} position={[0, tier.y0, 0]} />
      {/* setback ledge */}
      <Solid shape={box(tier.size + 0.2, 0.12, tier.size + 0.2)} mats={mats} position={[0, tier.y0 + tier.h - 0.12, 0]} />
      <Hit route={`/work/${tier.slug}`} hoverKey={key} size={[tier.size + 0.1, tier.h, tier.size + 0.1]} position={[0, tier.y0, 0]} />
    </>
  );
}

// ─── Stuff: Workshop Row ─────────────────────────────────────────────────────

function WorkshopRow() {
  return (
    <>
      {STUFF_LOTS.map((lot) => (
        <Rise key={lot.slug} delay={landmarkDelay(2) + lot.index * 0.12} position={[lot.cx, 0, lot.cz]}>
          <Lot lot={lot} />
        </Rise>
      ))}
    </>
  );
}

function Lot({ lot }: { lot: (typeof STUFF_LOTS)[number] }) {
  const key = `stuff/${lot.slug}`;
  const mats = useLandmarkMats("stuff", key);
  const accent = LOCATION_BY_ID.stuff.color;
  let body: ReactNode;
  switch (lot.shape) {
    case "twin":
      body = <TwinTowers mats={mats} />;
      break;
    case "billboard":
      body = <Billboard mats={mats} accent={accent} />;
      break;
    case "crane":
      body = <CraneSite mats={mats} />;
      break;
    default:
      body = <Basket mats={mats} />;
  }
  return (
    <>
      <Solid shape={box(2.7, 0.12, 2.7)} mats={mats} />
      {body}
      <Hit route={`/stuff/${lot.slug}`} hoverKey={key} size={[2.7, lot.top, 2.7]} position={[0, 0, 0]} />
    </>
  );
}

function TwinTowers({ mats }: { mats: Mats }) {
  return (
    <>
      <Solid shape={box(0.95, 6, 0.95)} mats={mats} position={[-0.65, 0.12, 0]} />
      <Solid shape={box(0.95, 5.4, 0.95)} mats={mats} position={[0.65, 0.12, 0]} />
      <Solid shape={box(0.5, 0.4, 0.5)} mats={mats} position={[-0.65, 6.12, 0]} />
      <Solid shape={box(0.6, 0.38, 0.55)} mats={mats} position={[0, 3.9, 0]} />
    </>
  );
}

function Billboard({ mats, accent }: { mats: Mats; accent: string }) {
  const { chart, posts, material } = useMemo(() => {
    // A little probability chart printed on the billboard.
    const pts: number[] = [];
    const ys = [0.2, 0.28, 0.24, 0.42, 0.38, 0.55, 0.5, 0.72, 0.8];
    for (let i = 0; i < ys.length - 1; i++) {
      const x0 = -1 + (i / (ys.length - 1)) * 2;
      const x1 = -1 + ((i + 1) / (ys.length - 1)) * 2;
      pts.push(x0, ys[i], 0, x1, ys[i + 1], 0);
    }
    const material = makeLineMaterial();
    material.uniforms.uTintAmt.value = 1;
    material.uniforms.uTint.value.setStyle(accent, "srgb-linear");
    return {
      chart: lineGeo(pts),
      posts: lineGeo([-0.8, 3.72, 0.4, -0.8, 4.4, 0.4, 0.8, 3.72, 0.4, 0.8, 4.4, 0.4]),
      material,
    };
  }, [accent]);
  return (
    <>
      <Solid shape={box(2.2, 3.6, 2.2)} mats={mats} position={[0, 0.12, 0]} />
      <lineSegments geometry={posts} material={mats.line} renderOrder={1} />
      <Solid shape={box(2.5, 1.1, 0.1)} mats={mats} position={[0, 4.3, 0.4]} />
      <lineSegments geometry={chart} material={material} position={[0, 4.35, 0.46]} renderOrder={2} />
    </>
  );
}

function CraneSite({ mats }: { mats: Mats }) {
  const jib = useRef<Group>(null);
  const { mast, arm } = useMemo(() => {
    const m: number[] = [];
    const h0 = 2.72;
    const h1 = 7.4;
    const w = 0.18;
    const corners = [
      [-w, -w],
      [w, -w],
      [w, w],
      [-w, w],
    ];
    for (const [x, z] of corners) m.push(x, h0, z, x, h1, z);
    for (let y = h0; y < h1; y += 0.45) {
      for (let i = 0; i < 4; i++) {
        const [ax, az] = corners[i];
        const [bx, bz] = corners[(i + 1) % 4];
        m.push(ax, y, az, bx, y + 0.45, bz);
      }
    }
    const a: number[] = [
      -1.2, 0, 0, 3.6, 0, 0,
      -1.2, 0.25, 0, 3.6, 0, 0,
      0, 0.7, 0, 3.6, 0, 0,
      0, 0.7, 0, -1.2, 0.25, 0,
      2.6, 0, 0, 2.6, -2.8, 0,
    ];
    return { mast: lineGeo(m), arm: lineGeo(a) };
  }, []);

  useFrame(({ clock }) => {
    if (jib.current) jib.current.rotation.y = Math.sin(clock.elapsedTime * 0.18) * 1.1 + 0.6;
  });

  return (
    <>
      <Solid shape={box(2.2, 2.6, 2.2)} mats={mats} position={[0, 0.12, 0]} />
      <Solid shape={box(1.4, 0.7, 1.4)} mats={mats} position={[0.25, 2.72, 0.25]} />
      <group position={[-0.7, 0, -0.7]}>
        <lineSegments geometry={mast} material={mats.line} renderOrder={1} />
        <group ref={jib} position={[0, 7.4, 0]}>
          <lineSegments geometry={arm} material={mats.line} renderOrder={1} />
          <Solid shape={box(0.5, 0.35, 0.4)} mats={mats} position={[-1, -0.35, 0]} />
          <Solid shape={box(0.2, 0.2, 0.2)} mats={mats} position={[2.6, -3, 0]} />
        </group>
      </group>
    </>
  );
}

const BASKET_CUBES: [number, number, number, number][] = [
  [-0.6, 0, -0.6, 1],
  [0.55, 0, -0.55, 0.9],
  [-0.55, 0, 0.55, 0.95],
  [0.6, 0, 0.6, 1.05],
  [-0.3, 1.05, -0.25, 0.85],
  [0.45, 1.05, 0.3, 0.9],
  [-0.4, 1.05, 0.55, 0.7],
  [0.1, 1.95, 0.1, 0.8],
  [0.15, 2.75, -0.05, 0.55],
];

function Basket({ mats }: { mats: Mats }) {
  return (
    <>
      {BASKET_CUBES.map(([x, y, z, s], i) => (
        <Solid
          key={i}
          shape={box(s, s, s)}
          mats={mats}
          position={[x, 0.12 + y, z]}
          rotation={[0, (i % 3) * 0.25, 0]}
        />
      ))}
    </>
  );
}

// ─── Open Source: The Commons ────────────────────────────────────────────────

function Commons() {
  const c = COMMONS;
  const mats = useLandmarkMats("open-source");
  const posts = useMemo(
    () => lineGeo([-0.6, 0.12, 0, -0.6, 0.6, 0, 0.6, 0.12, 0, 0.6, 0.6, 0]),
    [],
  );
  return (
    <Rise delay={landmarkDelay(3)} position={[c.cx, 0, c.cz]}>
      <Solid shape={box(5.6, 0.12, 5.6)} mats={mats} />
      {[
        [-1.5, -1.5],
        [1.5, -1.5],
        [-1.5, 1.5],
        [1.5, 1.5],
      ].map(([x, z], i) => (
        <Solid key={i} shape={box(0.18, c.roofY - 0.12, 0.18)} mats={mats} position={[x, 0.12, z]} />
      ))}
      <Solid shape={box(3.7, 0.22, 3.7)} mats={mats} position={[0, c.roofY, 0]} />
      <Solid shape={pyramid(2.55, 0.8)} mats={mats} position={[0, c.roofY + 0.22, 0]} />
      {/* notice board out front */}
      <group position={[0.4, 0, 2.3]}>
        <lineSegments geometry={posts} material={mats.line} renderOrder={1} />
        <Solid shape={box(1.5, 0.75, 0.08)} mats={mats} position={[0, 0.55, 0]} />
      </group>
      <Solid shape={box(0.9, 0.35, 0.35)} mats={mats} position={[0, 0.12, 0]} />
      <Hit route="/open-source" hoverKey="open-source" size={[5.6, c.top, 5.6]} position={[0, 0, 0]} />
    </Rise>
  );
}

// ─── Contact: Signal Tower ───────────────────────────────────────────────────

function SignalTower() {
  const s = SIGNAL_TOWER;
  const mats = useLandmarkMats("contact");
  const accent = LOCATION_BY_ID.contact.color;
  const beacon = useRef<Mesh>(null);
  const rings = useRef<(Group | null)[]>([]);

  const { lattice, beaconMat, ringMats, ring, beaconGeo } = useMemo(() => {
    const pts: number[] = [];
    const H = s.height;
    const at = (y: number) => s.baseW / 2 + (s.topW / 2 - s.baseW / 2) * (y / H);
    const corner = (i: number, y: number): [number, number, number] => {
      const w = at(y);
      const cs = [
        [-w, -w],
        [w, -w],
        [w, w],
        [-w, w],
      ][i];
      return [cs[0], y, cs[1]];
    };
    const step = 1.1;
    for (let i = 0; i < 4; i++) pts.push(...corner(i, 0), ...corner(i, H));
    for (let y = 0; y < H - 0.01; y += step) {
      const y1 = Math.min(H, y + step);
      for (let i = 0; i < 4; i++) {
        const j = (i + 1) % 4;
        pts.push(...corner(i, y1), ...corner(j, y1));
        pts.push(...corner(i, y), ...corner(j, y1));
        pts.push(...corner(j, y), ...corner(i, y1));
      }
    }
    pts.push(0, H, 0, 0, H + 1.6, 0);
    const ringPts: number[] = [];
    for (let i = 0; i < 48; i++) {
      const a0 = (i / 48) * Math.PI * 2;
      const a1 = ((i + 1) / 48) * Math.PI * 2;
      ringPts.push(Math.cos(a0), 0, Math.sin(a0), Math.cos(a1), 0, Math.sin(a1));
    }
    return {
      lattice: lineGeo(pts),
      beaconMat: makeAccentMaterial(accent),
      ringMats: [0, 1, 2].map(() => makeAccentMaterial(accent)),
      ring: lineGeo(ringPts),
      beaconGeo: new SphereGeometry(0.22, 12, 8),
    };
  }, [s, accent]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const ready = shared.uIntro.value > INTRO.details;
    beaconMat.uniforms.uAlpha.value = ready ? 0.35 + 0.65 * (Math.sin(t * 3) > 0.2 ? 1 : 0.2) : 0;
    rings.current.forEach((g, i) => {
      if (!g) return;
      const p = (t * 0.32 + i / 3) % 1;
      g.scale.setScalar(0.4 + p * 5);
      ringMats[i].uniforms.uAlpha.value = ready ? (1 - p) * 0.55 : 0;
    });
  });

  return (
    <Rise delay={landmarkDelay(4)} position={[s.cx, 0, s.cz]}>
      <Solid shape={box(3.2, 0.14, 3.2)} mats={mats} />
      <lineSegments geometry={lattice} material={mats.line} renderOrder={1} />
      <Solid shape={box(1.1, 0.25, 1.1)} mats={mats} position={[0, s.height * 0.55, 0]} />
      <Solid shape={box(0.8, 0.22, 0.8)} mats={mats} position={[0, s.height * 0.8, 0]} />
      <Solid shape={cylinder(0.42, 0.1, 0.18, 16)} mats={mats} position={[-0.55, s.height * 0.68, 0.2]} rotation={[0, 0, 1.2]} />
      <Solid shape={cylinder(0.36, 0.1, 0.16, 16)} mats={mats} position={[0.3, s.height * 0.62, 0.5]} rotation={[-1.1, 0, 0]} />
      <Solid shape={box(2.6, 1.2, 1.4)} mats={mats} position={[0.6, 0.14, 2.6]} />
      <mesh ref={beacon} geometry={beaconGeo} material={beaconMat} position={[0, s.height + 1.6, 0]} />
      {[0, 1, 2].map((i) => (
        <group key={i} ref={(g) => void (rings.current[i] = g)} position={[0, s.height + 1.4, 0]}>
          <lineSegments geometry={ring} material={ringMats[i]} />
        </group>
      ))}
      <Hit route="/contact" hoverKey="contact" size={[s.baseW + 0.6, s.height + 2, s.baseW + 0.6]} position={[0, 0, 0]} />
      <Hit route="/contact" hoverKey="contact" size={[2.6, 1.4, 1.4]} position={[0.6, 0, 2.6]} />
    </Rise>
  );
}

// ─── Focus halo: a slowly turning dashed ring around the selected place ──────

function FocusHalo() {
  const focus = useCityFocus();
  const arrivedKey = useCityStore((s) => s.arrivedKey);
  const ref = useRef<Group>(null);
  const { geometry, material } = useMemo(() => {
    const pts: number[] = [];
    const n = 64;
    for (let i = 0; i < n; i += 2) {
      const a0 = (i / n) * Math.PI * 2;
      const a1 = ((i + 1) / n) * Math.PI * 2;
      pts.push(Math.cos(a0), 0, Math.sin(a0), Math.cos(a1), 0, Math.sin(a1));
    }
    return { geometry: lineGeo(pts), material: makeAccentMaterial("#000000") };
  }, []);

  const loc = focus.location;
  const sub = focus.sub;
  const key = sub?.key ?? loc?.id ?? null;
  const target = sub ?? loc;
  const radius = sub ? 2.2 : (loc?.clearRadius ?? 5);
  if (loc) material.uniforms.uColor.value.setStyle(loc.color, "srgb-linear");

  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    const want = key && arrivedKey === key ? 0.9 : 0;
    const a = material.uniforms.uAlpha;
    a.value += (want - a.value) * Math.min(1, dt * 5);
    g.visible = a.value > 0.01;
    g.rotation.y += dt * 0.12;
    const s = g.scale.x + (radius * (0.85 + 0.15 * a.value) - g.scale.x) * Math.min(1, dt * 6);
    g.scale.setScalar(s);
    if (target) g.position.set(target.focus[0], 0.05, target.focus[2]);
  });

  return (
    <group ref={ref} visible={false}>
      <lineSegments geometry={geometry} material={material} renderOrder={3} />
    </group>
  );
}


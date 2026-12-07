import { useMemo, useRef, type ReactNode } from "react";
import { useFrame } from "@react-three/fiber";
import {
  Group,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
} from "three";
import type { Mats, Shape } from "./shapes";
import type { BoxSet, MovingBoxSet } from "../generate";
import {
  makeLineMaterial,
  makeSolidMaterial,
  shared,
  type CityMaterialOptions,
} from "./materials";

// ─── Solid: filled shape + crisp outline ─────────────────────────────────────

interface SolidProps {
  shape: Shape;
  mats: Mats;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: [number, number, number];
}

export function Solid({ shape, mats, position, rotation, scale }: SolidProps) {
  return (
    <group position={position} rotation={rotation} scale={scale}>
      <mesh geometry={shape.geo} material={mats.solid} />
      <lineSegments geometry={shape.edges} material={mats.line} renderOrder={1} />
    </group>
  );
}

// ─── Construction rise ───────────────────────────────────────────────────────

const easeOutBack = (t: number) => {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

/** Group that grows out of the ground once the intro clock passes `delay`. */
export function Rise({
  delay,
  duration = 1,
  uniform = false,
  children,
  position,
}: {
  delay: number;
  duration?: number;
  uniform?: boolean;
  children: ReactNode;
  position?: [number, number, number];
}) {
  const ref = useRef<Group>(null);
  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const r = Math.min(1, Math.max(0, (shared.uIntro.value - delay) / duration));
    g.visible = r > 0;
    const s = Math.max(0.0001, r >= 1 ? 1 : easeOutBack(r));
    if (uniform) g.scale.setScalar(s);
    else g.scale.set(1, s, 1);
  });
  return (
    <group ref={ref} position={position} visible={false}>
      {children}
    </group>
  );
}

// ─── Instanced boxes (buildings, trees, cars) ────────────────────────────────

interface InstancedProps {
  set: BoxSet | MovingBoxSet;
  base: Shape;
  options: CityMaterialOptions;
}

export function InstancedSolids({ set, base, options }: InstancedProps) {
  const { fill, lines, solid, line } = useMemo(() => {
    const attach = (g: InstancedBufferGeometry) => {
      g.setAttribute("aOffset", new InstancedBufferAttribute(set.offset, 3));
      g.setAttribute("aSize", new InstancedBufferAttribute(set.size, 3));
      g.setAttribute("aAnim", new InstancedBufferAttribute(set.anim, 2));
      if ("move" in set) {
        g.setAttribute("aMove", new InstancedBufferAttribute(set.move, 4));
      }
      g.instanceCount = set.count;
      return g;
    };

    const fill = new InstancedBufferGeometry();
    fill.index = base.geo.index;
    fill.setAttribute("position", base.geo.getAttribute("position"));
    fill.setAttribute("normal", base.geo.getAttribute("normal"));
    attach(fill);

    const lines = new InstancedBufferGeometry();
    lines.setAttribute("position", base.edges.getAttribute("position"));
    attach(lines);

    return {
      fill,
      lines,
      solid: makeSolidMaterial({ ...options, instanced: true }),
      line: makeLineMaterial({ ...options, instanced: true }),
    };
  }, [set, base, options]);

  return (
    <>
      <mesh geometry={fill} material={solid} frustumCulled={false} />
      <lineSegments
        geometry={lines}
        material={line}
        frustumCulled={false}
        renderOrder={1}
      />
    </>
  );
}

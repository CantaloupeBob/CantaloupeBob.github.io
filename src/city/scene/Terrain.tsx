import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { BufferAttribute, BufferGeometry, Group } from "three";
import { BOARD, INTRO } from "../config";
import type { CityData } from "../generate";
import {
  makeDrawLineMaterial,
  makeLineMaterial,
  makeSolidMaterial,
  makeTickMaterial,
  shared,
} from "./materials";
import { InstancedSolids } from "./primitives";
import { box, crown } from "./shapes";

const BUILDING_OPTS = { floors: true };
const TREE_OPTS = { growUniform: true };
const CAR_OPTS = { moving: true };
const FOREST_OPTS = { growUniform: true, base: "land", inkTint: 0.22, lineAlpha: 0.4 } as const;

/** The model's base board, the street linework, water, and all instanced stock. */
export function Terrain({ data }: { data: CityData }) {
  return (
    <>
      <Board />
      <GroundLines data={data} />
      <WaterTicks data={data} />
      <InstancedSolids set={data.boxes} base={box(1, 1, 1)} options={BUILDING_OPTS} />
      <InstancedSolids set={data.trees} base={crown()} options={TREE_OPTS} />
      <InstancedSolids set={data.forest} base={crown()} options={FOREST_OPTS} />
      <InstancedSolids set={data.cars} base={box(1, 1, 1)} options={CAR_OPTS} />
    </>
  );
}

function Board() {
  const ref = useRef<Group>(null);
  const w = BOARD.x1 - BOARD.x0;
  const d = BOARD.z1 - BOARD.z0;
  const shape = box(w, BOARD.thickness, d);
  const mats = useMemo(
    () => ({
      solid: makeSolidMaterial({ base: "board" }),
      line: makeLineMaterial(),
    }),
    [],
  );

  useFrame(() => {
    const g = ref.current;
    if (!g) return;
    const r = Math.min(1, Math.max(0, (shared.uIntro.value - INTRO.board) / 0.8));
    const e = r === 1 ? 1 : 1 - Math.pow(2, -10 * r);
    g.visible = r > 0;
    g.scale.set(Math.max(0.0001, e), 1, Math.max(0.0001, 0.6 + 0.4 * e));
  });

  return (
    <group
      ref={ref}
      position={[(BOARD.x0 + BOARD.x1) / 2, -BOARD.thickness, (BOARD.z0 + BOARD.z1) / 2]}
      visible={false}
    >
      <mesh geometry={shape.geo} material={mats.solid} />
      <lineSegments geometry={shape.edges} material={mats.line} renderOrder={1} />
    </group>
  );
}

function GroundLines({ data }: { data: CityData }) {
  const { geometry, material } = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(data.ground.position, 3));
    g.setAttribute("aDraw", new BufferAttribute(data.ground.draw, 3));
    return { geometry: g, material: makeDrawLineMaterial(0.55) };
  }, [data]);
  return (
    <lineSegments
      geometry={geometry}
      material={material}
      frustumCulled={false}
      renderOrder={1}
    />
  );
}

function WaterTicks({ data }: { data: CityData }) {
  const { geometry, material } = useMemo(() => {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(data.ticks.position, 3));
    g.setAttribute("aSeed", new BufferAttribute(data.ticks.seed, 1));
    return { geometry: g, material: makeTickMaterial() };
  }, [data]);
  return (
    <lineSegments
      geometry={geometry}
      material={material}
      frustumCulled={false}
      renderOrder={1}
    />
  );
}

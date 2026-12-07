import { Canvas } from "@react-three/fiber";
import { useEffect, useMemo, useState } from "react";
import { PALETTES } from "../config";
import { generateCity, type Quality } from "../generate";
import { useThemeStore } from "../../store/themeStore";
import { useCityStore } from "../store";
import { CameraRig } from "./CameraRig";
import { Boats, CruiseShip } from "./Details";
import { Landmarks } from "./Landmarks";
import { MarkerProjector } from "./MarkerProjector";
import { Landscape } from "./Landscape";
import { Terrain } from "./Terrain";
import { applyPalette } from "./materials";

function detectQuality(): Quality {
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const small = Math.min(window.innerWidth, window.innerHeight) < 700;
  return coarse || small ? "low" : "high";
}

function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

/** The 3D city. All geometry is generated once per quality level. */
export function CityCanvas() {
  const [quality] = useState(detectQuality);
  const [webgl] = useState(hasWebGL);
  const data = useMemo(() => generateCity(quality), [quality]);
  const theme = useThemeStore((s) => s.theme);

  useEffect(() => {
    applyPalette(PALETTES[theme]);
  }, [theme]);

  useEffect(() => {
    useCityStore.getState().setWebgl(webgl);
  }, [webgl]);

  if (!webgl) {
    return (
      <div className="city-fallback">
        The city needs WebGL to render — use the menu to explore.
      </div>
    );
  }

  return (
    <Canvas
      className="city-canvas"
      orthographic
      linear
      flat
      dpr={quality === "low" ? [1, 1.75] : [1, 2]}
      gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
      camera={{ near: 1, far: 1200, position: [0, 100, 100], zoom: 5 }}
      onPointerMissed={() => useCityStore.getState().setHovered(null)}
    >
      <Terrain data={data} />
      <Landscape quality={quality} roads={data.roads} />
      <CruiseShip ship={data.ship} />
      <Boats boats={data.boats} />
      <Landmarks />
      {/* Order matters: the rig places the camera before markers are projected. */}
      <CameraRig />
      <MarkerProjector />
    </Canvas>
  );
}

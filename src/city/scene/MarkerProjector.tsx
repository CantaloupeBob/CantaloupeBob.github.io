import { useFrame, useThree } from "@react-three/fiber";
import { useRef } from "react";
import { Vector3 } from "three";
import { markerRegistry } from "../ui/markerRegistry";

/** Projects every registered DOM marker onto the screen each frame. */
export function MarkerProjector() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const v = useRef(new Vector3());

  useFrame(() => {
    camera.updateMatrixWorld();
    const { width, height } = size;
    for (const { el, pos } of markerRegistry.values()) {
      const p = v.current.copy(pos).project(camera);
      const x = ((p.x + 1) / 2) * width;
      const y = ((1 - p.y) / 2) * height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      el.style.zIndex = String(1000 - Math.round(p.z * 400));
    }
  });

  return null;
}

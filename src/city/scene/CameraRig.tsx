import { useEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import gsap from "gsap";
import { Vector3 } from "three";
import {
  basis,
  cam,
  cameraController,
  fitZoom,
  type CamState,
} from "../camera";
import { BOARD, CAMERA, CITY_X0, CITY_X1 } from "../config";
import { useCityStore } from "../store";
import { prefersReducedMotion } from "../motion";
import { shared } from "./materials";

const KEYS: (keyof CamState)[] = ["tx", "ty", "tz", "az", "el", "offX", "offY"];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Drives the orthographic camera from `cam` (the base state), layering in a
 * gentle ambient drift and pointer parallax. Also owns user pan / zoom / pinch
 * and the cinematic fly-to used for navigation.
 */
export function CameraRig() {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const size = useThree((s) => s.size);
  const sizeRef = useRef(size);
  const tween = useRef<gsap.core.Tween | null>(null);
  const parallax = useRef({ x: 0, y: 0, sx: 0, sy: 0 });
  const target = useRef(new Vector3());

  useEffect(() => {
    sizeRef.current = size;
  }, [size]);

  // ── Controller registration ─────────────────────────────────────────────
  useEffect(() => {
    cameraController.flyTo = (to, opts = {}) => {
      tween.current?.kill();
      const from = { ...cam };
      const { width, height } = sizeRef.current;
      const fit = fitZoom(width, height);
      const dist = Math.hypot(to.tx - from.tx, to.tz - from.tz);
      // Hopping between two close-ups: pull back mid-flight like a crane shot.
      const dip =
        from.zoom > fit * 1.6 && to.zoom > fit * 1.6
          ? Math.min(0.55, dist / 40)
          : 0;
      const duration =
        opts.duration ?? Math.min(1.75, Math.max(1.05, 0.95 + dist * 0.012));
      const ease = gsap.parseEase(opts.ease ?? "power3.inOut");
      const arriveAt = opts.arriveAt ?? 0.72;
      let arrived = false;
      const prog = { t: 0 };
      const zf = Math.log(from.zoom);
      const zt = Math.log(to.zoom);

      const arrive = () => {
        if (arrived) return;
        arrived = true;
        opts.onArrive?.();
      };

      if (duration <= 0) {
        Object.assign(cam, to);
        arrive();
        return;
      }

      tween.current = gsap.to(prog, {
        t: 1,
        duration,
        ease: "none",
        onUpdate: () => {
          const e = ease(prog.t);
          for (const k of KEYS) cam[k] = lerp(from[k], to[k], e);
          cam.zoom = Math.exp(lerp(zf, zt, e)) * (1 - dip * Math.sin(Math.PI * e));
          if (prog.t >= arriveAt) arrive();
        },
        onComplete: arrive,
      });
    };
    cameraController.jump = (to) => {
      tween.current?.kill();
      Object.assign(cam, to);
    };
    cameraController.isFlying = () => !!tween.current?.isActive();
    cameraController.ready = true;
    return () => {
      cameraController.ready = false;
      tween.current?.kill();
    };
  }, []);

  // ── Pointer parallax ────────────────────────────────────────────────────
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      parallax.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      parallax.current.y = (e.clientY / window.innerHeight) * 2 - 1;
    };
    window.addEventListener("pointermove", onMove);
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  // ── Pan / zoom / pinch ──────────────────────────────────────────────────
  useEffect(() => {
    const el = gl.domElement;
    const pointers = new Map<number, { x: number; y: number }>();
    let dragging = false;
    let travelled = 0;
    let pinch = 0;

    const interrupt = () => {
      tween.current?.kill();
      useCityStore.getState().markInteracted();
    };

    const groundMove = (sx: number, sy: number) => {
      // Screen-space shift (px) → ground-plane shift, keeping the target height.
      const { right, dir } = basis(cam.az, cam.el);
      const fwd = new Vector3(-dir.x, 0, -dir.z).normalize();
      cam.tx += right.x * (sx / cam.zoom) + fwd.x * (sy / cam.zoom / Math.sin(cam.el));
      cam.tz += right.z * (sx / cam.zoom) + fwd.z * (sy / cam.zoom / Math.sin(cam.el));
      cam.tx = Math.min(CITY_X1 + 6, Math.max(CITY_X0 - 6, cam.tx));
      cam.tz = Math.min(BOARD.z1 - 10, Math.max(BOARD.z0 + 10, cam.tz));
    };

    const zoomAt = (factor: number, mx: number, my: number) => {
      const { width, height } = sizeRef.current;
      const fit = fitZoom(width, height);
      const z0 = cam.zoom;
      const z1 = Math.min(
        fit * CAMERA.maxZoomFactor,
        Math.max(fit * CAMERA.minZoomFactor, z0 * factor),
      );
      const sx = mx - width / 2 + cam.offX;
      const sy = -(my - height / 2) + cam.offY;
      cam.zoom = z1;
      const k = z1 / z0 - 1;
      groundMove(sx * k, sy * k);
    };

    const onDown = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      travelled = 0;
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinch = Math.hypot(a.x - b.x, a.y - b.y);
      }
    };

    const onMove = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const cur = { x: e.clientX, y: e.clientY };
      pointers.set(e.pointerId, cur);
      if (pointers.size === 1) {
        const dx = cur.x - prev.x;
        const dy = cur.y - prev.y;
        travelled += Math.abs(dx) + Math.abs(dy);
        if (!dragging && travelled > 5) {
          dragging = true;
          interrupt();
          el.style.cursor = "grabbing";
        }
        if (dragging) groundMove(-dx, dy);
      } else if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch > 0) {
          interrupt();
          const r = el.getBoundingClientRect();
          zoomAt(d / pinch, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
        }
        pinch = d;
      }
    };

    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      if (pointers.size < 2) pinch = 0;
      if (pointers.size === 0) {
        dragging = false;
        el.style.cursor = "";
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      interrupt();
      const delta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
      zoomAt(Math.exp(-delta * 0.0016), e.offsetX, e.offsetY);
    };

    el.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      el.removeEventListener("wheel", onWheel);
    };
  }, [gl]);

  // ── Per-frame camera placement ──────────────────────────────────────────
  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    shared.uTime.value = t;

    const p = parallax.current;
    const k = Math.min(1, dt * 1.5);
    p.sx += (p.x - p.sx) * k;
    p.sy += (p.y - p.sy) * k;

    const amb = prefersReducedMotion() ? 0 : 1;
    const az = cam.az + amb * (Math.sin(t * 0.05) * 0.014 + p.sx * 0.018);
    const el = cam.el + amb * (Math.sin(t * 0.037) * 0.006 + p.sy * 0.01);
    const { dir, right, up } = basis(az, el);

    const tgt = target.current
      .set(cam.tx, cam.ty, cam.tz)
      .addScaledVector(right, cam.offX / cam.zoom)
      .addScaledVector(up, cam.offY / cam.zoom);
    camera.position.copy(tgt).addScaledVector(dir, CAMERA.distance);
    camera.lookAt(tgt);
    camera.zoom = cam.zoom;
    camera.updateProjectionMatrix();
  });

  return null;
}

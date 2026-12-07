import { useEffect, useLayoutEffect, useRef } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import gsap from "gsap";
import { cameraController, focusState, introState, overviewState } from "../city/camera";
import { INTRO } from "../city/config";
import { useCityFocus } from "../city/hooks";
import { prefersReducedMotion } from "../city/motion";
import { focusKey, resolvePath, type CityFocus } from "../city/navigation";
import { CityCanvas } from "../city/scene/CityCanvas";
import { shared } from "../city/scene/materials";
import { useCityStore, type IntroStage } from "../city/store";
import { Hud } from "../city/ui/Hud";
import { Markers } from "../city/ui/Markers";
import { Menu } from "../city/ui/Menu";
import { Panel } from "../city/ui/Panel";
import "../city/ui/Hud.css";

const viewport = () => [window.innerWidth, window.innerHeight] as const;

function targetFor(focus: CityFocus) {
  const [w, h] = viewport();
  const f = focus.sub ?? focus.location;
  return f ? focusState(f, w, h) : overviewState(w, h);
}

/** Wait until the canvas has mounted and registered the camera controller. */
function whenCameraReady(cb: () => void) {
  let raf = 0;
  const tick = () => {
    if (cameraController.ready) cb();
    else raf = requestAnimationFrame(tick);
  };
  tick();
  return () => cancelAnimationFrame(raf);
}

export default function CityPage() {
  const { pathname } = useLocation();
  const valid = resolvePath(pathname);
  const focus = useCityFocus();
  const key = focusKey(focus);
  const stage = useCityStore((s) => s.stage);
  const webgl = useCityStore((s) => s.webgl);
  const intro = useRef<gsap.core.Tween | null>(null);
  const skipped = useRef(false);
  const focusRef = useRef(focus);

  useLayoutEffect(() => {
    focusRef.current = focus;
  });

  // ── Construction intro ────────────────────────────────────────────────────
  useEffect(() => {
    const { setStage } = useCityStore.getState();
    if (!webgl) {
      setStage("ready");
      return;
    }
    return whenCameraReady(() => {
      const [w, h] = viewport();
      if (prefersReducedMotion() || skipped.current) {
        shared.uIntro.value = 100;
        cameraController.jump(overviewState(w, h));
        setStage("ready");
        return;
      }

      cameraController.jump(introState(w, h));
      cameraController.flyTo(overviewState(w, h), {
        duration: INTRO.end,
        ease: "power2.inOut",
      });

      shared.uIntro.value = 0;
      setStage("building");
      const clock = { t: 0 };
      const stageAt = (t: number): IntroStage =>
        t >= INTRO.end ? "ready" : t >= INTRO.labels ? "labels" : t >= INTRO.markers ? "markers" : "building";

      intro.current = gsap.to(clock, {
        t: INTRO.end + 1.5,
        duration: INTRO.end + 1.5,
        ease: "none",
        onUpdate: () => {
          shared.uIntro.value = clock.t;
          const next = stageAt(clock.t);
          if (useCityStore.getState().stage !== next) setStage(next);
        },
        onComplete: () => {
          shared.uIntro.value = 100;
          setStage("ready");
        },
      });
    });
  }, [webgl]);

  useEffect(() => () => void intro.current?.kill(), []);

  const skipIntro = () => {
    skipped.current = true;
    const tl = intro.current;
    if (!tl) return; // not started yet — the intro effect will honour `skipped`
    cameraController.jump(overviewState(...viewport()));
    tl.progress(1);
  };

  // ── Travel between places ─────────────────────────────────────────────────
  useEffect(() => {
    if (stage !== "ready" || !valid) return;
    const { setArrived } = useCityStore.getState();
    setArrived(null);

    const place = focus.sub ?? focus.location;
    if (place) {
      const radius = focus.sub ? 3.4 : (focus.location?.clearRadius ?? 6);
      gsap.to(shared.uFocus.value, {
        x: place.focus[0],
        y: place.focus[2],
        z: radius,
        duration: 0.9,
        ease: "power2.inOut",
      });
    }
    gsap.to(shared.uFocusAmt, {
      value: place ? 1 : 0,
      duration: place ? 1.1 : 0.7,
      ease: "power2.inOut",
    });

    if (!webgl) {
      setArrived(key);
      return;
    }
    cameraController.flyTo(targetFor(focus), {
      onArrive: () => useCityStore.getState().setArrived(key),
    });
    // `focus` is derived from `key`
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, stage, webgl]);

  // ── Keep the framing correct when the viewport changes ───────────────────
  useEffect(() => {
    let timer = 0;
    const onResize = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (useCityStore.getState().stage !== "ready") return;
        cameraController.flyTo(targetFor(focusRef.current), { duration: 0.5 });
      }, 120);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      window.clearTimeout(timer);
    };
  }, []);

  if (!valid) {
    const first = pathname.split("/").filter(Boolean)[0];
    const parent = first && resolvePath(`/${first}`) ? `/${first}` : "/";
    return <Navigate to={parent} replace />;
  }

  return (
    <main className={`city ${focus.location ? "is-focused" : ""}`}>
      <CityCanvas />
      <Markers />
      <Panel />
      <Menu />
      <Hud onSkip={skipIntro} />
      <Outlet />
    </main>
  );
}

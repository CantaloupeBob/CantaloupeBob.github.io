import { create } from "zustand";

export type IntroStage =
  | "waiting"
  | "building"
  | "markers"
  | "labels"
  | "ready";

interface CityState {
  stage: IntroStage;
  /** Focus key the camera has (nearly) arrived at; panels open on arrival. */
  arrivedKey: string | null;
  hovered: string | null;
  menuOpen: boolean;
  interacted: boolean;
  webgl: boolean;
  setStage: (stage: IntroStage) => void;
  setArrived: (key: string | null) => void;
  setHovered: (key: string | null) => void;
  setMenuOpen: (open: boolean) => void;
  markInteracted: () => void;
  setWebgl: (ok: boolean) => void;
}

export const useCityStore = create<CityState>()((set) => ({
  stage: "waiting",
  arrivedKey: null,
  hovered: null,
  menuOpen: false,
  interacted: false,
  webgl: true,
  setStage: (stage) => set({ stage }),
  setArrived: (arrivedKey) => set({ arrivedKey }),
  setHovered: (hovered) => set({ hovered }),
  setMenuOpen: (menuOpen) => set({ menuOpen }),
  markInteracted: () => set({ interacted: true }),
  setWebgl: (webgl) => set({ webgl }),
}));

export const stageAtLeast = (stage: IntroStage, min: IntroStage) => {
  const order: IntroStage[] = ["waiting", "building", "markers", "labels", "ready"];
  return order.indexOf(stage) >= order.indexOf(min);
};

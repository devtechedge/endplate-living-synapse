import { create } from "zustand";
import {
  DURATION,
  STAGES,
  type CameraMode,
  type Condition,
  type Speed,
  adjacentStageTime,
  clamp,
  clampTime,
  stageIndexForTime,
  timeForStage,
} from "./timeline";

export type Mode = "playing" | "paused";
export type TourState = "off" | "running" | "paused";

export interface EndplateState {
  mode: Mode;
  t: number;
  stage: number;
  speed: Speed;
  stimulusHz: number;
  condition: Condition;
  cutaway: boolean;
  labels: boolean;
  camera: CameraMode;
  cameraNonce: number;
  atlasOpen: boolean;
  tour: TourState;
  tourStep: number;
  mobilePanel: "collapsed" | "open";
  tracesOpen: boolean;
  reducedMotion: boolean;
  ready: boolean;

  play: () => void;
  pause: () => void;
  togglePlay: () => void;
  restart: () => void;
  fire: () => void;
  seek: (t: number) => void;
  jumpToStage: (index: number) => void;
  nextStage: () => void;
  prevStage: () => void;
  setSpeed: (speed: Speed) => void;
  setStimulusHz: (hz: number) => void;
  setCondition: (condition: Condition) => void;
  toggleCondition: () => void;
  toggleCutaway: () => void;
  setCutaway: (cutaway: boolean) => void;
  toggleLabels: () => void;
  setCamera: (camera: CameraMode) => void;
  resetView: () => void;
  openAtlas: () => void;
  closeAtlas: () => void;
  startTour: () => void;
  advanceTour: () => void;
  pauseTour: () => void;
  stopTour: () => void;
  setMobilePanel: (panel: "collapsed" | "open") => void;
  toggleTraces: () => void;
  setReducedMotion: (value: boolean) => void;
  setReady: (value: boolean) => void;
}

export const useEndplate = create<EndplateState>((set, get) => ({
  mode: "playing",
  t: 0,
  stage: 0,
  speed: 1,
  stimulusHz: 1,
  condition: "healthy",
  cutaway: true,
  labels: true,
  camera: "overview",
  cameraNonce: 0,
  atlasOpen: false,
  tour: "off",
  tourStep: 0,
  mobilePanel: "collapsed",
  tracesOpen: false,
  reducedMotion: false,
  ready: false,

  play: () => set({ mode: "playing" }),
  pause: () => set({ mode: "paused" }),
  togglePlay: () => set((s) => ({ mode: s.mode === "playing" ? "paused" : "playing" })),
  restart: () =>
    set((s) => ({
      t: 0,
      stage: 0,
      mode: s.mode === "playing" ? "playing" : "paused",
      tour: s.tour === "running" ? "off" : s.tour,
    })),
  fire: () =>
    set((s) => ({
      t: 0,
      stage: 0,
      mode: "playing",
      tour: s.tour === "running" ? "off" : s.tour,
    })),
  seek: (value) => {
    const t = clampTime(value);
    set({ t, stage: stageIndexForTime(t), tour: get().tour === "running" ? "off" : get().tour });
  },
  jumpToStage: (index) => {
    const i = clamp(Math.round(index), 0, STAGES.length - 1);
    const t = timeForStage(i);
    set({ t, stage: i, tour: get().tour === "running" ? "off" : get().tour });
  },
  nextStage: () => {
    const s = get();
    const t = adjacentStageTime(s.t, 1);
    set({ t, stage: stageIndexForTime(t) });
  },
  prevStage: () => {
    const s = get();
    const t = adjacentStageTime(s.t, -1);
    set({ t, stage: stageIndexForTime(t) });
  },
  setSpeed: (speed) => set({ speed }),
  setStimulusHz: (hz) => set({ stimulusHz: clamp(Math.round(hz * 2) / 2, 1, 40) }),
  setCondition: (condition) => set({ condition }),
  toggleCondition: () =>
    set((s) => ({ condition: s.condition === "healthy" ? "myasthenia" : "healthy" })),
  toggleCutaway: () => set((s) => ({ cutaway: !s.cutaway })),
  setCutaway: (cutaway) => set({ cutaway }),
  toggleLabels: () => set((s) => ({ labels: !s.labels })),
  setCamera: (camera) => set((s) => ({ camera, cameraNonce: s.cameraNonce + 1 })),
  resetView: () => set((s) => ({ camera: "overview", cameraNonce: s.cameraNonce + 1 })),
  openAtlas: () => set({ atlasOpen: true }),
  closeAtlas: () => set({ atlasOpen: false }),
  startTour: () =>
    set({
      tour: "running",
      tourStep: 0,
      mode: "playing",
      speed: 0.5,
      t: 0,
      stage: 0,
      camera: "overview",
      cameraNonce: get().cameraNonce + 1,
      atlasOpen: false,
      mobilePanel: "collapsed",
    }),
  advanceTour: () => {
    const s = get();
    if (s.tour !== "running") return;
    const next = s.tourStep + 1;
    if (next >= STAGES.length) {
      set({ tour: "paused", mode: "paused" });
      return;
    }
    const stage = STAGES[next];
    set({
      tourStep: next,
      t: stage.start,
      stage: next,
      camera: stage.camera,
      cameraNonce: s.cameraNonce + 1,
      mode: "playing",
    });
  },
  pauseTour: () => {
    if (get().tour === "running") set({ tour: "paused" });
  },
  stopTour: () => set({ tour: "off" }),
  setMobilePanel: (mobilePanel) => set({ mobilePanel }),
  toggleTraces: () => set((s) => ({ tracesOpen: !s.tracesOpen })),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  setReady: (ready) => set({ ready }),
}));

/** Advance the loop clock (called from the RAF driver in App). */
export function tickTimeline(dtSeconds: number): void {
  const s = useEndplate.getState();
  if (s.mode !== "playing" || !s.ready) return;
  const dt = clamp(dtSeconds, 0, 0.1) * s.speed;
  const t = (s.t + dt) % DURATION;
  const stage = stageIndexForTime(t);
  if (stage !== s.stage) {
    useEndplate.setState({ t, stage });
  } else {
    useEndplate.setState({ t });
  }
}

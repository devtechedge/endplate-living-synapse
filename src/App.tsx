import { useCallback, useEffect, useMemo, useState } from "react";
import { Suspense } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { loadStaticData } from "./data/static";
import type { StaticData } from "./data/types";
import { isLowQuality } from "./quality";
import { Scene } from "./scene/Scene";
import { getActiveLabels, LabelsLayer } from "./scene/LabelProjector";
import { STAGES, clamp } from "./state/timeline";
import { tickTimeline, useEndplate } from "./state/store";
import { AtlasDrawer } from "./ui/AtlasDrawer";
import { CameraChips } from "./ui/CameraChips";
import { ControlDock } from "./ui/ControlDock";
import { ErrorBoundary } from "./ui/ErrorBoundary";
import { LoadingOverlay } from "./ui/LoadingOverlay";
import { SceneFallback } from "./ui/SceneFallback";
import { SignalStrip } from "./ui/SignalStrip";
import { MobileStageTabs, StageRail } from "./ui/StageRail";
import { TopBar } from "./ui/TopBar";
import { TourBadge } from "./ui/TourBadge";

function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => {
    if (typeof window === "undefined") return false;
    return window.matchMedia(query).matches;
  });
  useEffect(() => {
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    onChange();
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, [query]);
  return matches;
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || target.isContentEditable;
}

export default function App() {
  const [data, setData] = useState<StaticData | null>(null);
  const [dataError, setDataError] = useState<string | null>(null);
  const [sceneReady, setSceneReady] = useState(false);
  const [sceneFailed, setSceneFailed] = useState(false);
  const [sceneError, setSceneError] = useState<string | null>(null);

  const labelsOn = useEndplate((s) => s.labels);
  const cameraMode = useEndplate((s) => s.camera);
  const mobilePanel = useEndplate((s) => s.mobilePanel);
  const tour = useEndplate((s) => s.tour);
  const tourStep = useEndplate((s) => s.tourStep);
  const isMobile = useMediaQuery("(max-width: 820px)");
  const lowQuality = isLowQuality();

  const activeLabels = useMemo(
    () => (data ? getActiveLabels(data.anchors, cameraMode, labelsOn, isMobile) : []),
    [data, cameraMode, labelsOn, isMobile],
  );

  // Load generated JSON data alongside the GLB.
  useEffect(() => {
    let cancelled = false;
    loadStaticData()
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch((err: unknown) => {
        if (!cancelled) setDataError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Main loop clock.
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      tickTimeline(dt);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  // Reduced motion preference.
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const apply = () => useEndplate.getState().setReducedMotion(mq.matches);
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  // Guided tour: advance when the current stage's playback window completes.
  useEffect(() => {
    if (tour !== "running") return;
    const stage = STAGES[tourStep] ?? STAGES[0];
    const ms = clamp(((stage.end - stage.start) / 0.25) * 1000 + 3500, 5500, 24000);
    const timer = window.setTimeout(() => {
      useEndplate.getState().advanceTour();
    }, ms);
    const onInput = (event: Event) => {
      if (event.type === "keydown" && (event as KeyboardEvent).key === "Escape") return;
      useEndplate.getState().pauseTour();
    };
    window.addEventListener("pointerdown", onInput, true);
    window.addEventListener("keydown", onInput, true);
    window.addEventListener("wheel", onInput, { capture: true, passive: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("pointerdown", onInput, true);
      window.removeEventListener("keydown", onInput, true);
      window.removeEventListener("wheel", onInput, true);
    };
  }, [tour, tourStep]);

  // Keyboard shortcuts.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const s = useEndplate.getState();
      const target = e.target;
      if (isTypingTarget(target)) {
        if (e.key === "Escape") (target as HTMLElement).blur();
        return;
      }
      if (e.key === "Escape") {
        if (s.atlasOpen) s.closeAtlas();
        else if (s.tour !== "off") s.stopTour();
        return;
      }
      if (s.atlasOpen) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const onButton = target instanceof HTMLElement && (target.tagName === "BUTTON" || target.tagName === "A");
      switch (e.key) {
        case " ":
          if (onButton) return;
          e.preventDefault();
          s.fire();
          break;
        case "p":
        case "P":
          s.togglePlay();
          break;
        case "r":
        case "R":
          s.restart();
          break;
        case "ArrowRight":
          e.preventDefault();
          s.nextStage();
          break;
        case "ArrowLeft":
          e.preventDefault();
          s.prevStage();
          break;
        case "1":
          s.setCamera("overview");
          break;
        case "2":
          s.setCamera("axon");
          break;
        case "3":
          s.setCamera("bouton");
          break;
        case "4":
          s.setCamera("cleft");
          break;
        case "5":
          s.setCamera("sarcomere");
          break;
        case "0":
          s.resetView();
          break;
        case "c":
        case "C":
          s.toggleCutaway();
          break;
        case "l":
        case "L":
          s.toggleLabels();
          break;
        default:
          break;
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const handleReady = useCallback(() => setSceneReady(true), []);
  const handleError = useCallback((error: Error) => {
    setSceneFailed(true);
    setSceneError(error.message || "Unknown WebGL error");
  }, []);

  const ready = Boolean(data) && sceneReady && !sceneFailed;
  const loaderVisible = !sceneFailed && !ready;

  if (dataError) {
    return (
      <div className="boot-error">
        <div className="boot-error__card paper">
          <span className="micro">ENDPLATE · BOOT ERROR</span>
          <h1>The specimen data could not be loaded.</h1>
          <p>{dataError}</p>
          <button type="button" className="btn btn--fire" onClick={() => window.location.reload()}>
            Reload
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="app" data-ready={ready} data-mobile-open={mobilePanel === "open"}>
      <div
        className="canvas-wrap"
        role="img"
        aria-label="Interactive 3D macro scene of a human neuromuscular junction: a myelinated motor axon with synaptic boutons above the folded motor endplate of a striated muscle fibre. Use the camera presets, stage rail and controls to explore."
      >
        {data ? (
          <ErrorBoundary
            onError={handleError}
            fallback={<SceneFallback reason={sceneError ?? undefined} />}
          >
            <div className="canvas-host">
              <Suspense fallback={null}>
                <Canvas
                  dpr={lowQuality ? 1 : isMobile ? [1, 1.5] : [1, 1.75]}
                  gl={{
                    antialias: false,
                    powerPreference: lowQuality ? "default" : "high-performance",
                    alpha: false,
                    stencil: false,
                  }}
                  camera={{ fov: 28, near: 0.1, far: 90, position: [0.3, 1.36, 12.9] }}
                  onCreated={({ gl }) => {
                    gl.toneMapping = THREE.ACESFilmicToneMapping;
                    gl.toneMappingExposure = 1.08;
                    gl.outputColorSpace = THREE.SRGBColorSpace;
                  }}
                >
                  <Scene data={data} labels={activeLabels} onReady={handleReady} />
                </Canvas>
              </Suspense>
            </div>
          </ErrorBoundary>
        ) : null}
        <LabelsLayer items={activeLabels} />
        <div className="ui-shade" aria-hidden="true" />
      </div>

      <TopBar />
      <CameraChips />
      <StageRail />
      <TourBadge />

      <div className="bottom-cluster" data-mobile-open={mobilePanel === "open"}>
        <MobileStageTabs />
        <SignalStrip />
        <ControlDock />
      </div>

      <AtlasDrawer />
      <LoadingOverlay visible={loaderVisible} />
    </div>
  );
}

import type { CSSProperties } from "react";
import { STAGES, type Speed, twitchLabel } from "../state/timeline";
import { useEndplate } from "../state/store";
import { STIMULUS_COPY } from "../data/science";

const SPEEDS: Speed[] = [1, 0.5, 0.25, 0.1];

function PlayIcon({ playing }: { playing: boolean }) {
  return playing ? (
    <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
      <rect x="5" y="4" width="3.4" height="12" rx="1" fill="currentColor" />
      <rect x="11.6" y="4" width="3.4" height="12" rx="1" fill="currentColor" />
    </svg>
  ) : (
    <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
      <path d="M6 3.6 16 10 6 16.4V3.6Z" fill="currentColor" />
    </svg>
  );
}

export function ControlDock() {
  const mode = useEndplate((s) => s.mode);
  const speed = useEndplate((s) => s.speed);
  const stimulusHz = useEndplate((s) => s.stimulusHz);
  const condition = useEndplate((s) => s.condition);
  const cutaway = useEndplate((s) => s.cutaway);
  const labels = useEndplate((s) => s.labels);
  const stage = useEndplate((s) => s.stage);
  const tour = useEndplate((s) => s.tour);
  const mobilePanel = useEndplate((s) => s.mobilePanel);

  const fire = useEndplate((s) => s.fire);
  const togglePlay = useEndplate((s) => s.togglePlay);
  const restart = useEndplate((s) => s.restart);
  const setSpeed = useEndplate((s) => s.setSpeed);
  const setStimulusHz = useEndplate((s) => s.setStimulusHz);
  const setCondition = useEndplate((s) => s.setCondition);
  const toggleCutaway = useEndplate((s) => s.toggleCutaway);
  const toggleLabels = useEndplate((s) => s.toggleLabels);
  const resetView = useEndplate((s) => s.resetView);
  const startTour = useEndplate((s) => s.startTour);
  const stopTour = useEndplate((s) => s.stopTour);
  const setMobilePanel = useEndplate((s) => s.setMobilePanel);

  const label = twitchLabel(stimulusHz);
  const stimProgress = `${((stimulusHz - 1) / 39) * 100}%`;
  const currentStage = STAGES[stage] ?? STAGES[0];
  const panelOpen = mobilePanel === "open";

  return (
    <section
      className="dock paper"
      aria-label="Specimen controls"
      data-open={panelOpen}
    >
      {/* Mobile-only compact header; hidden on desktop by CSS */}
      <div className="dock__mobile-head">
        <div className="dock__now">
          <span className="micro">NOW · {String(stage + 1).padStart(2, "0")}/06</span>
          <strong>{currentStage.shortName}</strong>
        </div>
        <div className="dock__mobile-actions">
          <button type="button" className="btn btn--fire btn--fire-compact" onClick={fire} aria-label="Fire an action potential">
            <span className="fire-dot" aria-hidden="true" />
            Fire
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={togglePlay}
            aria-label={mode === "playing" ? "Pause the loop" : "Play the loop"}
            aria-pressed={mode === "playing"}
          >
            <PlayIcon playing={mode === "playing"} />
          </button>
          <button
            type="button"
            className="btn btn--ghost btn--sheet"
            onClick={() => setMobilePanel(panelOpen ? "collapsed" : "open")}
            aria-expanded={panelOpen}
            aria-controls="dock-details"
            data-testid="mobile-controls-toggle"
          >
            {panelOpen ? "Close" : "Controls"}
            <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true" style={{ transform: panelOpen ? "rotate(180deg)" : undefined }}>
              <path d="M5 12.5 10 7.5l5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </div>

      <div className="dock__details" id="dock-details">
        <div className="dock__head">
          <span className="micro">STIMULATE</span>
          <span className="dock__state">
            <span className="dock__state-dot" data-playing={mode === "playing"} aria-hidden="true" />
            {mode === "playing" ? "Running" : "Paused"} · {speed}×
          </span>
        </div>

        <button
          type="button"
          className="btn btn--fire dock__fire-desktop"
          onClick={fire}
          aria-label="Fire an action potential"
        >
          <span className="fire-dot" aria-hidden="true" />
          <span className="fire-label">Fire</span>
          <span className="fire-sub">action potential</span>
          <kbd>Space</kbd>
        </button>

        <div className="dock__transport">
          <button
            type="button"
            className="btn btn--ghost btn--half"
            onClick={togglePlay}
            aria-label={mode === "playing" ? "Pause the loop" : "Play the loop"}
            aria-pressed={mode === "playing"}
          >
            <PlayIcon playing={mode === "playing"} />
            {mode === "playing" ? "Pause" : "Play"}
            <kbd>P</kbd>
          </button>
          <button type="button" className="btn btn--ghost btn--half" onClick={restart} aria-label="Restart from rest">
            <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true">
              <path d="M4.5 10a5.5 5.5 0 1 0 1.7-4M4.5 4.4V8H8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            Restart
            <kbd>R</kbd>
          </button>
        </div>

        <div className="field">
          <div className="field__label">
            <span className="micro">SPEED</span>
            <span className="field__value">{speed}×</span>
          </div>
          <div className="segmented" role="group" aria-label="Playback speed">
            {SPEEDS.map((s) => (
              <button
                key={s}
                type="button"
                data-active={speed === s}
                aria-pressed={speed === s}
                onClick={() => setSpeed(s)}
              >
                {s}×
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <div className="field__label">
            <label htmlFor="stim-rate" className="micro">
              STIMULUS RATE
            </label>
            <span className="field__value">{stimulusHz.toFixed(1)} Hz</span>
          </div>
          <input
            id="stim-rate"
            className="range"
            type="range"
            min={1}
            max={40}
            step={0.5}
            value={stimulusHz}
            style={{ "--progress": stimProgress } as CSSProperties}
            onChange={(e) => setStimulusHz(parseFloat(e.target.value))}
            aria-valuetext={`${stimulusHz.toFixed(1)} hertz, ${label}`}
          />
          <div className="field__hint">
            <strong>{label}</strong> · {STIMULUS_COPY[label]}
          </div>
        </div>

        <div className="field">
          <div className="field__label">
            <span className="micro">CONDITION</span>
            <span className="field__value">{condition === "healthy" ? "Physiological" : "Simplified"}</span>
          </div>
          <div className="segmented segmented--wide" role="group" aria-label="Condition">
            <button
              type="button"
              data-active={condition === "healthy"}
              aria-pressed={condition === "healthy"}
              onClick={() => setCondition("healthy")}
            >
              Healthy
            </button>
            <button
              type="button"
              data-active={condition === "myasthenia"}
              aria-pressed={condition === "myasthenia"}
              onClick={() => setCondition("myasthenia")}
            >
              Myasthenia gravis
            </button>
          </div>
          <div className="field__hint">
            {condition === "healthy"
              ? "Full receptor field; endplate potential comfortably above threshold."
              : "Simplified: ~70% fewer available ACh receptors, weaker endplate potential and contraction."}
          </div>
        </div>

        <div className="dock__toggles">
          <button
            type="button"
            className="toggle-btn"
            data-testid="cutaway-toggle"
            data-active={cutaway}
            aria-pressed={cutaway}
            onClick={toggleCutaway}
            title="Toggle cutaway / intact presynaptic membrane"
          >
            <span className="toggle-btn__dot" aria-hidden="true" />
            {cutaway ? "Cutaway" : "Intact"}
            <kbd>C</kbd>
          </button>
          <button
            type="button"
            className="toggle-btn"
            data-testid="labels-toggle"
            data-active={labels}
            aria-pressed={labels}
            onClick={toggleLabels}
            title="Show or hide anatomical labels"
          >
            <span className="toggle-btn__dot" aria-hidden="true" />
            Labels
            <kbd>L</kbd>
          </button>
          <button type="button" className="toggle-btn" onClick={resetView} title="Reset camera to Overview">
            <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
              <circle cx="10" cy="10" r="5.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <path d="M10 2.5v3M10 14.5v3M2.5 10h3M14.5 10h3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            Reset view
            <kbd>0</kbd>
          </button>
          <button
            type="button"
            className="toggle-btn toggle-btn--tour"
            data-active={tour === "running"}
            onClick={tour === "running" ? stopTour : startTour}
            title="Six-step guided tour"
          >
            <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
              <path d="M10 3.2 12 7.6l4.8.5-3.6 3.2 1 4.7L10 13.6 5.8 16l1-4.7L3.2 8.1 8 7.6 10 3.2Z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
            </svg>
            {tour === "running" ? "End tour" : "Guided tour"}
          </button>
        </div>
      </div>
    </section>
  );
}

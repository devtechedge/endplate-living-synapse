import { useMemo } from "react";
import type { CSSProperties } from "react";
import { STAGES, buildTraces, computePhysiology, twitchLabel } from "../state/timeline";
import { useEndplate } from "../state/store";
import { STIMULUS_COPY } from "../data/science";

const W = 300;
const H = 64;
const PAD = 6;

function buildPath(values: number[], max: number): string {
  const n = values.length;
  return values
    .map((v, i) => {
      const x = (i / (n - 1)) * W;
      const y = H - PAD - (v / max) * (H - PAD * 2);
      return `${i === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(" ");
}

interface TraceProps {
  id: string;
  label: string;
  unit: string;
  values: number[];
  max: number;
  color: string;
  t: number;
  current: number;
}

function Trace({ id, label, unit, values, max, color, t, current }: TraceProps) {
  const d = useMemo(() => buildPath(values, max), [values, max]);
  const area = `${d} L${W},${H} L0,${H} Z`;
  const x = (t / 12) * W;
  const y = H - PAD - Math.min(1, current / max) * (H - PAD * 2);
  return (
    <div className="trace" data-testid={`trace-${id}`}>
      <div className="trace__head">
        <span className="trace__label">{label}</span>
        <span className="trace__unit">{unit}</span>
      </div>
      <svg className="trace__svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`${label} trace`}>
        <defs>
          <linearGradient id={`trace-fill-${id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1="0" y1={H - PAD} x2={W} y2={H - PAD} className="trace__baseline" />
        <path d={area} fill={`url(#trace-fill-${id})`} />
        <path d={d} fill="none" stroke={color} strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <line x1={x} y1="2" x2={x} y2={H - 2} stroke="#5a1420" strokeOpacity="0.45" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        <circle cx={x} cy={y} r="3.4" fill={color} stroke="#f5ecda" strokeWidth="1.2" />
      </svg>
    </div>
  );
}

export function SignalStrip() {
  const t = useEndplate((s) => s.t);
  const stage = useEndplate((s) => s.stage);
  const stimulusHz = useEndplate((s) => s.stimulusHz);
  const condition = useEndplate((s) => s.condition);
  const mode = useEndplate((s) => s.mode);
  const tracesOpen = useEndplate((s) => s.tracesOpen);
  const toggleTraces = useEndplate((s) => s.toggleTraces);
  const seek = useEndplate((s) => s.seek);
  const pause = useEndplate((s) => s.pause);

  const traces = useMemo(() => buildTraces(stimulusHz, condition), [stimulusHz, condition]);
  const phys = computePhysiology(t, stimulusHz, condition);
  const current = STAGES[stage] ?? STAGES[0];
  const label = twitchLabel(stimulusHz);
  const idx = Math.min(traces.samples - 1, Math.max(0, Math.round((t / 12) * (traces.samples - 1))));
  const progress = `${(t / 12) * 100}%`;

  return (
    <section
      className="signal-strip paper"
      aria-label="Signal strip and timeline"
      data-traces={tracesOpen}
    >
      <div className="strip__top">
        <div className="strip__stage">
          <span className="micro">
            SIGNAL STRIP · STAGE {String(stage + 1).padStart(2, "0")} / 06
          </span>
          <h2 className="strip__title">{current.name}</h2>
          <p className="strip__caption">{current.caption}</p>
        </div>
        <div className="strip__meta">
          <span className="pill" data-tone="amber">
            <span className="pill__dot" aria-hidden="true" />
            {label}
          </span>
          <span className="strip__time" aria-label={`Time ${t.toFixed(1)} of 12 seconds`}>
            {t.toFixed(1).padStart(4, "0")} <span>/ 12.0 s</span>
          </span>
          <button
            type="button"
            className="strip__traces-toggle"
            aria-expanded={tracesOpen}
            onClick={toggleTraces}
          >
            {tracesOpen ? "Hide traces" : "Show traces"}
          </button>
        </div>
      </div>

      <p className="strip__hint">{STIMULUS_COPY[label]}</p>

      <div className="strip__traces">
        <Trace
          id="membrane"
          label="MEMBRANE POTENTIAL"
          unit="schematic"
          values={traces.membrane}
          max={traces.membraneMax}
          color="#5a1420"
          t={t}
          current={traces.membrane[idx]}
        />
        <Trace
          id="calcium"
          label="CYTOSOLIC Ca²⁺"
          unit="schematic"
          values={traces.calcium}
          max={traces.calciumMax}
          color="#b8791f"
          t={t}
          current={traces.calcium[idx]}
        />
        <Trace
          id="tension"
          label="TENSION"
          unit="normalised"
          values={traces.tension}
          max={traces.tensionMax}
          color="#2f8f78"
          t={t}
          current={phys.tension}
        />
      </div>

      <div className="strip__scrub">
        <label className="sr-only" htmlFor="timeline-scrubber">
          Timeline scrubber, seconds
        </label>
        <input
          id="timeline-scrubber"
          type="range"
          min={0}
          max={12}
          step={0.01}
          value={t}
          style={{ "--progress": progress } as CSSProperties}
          onPointerDown={() => pause()}
          onChange={(e) => seek(parseFloat(e.target.value))}
        />
        <div className="strip__ticks" aria-hidden="true">
          {STAGES.map((s) => (
            <span key={s.id} style={{ left: `${(s.start / 12) * 100}%` }} />
          ))}
          <span className="strip__ticks-end" />
        </div>
        <div className="strip__status">
          <span>{mode === "playing" ? "LIVE LOOP" : "PAUSED"}</span>
          <span>{condition === "healthy" ? "Healthy" : "Myasthenia gravis · simplified"}</span>
        </div>
      </div>
    </section>
  );
}

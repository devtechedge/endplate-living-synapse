/**
 * Deterministic timeline and simplified neuromuscular physiology model.
 *
 * The 12 s loop is a slow-motion replay of one signalling episode:
 *   0.0–1.0 s   Rest
 *   1.0–3.0 s   Depolarisation (axon pulse; presynaptic Ca²⁺ channels open)
 *   3.0–4.5 s   Ca²⁺ influx and vesicle priming
 *   4.5–6.0 s   Vesicle fusion and ACh release
 *   6.0–7.0 s   ACh binding, endplate potential, T-tubule / SR Ca²⁺ release
 *   7.0–12.0 s  Contraction and clearance
 *
 * The stimulus-rate control (1–40 Hz) drives a pulse train inside the
 * contraction window. A Hill-type saturation of a twitch kernel produces
 * discrete twitches at low rates and fused tetanus at high rates.
 */

export const FPS = 24;
export const FRAMES = 288;
export const DURATION = 12;
export const DURATION_FRAMES = FRAMES;

export type StageId =
  | "rest"
  | "depolarisation"
  | "calcium"
  | "fusion"
  | "binding"
  | "contraction";

export type CameraId = "overview" | "axon" | "bouton" | "cleft" | "sarcomere";
export type CameraMode = CameraId | "free";
export type Condition = "healthy" | "myasthenia";
export type Speed = 0.1 | 0.25 | 0.5 | 1;

export interface Stage {
  id: StageId;
  index: number;
  name: string;
  shortName: string;
  start: number;
  end: number;
  camera: CameraId;
  caption: string;
  detail: string;
}

export const STAGES: Stage[] = [
  {
    id: "rest",
    index: 0,
    name: "Rest",
    shortName: "Rest",
    start: 0,
    end: 1.0,
    camera: "overview",
    caption: "The junction is poised. Vesicles wait in the amber pool above the folds.",
    detail:
      "At rest, the motor endplate is held near −70 mV. Synaptic vesicles cluster in the bouton; ACh receptors wait on the crests of the junctional folds.",
  },
  {
    id: "depolarisation",
    index: 1,
    name: "Depolarisation",
    shortName: "Depolarisation",
    start: 1.0,
    end: 3.0,
    camera: "axon",
    caption: "An action potential sweeps down the myelinated axon to the terminal.",
    detail:
      "Voltage-gated Na⁺ channels regenerate the impulse at each node of Ranvier. At the bouton, depolarisation opens P/Q-type Ca²⁺ channels.",
  },
  {
    id: "calcium",
    index: 2,
    name: "Ca²⁺ Influx",
    shortName: "Ca²⁺ Influx",
    start: 3.0,
    end: 4.5,
    camera: "bouton",
    caption: "Calcium enters the bouton and primes vesicles for release.",
    detail:
      "Ca²⁺ floods the presynaptic terminal. The calcium sensor synaptotagmin triggers SNARE-mediated fusion of docked vesicles at the active zone.",
  },
  {
    id: "fusion",
    index: 3,
    name: "Vesicle Fusion",
    shortName: "Vesicle Fusion",
    start: 4.5,
    end: 6.0,
    camera: "bouton",
    caption: "Vesicles fuse and acetylcholine spills into the synaptic cleft.",
    detail:
      "Fusing vesicles release ACh into the ~20 nm cleft (widened here for legibility). AChE tethers begin to clear the transmitter.",
  },
  {
    id: "binding",
    index: 4,
    name: "ACh Binding",
    shortName: "ACh Binding",
    start: 6.0,
    end: 7.0,
    camera: "cleft",
    caption: "ACh opens nicotinic receptors; the endplate depolarises and T-tubules fire.",
    detail:
      "ACh binds pentameric nACh receptors on the fold crests. Na⁺ influx produces an endplate potential that travels into the T-tubules and triggers SR Ca²⁺ release.",
  },
  {
    id: "contraction",
    index: 5,
    name: "Contraction & Clearance",
    shortName: "Contraction",
    start: 7.0,
    end: 12.0,
    camera: "sarcomere",
    caption: "Sarcomeres shorten; AChE clears ACh and the fibre relaxes.",
    detail:
      "Ca²⁺ binds troponin C, exposing myosin-binding sites on actin. Z-discs move inward as the I-band and H-zone narrow. AChE hydrolyses ACh and SERCA re-sequesters Ca²⁺.",
  },
];

export const STAGE_STARTS = STAGES.map((s) => s.start);

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function clampTime(t: number): number {
  if (!Number.isFinite(t)) return 0;
  return ((t % DURATION) + DURATION) % DURATION;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge0 === edge1) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function gaussian(x: number, center: number, width: number): number {
  const d = (x - center) / width;
  return Math.exp(-0.5 * d * d);
}

export function frameForTime(t: number): number {
  return clampTime(t) * FPS;
}

export function timeForFrame(frame: number): number {
  return clamp(frame / FPS, 0, DURATION);
}

export function stageIndexForTime(t: number): number {
  const c = clampTime(t);
  for (let i = STAGES.length - 1; i >= 0; i--) {
    if (c >= STAGES[i].start) return i;
  }
  return 0;
}

export function stageForTime(t: number): Stage {
  return STAGES[stageIndexForTime(t)];
}

export function stageProgress(t: number): number {
  const s = stageForTime(t);
  return clamp((clampTime(t) - s.start) / (s.end - s.start), 0, 1);
}

export function timeForStage(index: number): number {
  const i = clamp(Math.round(index), 0, STAGES.length - 1);
  return STAGES[i].start;
}

/** Next/previous stage boundary for arrow-key stepping. */
export function adjacentStageTime(t: number, direction: 1 | -1): number {
  const c = clampTime(t);
  const idx = stageIndexForTime(c);
  if (direction === 1) {
    return STAGES[(idx + 1) % STAGES.length].start;
  }
  return STAGES[Math.max(0, idx - 1)].start;
}

// ---------------------------------------------------------------------------
// Stimulus-rate physiology
// ---------------------------------------------------------------------------

export const PULSE_START = 7.0;
export const PULSE_END = 8.8;
const TAU_RISE = 0.10;
const TAU_DECAY = 0.40;
const TENSION_K = 1.8;
const CONDITION_FACTOR: Record<Condition, number> = { healthy: 1, myasthenia: 0.55 };
const RECEPTOR_FACTOR: Record<Condition, number> = { healthy: 1, myasthenia: 0.35 };
const DT_PEAK = Math.log(TAU_DECAY / TAU_RISE) / (1 / TAU_RISE - 1 / TAU_DECAY);
const KERNEL_PEAK = Math.exp(-DT_PEAK / TAU_DECAY) - Math.exp(-DT_PEAK / TAU_RISE);

function twitchKernel(dt: number): number {
  if (dt <= 0) return 0;
  return (Math.exp(-dt / TAU_DECAY) - Math.exp(-dt / TAU_RISE)) / KERNEL_PEAK;
}

/** Pulse times inside the contraction window for a given stimulus rate. */
export function pulseTimes(rateHz: number): number[] {
  const rate = clamp(rateHz, 1, 40);
  const out: number[] = [];
  const maxPulses = 512;
  for (let k = 0; k < maxPulses; k++) {
    const tk = PULSE_START + k / rate;
    if (tk > PULSE_END + 1e-9) break;
    out.push(tk);
  }
  return out;
}

/** Raw sum of twitch kernels from the stimulus train. */
export function rawTensionAt(t: number, rateHz: number): number {
  let sum = 0;
  for (const tk of pulseTimes(rateHz)) {
    if (tk > t) break;
    const dt = t - tk;
    if (dt > 4.0) continue;
    sum += twitchKernel(dt);
  }
  return sum;
}

/** Hill-type saturation: 1 Hz twitch ≈ 0.36; 40 Hz tetanus ≈ 0.95 (healthy). */
export function tensionAt(t: number, rateHz: number, condition: Condition = "healthy"): number {
  const raw = rawTensionAt(t, rateHz);
  const hill = raw / (raw + TENSION_K);
  return clamp(hill * CONDITION_FACTOR[condition], 0, 1.2);
}

export function receptorActivationAt(t: number, condition: Condition = "healthy"): number {
  const window = smoothstep(4.5, 4.95, t) * (1 - smoothstep(7.25, 8.4, t));
  return clamp(window * RECEPTOR_FACTOR[condition], 0, 1);
}

export function endplatePotentialAt(t: number, condition: Condition = "healthy"): number {
  const factor = CONDITION_FACTOR[condition];
  const primary = gaussian(t, 6.08, 0.075) * 0.95 * factor;
  const tail = smoothstep(6.0, 6.3, t) * (1 - smoothstep(6.8, 7.3, t)) * 0.28 * factor;
  const repetitive = clamp(rawTensionAt(t, 40) * 0.015, 0, 0.25) * factor;
  return clamp(primary + tail + repetitive, 0, 1.15);
}

export interface Physiology {
  t: number;
  tension: number;
  calcium: number;
  epp: number;
  receptorActivation: number;
  contraction: number; // fractional shortening (0..0.14)
  pulsePhase: number; // 0..1 inside the contraction window, useful for shader pulses
  twitchLabel: string;
}

export function twitchLabel(rateHz: number): string {
  if (rateHz < 5) return "Single twitch";
  if (rateHz < 16) return "Wave summation";
  return "Fused tetanus";
}

export function computePhysiology(
  tInput: number,
  rateHz: number,
  condition: Condition = "healthy",
): Physiology {
  const t = clampTime(tInput);
  const rate = clamp(rateHz, 1, 40);
  const tension = tensionAt(t, rate, condition);
  const raw = rawTensionAt(t, rate);
  const primaryCalcium =
    gaussian(t, 3.35, 0.52) * 0.85 + gaussian(t, 6.35, 0.42) * 0.72;
  const calcium = clamp(
    primaryCalcium + 0.5 * (1 - Math.exp(-0.22 * raw)) * CONDITION_FACTOR[condition],
    0,
    1.3,
  );
  const epp = endplatePotentialAt(t, condition);
  const receptorActivation = receptorActivationAt(t, condition);
  const contraction = tension * 0.14;
  const pulsePhase =
    t >= PULSE_START && t <= PULSE_END
      ? ((t - PULSE_START) * rate) % 1
      : 0;
  return {
    t,
    tension,
    calcium,
    epp,
    receptorActivation,
    contraction,
    pulsePhase,
    twitchLabel: twitchLabel(rate),
  };
}

// ---------------------------------------------------------------------------
// Trace series for the signal strip
// ---------------------------------------------------------------------------

export interface TraceSeries {
  samples: number;
  duration: number;
  membrane: number[];
  calcium: number[];
  tension: number[];
  membraneMax: number;
  calciumMax: number;
  tensionMax: number;
  pulses: number[];
}

export function buildTraces(
  rateHz: number,
  condition: Condition = "healthy",
  samples = 240,
): TraceSeries {
  const rate = clamp(rateHz, 1, 40);
  const pulses = pulseTimes(rate);
  const membrane: number[] = [];
  const calcium: number[] = [];
  const tension: number[] = [];
  for (let i = 0; i < samples; i++) {
    const t = (i / (samples - 1)) * DURATION;
    const factor = CONDITION_FACTOR[condition];
    const presynaptic = gaussian(t, 1.16, 0.055) * 1.05;
    const epp = endplatePotentialAt(t, condition) * 0.78;
    const muscleAp = gaussian(t, 6.26, 0.045) * 0.62 * factor;
    let stim = 0;
    for (const tk of pulses) {
      if (tk > t) break;
      const dt = t - tk;
      if (dt < 0.35) stim += gaussian(dt, 0.02, 0.018) * 0.16 * factor;
    }
    membrane.push(clamp(presynaptic + epp + muscleAp + stim, 0, 1.25));
    const primaryCa = gaussian(t, 3.35, 0.52) * 0.85 + gaussian(t, 6.35, 0.42) * 0.72;
    const simCa = 0.5 * (1 - Math.exp(-0.22 * rawTensionAt(t, rate))) * factor;
    calcium.push(clamp(primaryCa + simCa, 0, 1.3));
    tension.push(tensionAt(t, rate, condition));
  }
  return {
    samples,
    duration: DURATION,
    membrane,
    calcium,
    tension,
    membraneMax: Math.max(1, ...membrane),
    calciumMax: Math.max(1, ...calcium),
    tensionMax: Math.max(1, ...tension),
    pulses,
  };
}

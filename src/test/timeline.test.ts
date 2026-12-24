import { describe, expect, it } from "vitest";
import {
  DURATION,
  STAGES,
  adjacentStageTime,
  buildTraces,
  clampTime,
  computePhysiology,
  endplatePotentialAt,
  pulseTimes,
  receptorActivationAt,
  stageIndexForTime,
  tensionAt,
  twitchLabel,
} from "../state/timeline";

describe("timeline stages", () => {
  it("covers the full 12 s loop without gaps", () => {
    expect(STAGES[0].start).toBe(0);
    expect(STAGES[STAGES.length - 1].end).toBe(DURATION);
    for (let i = 1; i < STAGES.length; i++) {
      expect(STAGES[i].start).toBeCloseTo(STAGES[i - 1].end, 5);
    }
  });

  it("maps boundaries to the expected stages", () => {
    expect(stageIndexForTime(0)).toBe(0);
    expect(stageIndexForTime(0.99)).toBe(0);
    expect(stageIndexForTime(1.0)).toBe(1);
    expect(stageIndexForTime(3.0)).toBe(2);
    expect(stageIndexForTime(4.5)).toBe(3);
    expect(stageIndexForTime(6.0)).toBe(4);
    expect(stageIndexForTime(7.0)).toBe(5);
    expect(stageIndexForTime(11.99)).toBe(5);
  });

  it("wraps time and steps between stages", () => {
    expect(clampTime(12)).toBe(0);
    expect(clampTime(-1)).toBe(11);
    expect(clampTime(13.5)).toBeCloseTo(1.5, 5);
    expect(adjacentStageTime(2.0, 1)).toBe(3.0);
    expect(adjacentStageTime(2.0, -1)).toBe(0.0);
    expect(adjacentStageTime(0.4, -1)).toBe(0.0);
  });
});

describe("stimulus-rate physiology", () => {
  it("creates one pulse at 1 Hz and a dense train at 40 Hz", () => {
    expect(pulseTimes(1).length).toBe(2); // 7.0, 8.0 s
    expect(pulseTimes(40).length).toBeGreaterThan(60);
  });

  it("produces a small single twitch and a fused tetanus", () => {
    let twitchPeak = 0;
    for (let t = 7.0; t <= 9.5; t += 0.01) twitchPeak = Math.max(twitchPeak, tensionAt(t, 1));
    const tetanus = tensionAt(8.5, 40);
    expect(twitchPeak).toBeGreaterThan(0.25);
    expect(twitchPeak).toBeLessThan(0.5);
    expect(tetanus).toBeGreaterThan(0.85);
    expect(tetanus).toBeGreaterThan(twitchPeak * 2);
  });

  it("relaxes back toward rest by the end of the loop", () => {
    expect(tensionAt(12, 1)).toBeLessThan(0.01);
    expect(tensionAt(12, 40)).toBeLessThan(0.01);
  });

  it("labels twitch, summation and tetanus", () => {
    expect(twitchLabel(1)).toBe("Single twitch");
    expect(twitchLabel(10)).toBe("Wave summation");
    expect(twitchLabel(40)).toBe("Fused tetanus");
  });

  it("reduces tension and receptor activation in myasthenia", () => {
    expect(tensionAt(8.5, 40, "myasthenia")).toBeLessThan(tensionAt(8.5, 40, "healthy") * 0.7);
    expect(receptorActivationAt(6.4, "healthy")).toBeGreaterThan(0.9);
    expect(receptorActivationAt(6.4, "myasthenia")).toBeLessThan(0.5);
    expect(receptorActivationAt(0.5, "healthy")).toBe(0);
  });
});

describe("traces and physiology snapshot", () => {
  it("builds finite traces with the expected sample count", () => {
    const traces = buildTraces(40, "healthy", 120);
    expect(traces.membrane).toHaveLength(120);
    expect(traces.calcium).toHaveLength(120);
    expect(traces.tension).toHaveLength(120);
    expect(traces.tension.every(Number.isFinite)).toBe(true);
    expect(traces.membraneMax).toBeGreaterThan(0.8);
    expect(traces.tensionMax).toBeGreaterThan(0.85);
  });

  it("reports contraction as a fraction of shortening", () => {
    const phys = computePhysiology(8.5, 40, "healthy");
    expect(phys.tension).toBeGreaterThan(0.85);
    expect(phys.contraction).toBeCloseTo(phys.tension * 0.14, 6);
    expect(phys.receptorActivation).toBeLessThan(0.5);
  });

  it("is deterministic for a given time, rate and condition", () => {
    const a = computePhysiology(7.4, 12, "healthy");
    const b = computePhysiology(7.4, 12, "healthy");
    expect(a).toEqual(b);
  });

  it("closes the loop: t = 12 s is identical to t = 0 s", () => {
    for (const rate of [1, 10, 40]) {
      for (const condition of ["healthy", "myasthenia"] as const) {
        const start = computePhysiology(0, rate, condition);
        const seam = computePhysiology(DURATION, rate, condition);
        expect(seam.tension).toBeCloseTo(start.tension, 9);
        expect(seam.calcium).toBeCloseTo(start.calcium, 9);
        expect(seam.epp).toBeCloseTo(start.epp, 9);
        expect(seam.receptorActivation).toBeCloseTo(start.receptorActivation, 9);
        expect(seam.pulsePhase).toBe(start.pulsePhase);
      }
    }
    expect(computePhysiology(0, 40).tension).toBe(0);
    expect(computePhysiology(0, 40).receptorActivation).toBe(0);
  });

  it("lowers the endplate potential in myasthenia", () => {
    const healthy = endplatePotentialAt(6.08, "healthy");
    const myasthenia = endplatePotentialAt(6.08, "myasthenia");
    expect(healthy).toBeGreaterThan(0.8);
    expect(myasthenia).toBeLessThan(healthy * 0.7);
    expect(myasthenia).toBeGreaterThan(0.3);
  });

  it("keys receptor activation to the ACh window and the condition", () => {
    expect(receptorActivationAt(4.0, "healthy")).toBe(0);
    expect(receptorActivationAt(5.6, "healthy")).toBeGreaterThan(0.95);
    expect(receptorActivationAt(5.6, "myasthenia")).toBeCloseTo(0.35, 2);
    expect(receptorActivationAt(8.2, "healthy")).toBeLessThan(0.12);
    expect(receptorActivationAt(11.5, "healthy")).toBe(0);
  });

  it("keeps the ACh wave ordered: release → binding → clearance", () => {
    const at = (t: number) => computePhysiology(t, 1, "healthy").receptorActivation;
    expect(at(4.5)).toBeLessThan(at(5.0));
    expect(at(6.5)).toBeGreaterThan(0.9);
    expect(at(7.0)).toBeGreaterThan(at(8.2));
    expect(at(9.0)).toBeLessThan(0.05);
  });

  it("separates a 1 Hz twitch from a 40 Hz tetanus in the traces", () => {
    const twitch = buildTraces(1, "healthy", 120);
    const tetanus = buildTraces(40, "healthy", 120);
    const twitchPeak = Math.max(...twitch.tension);
    const tetanusPeak = Math.max(...tetanus.tension);
    expect(twitchPeak).toBeLessThan(0.5);
    expect(tetanusPeak).toBeGreaterThan(0.85);
    expect(tetanusPeak).toBeGreaterThan(twitchPeak * 2);
    expect(twitch.pulses.length).toBe(2);
    expect(tetanus.pulses.length).toBeGreaterThan(60);
  });

  it("scales the myasthenia traces below the healthy traces", () => {
    const healthy = buildTraces(20, "healthy", 120);
    const myasthenia = buildTraces(20, "myasthenia", 120);
    const healthyPeak = Math.max(...healthy.tension);
    const myastheniaPeak = Math.max(...myasthenia.tension);
    expect(myastheniaPeak).toBeLessThan(healthyPeak * 0.7);
    expect(myastheniaPeak).toBeGreaterThan(0.2);
    // Presynaptic Ca²⁺ entry is unchanged (myasthenia is postsynaptic), but the
    // contraction-window calcium drive that depends on tension is lower.
    const tailMean = (xs: number[]) => xs.slice(75).reduce((a, b) => a + b, 0) / (xs.length - 75);
    expect(tailMean(myasthenia.calcium)).toBeLessThan(tailMean(healthy.calcium) * 0.85);
  });
});

describe("stage metadata", () => {
  it("has unique ids, cameras and captions for all six stages", () => {
    expect(STAGES).toHaveLength(6);
    expect(new Set(STAGES.map((s) => s.id)).size).toBe(6);
    expect(new Set(STAGES.map((s) => s.name)).size).toBe(6);
    expect(new Set(STAGES.map((s) => s.camera)).size).toBe(5);
    for (const s of STAGES) {
      expect(s.caption.length).toBeGreaterThan(20);
      expect(s.detail.length).toBeGreaterThan(40);
      expect(s.end).toBeGreaterThan(s.start);
    }
  });

  it("uses the five camera presets and the free mode as types", () => {
    const cameras = STAGES.map((s) => s.camera);
    expect(cameras).toContain("overview");
    expect(cameras).toContain("axon");
    expect(cameras).toContain("bouton");
    expect(cameras).toContain("cleft");
    expect(cameras).toContain("sarcomere");
  });
});

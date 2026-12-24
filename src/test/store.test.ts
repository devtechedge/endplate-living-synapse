import { beforeEach, describe, expect, it } from "vitest";
import { DURATION, STAGES } from "../state/timeline";
import { tickTimeline, useEndplate } from "../state/store";

const initial = useEndplate.getState();

describe("specimen store", () => {
  beforeEach(() => {
    useEndplate.setState({ ...initial }, false);
  });

  it("fires from rest, starts playing and cancels a running tour", () => {
    useEndplate.setState({ t: 4.2, stage: 3, mode: "paused", tour: "running", tourStep: 2 });
    useEndplate.getState().fire();
    const s = useEndplate.getState();
    expect(s.t).toBe(0);
    expect(s.stage).toBe(0);
    expect(s.mode).toBe("playing");
    expect(s.tour).toBe("off");
  });

  it("seeks with wrap-around and updates the stage", () => {
    useEndplate.getState().seek(13.25);
    expect(useEndplate.getState().t).toBeCloseTo(1.25, 6);
    expect(useEndplate.getState().stage).toBe(1);
    useEndplate.getState().seek(-0.5);
    expect(useEndplate.getState().t).toBeCloseTo(DURATION - 0.5, 6);
    expect(useEndplate.getState().stage).toBe(5);
  });

  it("jumps between stages and clamps the index", () => {
    useEndplate.getState().jumpToStage(99);
    expect(useEndplate.getState().stage).toBe(STAGES.length - 1);
    expect(useEndplate.getState().t).toBe(STAGES[STAGES.length - 1].start);
    useEndplate.getState().jumpToStage(-4);
    expect(useEndplate.getState().stage).toBe(0);
    expect(useEndplate.getState().t).toBe(0);
  });

  it("steps to adjacent stages with next/previous", () => {
    useEndplate.getState().jumpToStage(0);
    useEndplate.getState().nextStage();
    expect(useEndplate.getState().stage).toBe(1);
    useEndplate.getState().prevStage();
    expect(useEndplate.getState().stage).toBe(0);
  });

  it("clamps stimulus rate to 1–40 Hz in 0.5 Hz steps", () => {
    useEndplate.getState().setStimulusHz(0);
    expect(useEndplate.getState().stimulusHz).toBe(1);
    useEndplate.getState().setStimulusHz(99);
    expect(useEndplate.getState().stimulusHz).toBe(40);
    useEndplate.getState().setStimulusHz(12.26);
    expect(useEndplate.getState().stimulusHz).toBe(12.5);
  });

  it("toggles condition, cutaway, labels and camera nonce", () => {
    const nonce = useEndplate.getState().cameraNonce;
    useEndplate.getState().toggleCondition();
    expect(useEndplate.getState().condition).toBe("myasthenia");
    useEndplate.getState().toggleCutaway();
    expect(useEndplate.getState().cutaway).toBe(false);
    useEndplate.getState().toggleLabels();
    expect(useEndplate.getState().labels).toBe(false);
    useEndplate.getState().setCamera("cleft");
    expect(useEndplate.getState().camera).toBe("cleft");
    expect(useEndplate.getState().cameraNonce).toBe(nonce + 1);
    useEndplate.getState().resetView();
    expect(useEndplate.getState().camera).toBe("overview");
  });

  it("runs the guided tour through every stage and pauses at the end", () => {
    useEndplate.getState().startTour();
    expect(useEndplate.getState().tour).toBe("running");
    expect(useEndplate.getState().speed).toBe(0.5);
    expect(useEndplate.getState().camera).toBe("overview");
    for (let i = 1; i < STAGES.length; i++) {
      useEndplate.getState().advanceTour();
      expect(useEndplate.getState().tourStep).toBe(i);
      expect(useEndplate.getState().stage).toBe(i);
      expect(useEndplate.getState().camera).toBe(STAGES[i].camera);
    }
    useEndplate.getState().advanceTour();
    expect(useEndplate.getState().tour).toBe("paused");
    expect(useEndplate.getState().mode).toBe("paused");
    useEndplate.getState().stopTour();
    expect(useEndplate.getState().tour).toBe("off");
  });

  it("only advances the clock while ready and playing, honouring speed", () => {
    useEndplate.setState({ ready: false, mode: "playing", t: 0 });
    tickTimeline(0.05);
    expect(useEndplate.getState().t).toBe(0);

    useEndplate.setState({ ready: true, mode: "paused", t: 1, speed: 1 });
    tickTimeline(0.05);
    expect(useEndplate.getState().t).toBe(1);

    useEndplate.setState({ ready: true, mode: "playing", t: 0, speed: 0.25 });
    tickTimeline(0.08);
    expect(useEndplate.getState().t).toBeCloseTo(0.02, 6);

    // Large frame hitches are clamped to 0.1 s so the loop never leaps.
    useEndplate.setState({ t: 0, speed: 1 });
    tickTimeline(5);
    expect(useEndplate.getState().t).toBeCloseTo(0.1, 6);
  });

  it("wraps the clock at the loop seam and keeps the stage in sync", () => {
    useEndplate.setState({ ready: true, mode: "playing", t: 11.97, speed: 1 });
    tickTimeline(0.05);
    const s = useEndplate.getState();
    expect(s.t).toBeCloseTo(0.02, 6);
    expect(s.stage).toBe(0);
  });
});

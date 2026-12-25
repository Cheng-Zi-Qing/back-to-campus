import { describe, expect, it } from "vitest";
import { DEPTH, leadInDepthSteps } from "./stackedDepth";
import { createWindowGlass } from "./windowGlass";

const FRAME_IN_FRONT = 0.03;
const STEPS_TO_WIN = 2;

describe("window frames a few centimeters in front of the glass", () => {
  it.each([50, 200, 320, 600, 1200])("win against the glass at %i m, so they do not break into dashes", (distance) => {
    const { polygonOffset, polygonOffsetUnits } = createWindowGlass({});
    expect(leadInDepthSteps({ gap: FRAME_IN_FRONT, distance, pushedBack: polygonOffset ? polygonOffsetUnits : 0 })).toBeGreaterThanOrEqual(STEPS_TO_WIN);
  });

  it("counts one step of depth as three centimeters at 320 m", () => {
    expect(1 / leadInDepthSteps({ gap: 1, distance: 320, pushedBack: 0 })).toBeCloseTo(0.03, 2);
    expect(DEPTH.near).toBe(0.2);
  });
});

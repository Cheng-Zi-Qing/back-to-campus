import { describe, expect, it } from "vitest";
import { BOOM, createBoom } from "./boom";

const at = { x: 0, y: 0, z: 0 };
const look = { heading: 0, pitch: 0 };
const settle = (boom: ReturnType<typeof createBoom>, clear: number, seconds = 4) => Array.from({ length: seconds * 60 }).reduce<ReturnType<typeof boom.place>>(() => boom.place({ spot: at, gaze: look, speed: 0, seconds: 1 / 60, clearShare: () => clear }), boom.place({ spot: at, gaze: look, speed: 0, seconds: 0, clearShare: () => clear }));

describe("the camera behind the figure", () => {
  it("is in the eyes until it is asked to step back", () => {
    const boom = createBoom();
    expect(settle(boom, 1)).toEqual({ x: 0, y: BOOM.eyes, z: 0 });
    expect(boom.away()).toBe(0);
  });

  it("stands behind, looking the same way, and comes back to the eyes", () => {
    const boom = createBoom();
    boom.stepBack(true);
    expect(settle(boom, 1).z).toBeCloseTo(BOOM.behind, 1);
    boom.stepBack(false);
    expect(settle(boom, 1)).toEqual({ x: 0, y: BOOM.eyes, z: 0 });
  });

  it("comes nearer at once when a wall is behind the figure", () => {
    const boom = createBoom();
    boom.stepBack(true);
    settle(boom, 1);
    expect(boom.place({ spot: at, gaze: look, speed: 0, seconds: 1 / 60, clearShare: () => 0.3 }).z).toBeLessThan(BOOM.behind * 0.31);
  });

  it("does not shake while the figure climbs or dives fast", () => {
    const MOST_JOLT = 0.01;
    for (const climb of [6, 14, 25, 45, -25, -45]) {
      const boom = createBoom();
      boom.stepBack(true);
      settle(boom, 1);
      const below = Array.from({ length: 240 }, (_, frame) => {
        const y = (climb * frame) / 60;
        return boom.place({ spot: { x: 0, y, z: 0 }, gaze: look, speed: Math.abs(climb), seconds: 1 / 60, isAirborne: true, clearShare: () => 1 }).y - y;
      });
      const jolts = below.slice(1).map((now, index) => Math.abs(now - (below[index] ?? now)));
      expect(Math.max(...jolts), `climbing ${climb} m/s`).toBeLessThan(MOST_JOLT);
    }
  });
});

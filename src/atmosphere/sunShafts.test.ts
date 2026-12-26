import { PerspectiveCamera, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createSunShafts } from "./sunShafts";

const AHEAD = new Vector3(0, 0.1, -1).normalize();

describe("sun shafts", () => {
  it("are left out of the picture when there is nothing of them to see", () => {
    const shafts = createSunShafts();
    const camera = new PerspectiveCamera();
    shafts.aim(camera, AHEAD, 0.5);
    expect(shafts.pass.enabled).toBe(true);
    shafts.aim(camera, AHEAD.clone().negate(), 0.5);
    expect(shafts.pass.enabled).toBe(false);
    shafts.aim(camera, AHEAD, 0);
    expect(shafts.pass.enabled).toBe(false);
  });
});

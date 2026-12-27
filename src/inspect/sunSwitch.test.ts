import { describe, expect, it } from "vitest";
import { createSunSwitch } from "./sunSwitch";

describe("a switch for the sun", () => {
  it("turns the sun off and back to its full strength", () => {
    const sun = { intensity: 9 };
    const shine = createSunSwitch(sun);
    shine(0);
    expect(sun.intensity).toBe(0);
    shine(1);
    expect(sun.intensity).toBe(9);
  });

  it("follows the sun when the time of day changes", () => {
    const sun = { intensity: 9 };
    const shine = createSunSwitch(sun);
    shine(1);
    sun.intensity = 2;
    shine(0);
    shine(1);
    expect(sun.intensity).toBe(2);
  });
});

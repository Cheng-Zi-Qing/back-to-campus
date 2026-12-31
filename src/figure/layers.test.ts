import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { bodySteps } from "./body";
import { BEHIND, WORN } from "./cloth";
import { SHORTS_BEHIND, skinBehind } from "./layers";

const at = (x: number, y: number, z = 0): Vector3 => new Vector3(x, y, z);

describe("the layers of the clothes", () => {
  it("draw the seat behind the shorts and the shorts behind the shirt", () => {
    expect(skinBehind(at(0.1, 0.8), "rightThigh")).toBeGreaterThan(SHORTS_BEHIND);
    expect(SHORTS_BEHIND).toBeGreaterThan(0);
    expect(skinBehind(at(0.1, 1.3), "chest")).toBeGreaterThan(0);
  });
  it("leave what is bare where it is", () => {
    expect(skinBehind(at(0.05, 1.55), "neck")).toBe(0);
    expect(skinBehind(at(0.1, 0.4), "rightShin")).toBe(0);
    expect(skinBehind(at(0.4, 0.9), "rightHand")).toBe(0);
    expect(skinBehind(at(0.4, 1.05), "rightForearm")).toBe(0);
  });
  it("never step from one point of the leg to the next", () => {
    const steps = Array.from({ length: 200 }, (_, step) => skinBehind(at(0.1, 0.4 + step * 0.005), "rightThigh"));
    expect(Math.max(...steps.slice(1).map((value, step) => Math.abs(value - (steps[step] ?? 0))))).toBeLessThan(0.006);
  });
  it("are on every part of the body, and the shirt is never behind", () => {
    for (const part of bodySteps().flatMap((make) => make())) {
      const [behind, worn] = [part.getAttribute(BEHIND), part.getAttribute(WORN)];
      expect(behind.count).toBe(worn.count);
      if (Math.abs(worn.getX(0)) === 1) expect(Math.max(...behind.array)).toBe(0);
    }
  });
});

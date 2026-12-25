import { describe, expect, it } from "vitest";
import { surfaceFaults } from "./surfaceFaults.mjs";

const brick = { view: "east", name: "brick wall", seen: "#7b4033" };

describe("surface colors measured against the photo", () => {
  it("passes a wall of the same color", () => {
    expect(surfaceFaults([{ ...brick, ours: "#7e4436" }])).toEqual([]);
  });

  it("reports a wall that is paler and pinker than in the photo", () => {
    const [fault] = surfaceFaults([{ ...brick, ours: "#c47c66" }]);
    expect(fault).toMatchObject({ view: "east", name: "brick wall" });
    expect(fault.detail).toMatch(/lighter/);
  });

  it("reports a glass wall that is much bluer than the gray one in the photo", () => {
    const [fault] = surfaceFaults([{ view: "west", name: "glass", seen: "#3d4650", ours: "#2f5f9a" }]);
    expect(fault.detail).toMatch(/more saturated/);
  });

  it("reports another hue", () => {
    const [fault] = surfaceFaults([{ view: "east", name: "brick wall", seen: "#7b4033", ours: "#7b6a33" }]);
    expect(fault.detail).toMatch(/hue/);
  });

  it("does not judge the hue of two grays", () => {
    expect(surfaceFaults([{ view: "west", name: "panel", seen: "#a9abad", ours: "#adaba8" }])).toEqual([]);
  });

  it("does not compare lightness when the photo is in other light, and allows more turn in hue", () => {
    expect(surfaceFaults([{ ...brick, seen: "#6f524e", ours: "#9b7a6a", isOtherLight: true }])).toEqual([]);
    expect(surfaceFaults([{ ...brick, ours: "#7b6a33", isOtherLight: true }])[0].detail).toMatch(/hue/);
  });

  it("allows a wall in the sun to be about twice as saturated as the same wall photographed in shade, not more", () => {
    expect(surfaceFaults([{ ...brick, seen: "#6f524e", ours: "#b1836b", isOtherLight: true }])).toEqual([]);
    expect(surfaceFaults([{ ...brick, seen: "#6f524e", ours: "#c8602c", isOtherLight: true }])[0].detail).toMatch(/more saturated/);
  });

  it("asks for a measurement that is missing", () => {
    expect(surfaceFaults([{ view: "west", name: "panel", seen: undefined, ours: "#adaba8" }])[0].detail).toMatch(/not measured/);
  });
});

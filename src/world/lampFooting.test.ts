import { describe, expect, it } from "vitest";
import { lampFooting } from "./lampFooting";

const terrain = { heightAt: () => -2 };
const floorAt = (level: number) => (_x: number, _z: number, fromY: number): number => (level < fromY ? level : -2);

describe("where a street lamp stands", () => {
  it("stands on a terrace just above the ground", () => {
    expect(lampFooting(terrain, floorAt(-0.78)).heightAt(0, 0)).toBe(-0.78);
  });

  it("stays on the ground below a bridge", () => {
    expect(lampFooting(terrain, floorAt(3)).heightAt(0, 0)).toBe(-2);
  });
});

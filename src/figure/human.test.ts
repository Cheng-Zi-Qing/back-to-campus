import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import manBody from "./bodies/man.json";
import { CLOTHES } from "./body";
import { humanSkin } from "./human";
import { TALL } from "./skeleton";

const SOLE = 0.02;

describe("the human body", () => {
  it("names where it comes from and is free to use", () => {
    expect(manBody.made.license).toBe("CC0");
  });

  it("is as tall as the skeleton and the same on both sides", () => {
    const [heights, asides] = [1, 0].map((axis) => manBody.places.filter((_, index) => index % 3 === axis).map((value) => value / manBody.rounding)) as [number[], number[]];
    expect(Math.max(...heights)).toBeCloseTo(TALL, 2);
    expect(Math.min(...heights)).toBeLessThan(SOLE);
    expect(Math.max(...asides)).toBeCloseTo(-Math.min(...asides), 2);
  });

  it("hangs every point on bones that share it whole", () => {
    const [flesh] = humanSkin(manBody, CLOTHES);
    const shares = flesh?.getAttribute("skinWeight");
    const sums = Array.from({ length: shares?.count ?? 0 }, (_, index) => [shares?.getX(index), shares?.getY(index), shares?.getZ(index), shares?.getW(index)].reduce<number>((sum, share) => sum + (share ?? 0), 0));
    expect(sums.length).toBe(manBody.held.length);
    for (const sum of sums) expect(sum).toBeCloseTo(1, 5);
  });

  it("keeps all fingers", () => {
    const [flesh] = humanSkin(manBody, CLOTHES);
    const [at, order] = [flesh?.getAttribute("position"), Array.from(flesh?.getIndex()?.array ?? [])];
    const lowest = Math.min(...order.map((corner) => new Vector3(at?.getX(corner), at?.getY(corner), at?.getZ(corner))).filter(({ x }) => x > 0.4).map(({ y }) => y));
    const own = Math.min(...manBody.held.map((_, index) => index * 3).filter((slot) => (manBody.places[slot] ?? 0) / manBody.rounding > 0.4).map((slot) => (manBody.places[slot + 1] ?? 0) / manBody.rounding));
    expect(lowest).toBeCloseTo(own, 4);
  });
});

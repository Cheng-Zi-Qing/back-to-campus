import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { planMarkings } from "./planMarkings";
import { planStalls } from "./planStalls";
import type { StreetLine } from "./planMarkings";

const street = (points: StreetLine["points"], rest: Partial<StreetLine> = {}): StreetLine => ({ kind: "tertiary", bridge: false, tunnel: false, width: 11, lanes: null, oneway: false, crossing: null, points, ...rest });
const northSouth = [[0, -60], [0, 60]] as [number, number][];
const xs = (stripes: ReturnType<typeof planMarkings>): number[] => [...new Set(stripes.flatMap(({ points }) => points.map(([x]) => Math.round(x * 10) / 10 + 0)))].sort((a, b) => a - b);

describe("planMarkings", () => {
  it("paints a double yellow line down a two-way street", () => {
    const stripes = planMarkings([street(northSouth)]);
    expect(stripes.map(({ color }) => color)).toEqual(["yellow", "yellow"]);
    expect(xs(stripes)).toEqual([-0.1, 0.1]);
  });

  it("puts yellow lines on both sides of a middle turning lane", () => {
    const stripes = planMarkings([street(northSouth, { lanes: 3 })]);
    expect(stripes.every(({ color }) => color === "yellow")).toBe(true);
    expect(xs(stripes)).toEqual([-1.8, 1.8]);
  });

  it("puts the double yellow line between the two directions, not beside a middle lane", () => {
    const yellow = planMarkings([street(northSouth, { lanes: 3, lanesBackward: 1 })]).filter(({ color }) => color === "yellow");
    expect(yellow).toHaveLength(2);
    expect(xs(yellow)).toEqual([1.7, 1.9]);
  });

  it("divides every number of lanes with one double yellow line that has the backward lanes on its left", async () => {
    await fc.assert(fc.property(fc.integer({ min: 2, max: 7 }).chain((lanes) => fc.tuple(fc.constant(lanes), fc.integer({ min: 1, max: lanes - 1 }))), ([lanes, lanesBackward]) => {
      const width = lanes * 3;
      const yellow = planMarkings([street(northSouth, { lanes, lanesBackward, width })]).filter(({ color }) => color === "yellow");
      const middle = yellow.flatMap(({ points }) => points.map(([x]) => x)).reduce((sum, x, _, all) => sum + x / all.length, 0);
      expect(yellow).toHaveLength(2);
      expect(middle).toBeCloseTo(width / 2 - lanesBackward * 3, 5);
    }));
  });

  it("paints a white line beside each bike lane and fits the other lanes between them", () => {
    const stripes = planMarkings([street(northSouth, { lanes: 2, width: 10, bikeLanes: ["left", "right"] })]);
    expect(xs(stripes.filter(({ color }) => color === "white"))).toEqual([-3.5, 3.5]);
    expect(xs(stripes.filter(({ color }) => color === "yellow"))).toEqual([-0.1, 0.1]);
    const oneSided = planMarkings([street(northSouth, { lanes: 2, width: 9.6, bikeLanes: ["right"] })]);
    expect(xs(oneSided.filter(({ color }) => color === "white"))).toEqual([-3.3]);
    expect(xs(oneSided.filter(({ color }) => color === "yellow"))).toEqual([0.6, 0.9]);
  });

  it("paints only white dashes on a one-way street", () => {
    const stripes = planMarkings([street(northSouth, { lanes: 2, oneway: true })]);
    expect(stripes.length).toBeGreaterThan(5);
    expect(stripes.every(({ color }) => color === "white")).toBe(true);
  });

  it("leaves small residential streets and driveways unpainted", () => {
    expect(planMarkings([street(northSouth, { kind: "residential" }), street(northSouth, { kind: "service" })])).toEqual([]);
  });

  it("keeps lane lines out of a junction", () => {
    const other = street([[-60, 0], [0, 0], [60, 0]]);
    const stripes = planMarkings([street([[0, -60], [0, 0], [0, 60]]), other]);
    expect(stripes.flatMap(({ points }) => points).every(([x, z]) => Math.hypot(x, z) > 8)).toBe(true);
  });

  it("does not break the line where one street is only stored in two pieces", () => {
    const stripes = planMarkings([street([[0, -60], [0, 0]]), street([[0, 0], [0, 60]])]);
    expect(stripes.some(({ points }) => points.some(([, z]) => z === 0))).toBe(true);
  });

  it("paints zebra bars along the street and keeps them between the kerbs", () => {
    const zebra = street([[-10, 5], [10, 5]], { kind: "footway", crossing: "zebra", width: 2.6 });
    const bars = planMarkings([street(northSouth), zebra]).filter(({ width }) => width === 0.6);
    expect(bars.length).toBeGreaterThan(7);
    expect(bars.every(({ points: [a, b] }) => a?.[0] === b?.[0])).toBe(true);
    expect(Math.max(...xs(bars)) + 0.3).toBeLessThan(5.5);
  });

  it("paints one zebra where two overlapping roads are crossed at once", () => {
    const zebra = street([[-10, 5], [10, 5]], { kind: "footway", crossing: "zebra", width: 2.6 });
    const twins = [street([[0, -20], [0, 20]], { kind: "service", width: 8 }), street([[1.5, -20], [2.5, 20]], { kind: "service", width: 5 })];
    const places = planMarkings([...twins, zebra]).filter(({ width }) => width === 0.6).map(({ points }) => ((points[0]?.[0] ?? 0) + (points.at(-1)?.[0] ?? 0)) / 2).toSorted((one, other) => one - other);
    expect(places.length).toBeGreaterThan(4);
    places.slice(1).forEach((place, index) => expect(place - (places[index] ?? 0)).toBeGreaterThan(1));
  });

  it("paints nothing at a crossing known to be unmarked", () => {
    const bare = street([[-10, 5], [10, 5]], { kind: "footway", crossing: "none", width: 2.6 });
    expect(planMarkings([street(northSouth, { kind: "residential" }), bare])).toEqual([]);
  });

  it("keeps crossing paint on the street whatever the angle", async () => {
    await fc.assert(fc.property(fc.double({ min: -1, max: 1, noNaN: true }), fc.constantFrom("zebra" as const, "lines" as const), (slope, crossing) => {
      const walk = street([[-20, -20 * slope], [20, 20 * slope]], { kind: "footway", crossing, width: 2.6 });
      const paint = planMarkings([street(northSouth, { kind: "residential" }), walk]);
      expect(paint.length).toBeGreaterThan(0);
      expect(paint.flatMap(({ points }) => points).every(([x]) => Math.abs(x) < 7.2)).toBe(true);
    }));
  });
});

describe("parking stalls", () => {
  it("draw one more line than there are stalls, each as deep as the row", () => {
    const stripes = planStalls([{ start: [10, 5], step: [2.7, 0], depth: [0, 5.2], stalls: 4 }]);
    expect(stripes).toHaveLength(5);
    expect(stripes[4]?.points[0]?.[0]).toBeCloseTo(20.8, 6);
    expect(stripes[4]?.points[1]?.[1]).toBeCloseTo(10.2, 6);
    expect(stripes.every(({ color }) => color === "white")).toBe(true);
  });

  it("fills an accessible stall with blue under its white lines and paints the wheelchair inside it", () => {
    const stripes = planStalls([{ start: [10, 5], step: [0, -8], depth: [2.4, 0], stalls: 1, look: "accessible" }]);
    const fill = stripes.filter(({ color }) => color === "blue");
    const white = stripes.slice(fill.length);
    expect(fill.reduce((sum, { width }) => sum + width, 0)).toBeCloseTo(2.4, 6);
    expect(white.length).toBeGreaterThan(4);
    expect(white.every(({ color }) => color === "white")).toBe(true);
    for (const [x, z] of white.flatMap(({ points }) => points)) {
      expect(x).toBeGreaterThanOrEqual(10);
      expect(x).toBeLessThanOrEqual(12.4);
      expect(z).toBeLessThanOrEqual(5);
      expect(z).toBeGreaterThanOrEqual(-3);
    }
  });

  it("lays the blue in narrow strips, so that it follows the ground instead of covering its own symbol", () => {
    const fill = planStalls([{ start: [10, 5], step: [0, -8], depth: [2.4, 0], stalls: 1, look: "accessible" }]).filter(({ color }) => color === "blue");
    expect(Math.max(...fill.map(({ width }) => width))).toBeLessThanOrEqual(0.5);
    expect(fill.map(({ points }) => points[0]?.[0] ?? 0).every((x) => x > 10 && x < 12.4)).toBe(true);
  });

  it("crosses a hatched aisle with slanting white bars that stay inside it", () => {
    const stripes = planStalls([{ start: [0, 0], step: [0, 1.6], depth: [2.4, 0], stalls: 1, look: "hatched" }]);
    const bars = stripes.filter(({ points: [from, to] }) => from?.[0] !== to?.[0] && from?.[1] !== to?.[1]);
    expect(bars.length).toBeGreaterThan(1);
    expect(stripes.every(({ color }) => color === "white")).toBe(true);
    for (const [x, z] of stripes.flatMap(({ points }) => points)) {
      expect(x >= 0 && x <= 2.4 && z >= 0 && z <= 1.6).toBe(true);
    }
  });
});

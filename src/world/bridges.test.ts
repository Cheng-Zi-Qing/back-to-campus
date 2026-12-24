import { describe, expect, it } from "vitest";
import { createHeightGrid } from "./heightGrid";
import { outsideOwned, readDecks } from "./bridges";
import type { MapSummary } from "./mapPackage";

const FLAT = createHeightGrid({ west: 0, east: 100, north: 0, south: 20 }, new Int16Array(100 * 20).fill(-300));
type Line = MapSummary["lines"][number];
const bridge = (deck: Line["deck"]): Line => ({ kind: "footway", bridge: true, tunnel: false, width: 2, points: (deck ?? []).map(([x, , z]) => [x, z]), deck }) as unknown as Line;
const heights = (deck: Line["deck"]): number[] => readDecks({ lines: [bridge(deck)], rails: [] } as unknown as MapSummary, FLAT)[0]?.points.map(({ y }) => Number(y.toFixed(2))) ?? [];

describe("bridge decks", () => {
  it("runs an unmeasured ramp evenly down to the ground", () => {
    expect(heights([[10, 0, 10], [20, 0, 10], [40, null, 10], [60, null, 10], [80, null, 10]])).toEqual([0, 0, -1, -2, -3]);
  });

  it("stays level where the ground is too far below for a walkable ramp", () => {
    expect(heights([[10, null, 10], [14, 0, 10], [60, 0, 10], [64, null, 10]])).toEqual([0, 0, 0, 0]);
  });

  it("fills a gap between two measured points", () => {
    expect(heights([[10, 0, 10], [20, null, 10], [30, 2, 10]])).toEqual([0, 1, 2]);
  });

  it("leaves a bridge out only when it lies wholly inside an area modelled by hand", () => {
    const area = [[0, 0], [50, 0], [50, 20], [0, 20]] as const;
    const [inside, crossing] = [bridge([[10, 0, 10], [20, 0, 10]]), bridge([[10, 0, 10], [80, 0, 10]])];
    expect(outsideOwned([inside, crossing], [area])).toEqual([crossing]);
  });
});

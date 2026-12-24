import { describe, expect, it } from "vitest";
import { planJoints } from "./planJoints";
import type { PavedLine } from "./planJoints";

const road = (points: PavedLine["points"], rest: Partial<PavedLine> = {}): PavedLine => ({ kind: "tertiary", bridge: false, tunnel: false, width: 11, lanes: null, oneway: false, crossing: null, surface: "concrete", points, ...rest });
const slanted = [[0, 0], [60, 60]] as [number, number][];
const headingOf = ([from, to]: readonly (readonly [number, number])[]): number => Math.atan2((to?.[1] ?? 0) - (from?.[1] ?? 0), (to?.[0] ?? 0) - (from?.[0] ?? 0));

describe("planJoints", () => {
  it("cuts the slabs along and across the road, whichever way it runs", () => {
    const turns = planJoints([road(slanted)]).map(({ points }) => Math.abs(Math.sin(2 * (headingOf(points) - Math.PI / 4))));
    expect(turns.length).toBeGreaterThan(10);
    expect(Math.max(...turns)).toBeLessThan(0.001);
  });

  it("keeps every joint inside the kerbs", () => {
    const spots = planJoints([road([[0, 0], [80, 0]])]).flatMap(({ points }) => points);
    expect(Math.max(...spots.map(([, z]) => Math.abs(z)))).toBeLessThan(5.5);
  });

  it("leaves asphalt, bridges and paths without joints", () => {
    expect(planJoints([road(slanted, { surface: "asphalt" }), road(slanted, { surface: null }), road(slanted, { bridge: true }), road(slanted, { kind: "footway" })])).toEqual([]);
  });

  it("does not run the joints of a side street across the main road", () => {
    const main = road([[-60, 0], [0, 0], [60, 0]], { surface: "asphalt" });
    const side = road([[0, 0], [0, 50]], { kind: "service", width: 5 });
    expect(planJoints([main, side]).flatMap(({ points }) => points).every(([, z]) => z > 5.5)).toBe(true);
  });
});

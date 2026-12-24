import { describe, expect, it } from "vitest";
import { requirePresent } from "../invariant";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { addSpaceFrame, planSpaceFrame, turnedGrid } from "./spaceFrame";

const FRAME = {
  spotAt: turnedGrid({ x: 100, z: -50 }, 0),
  module: 10,
  reach: 2,
  isNode: (column: number, row: number): boolean => Math.abs(column + row) <= 3,
  chordAt: () => 18,
  deckAt: () => 10,
};

describe("a space frame", () => {
  const { chords, legs } = planSpaceFrame(FRAME);

  it("puts a node on every crossing that is asked for", () => {
    expect(new Set(legs.map(({ to }) => to.join())).size).toBe(5 * 5 - 2);
  });

  it("carries each node on four legs that end half a bay away on the deck", () => {
    expect(legs).toHaveLength(23 * 4);
    for (const { from, to } of legs) {
      expect(from[1]).toBe(10);
      expect([Math.abs(from[0] - to[0]), Math.abs(from[2] - to[2])]).toEqual([5, 5]);
    }
  });

  it("ties neighbouring nodes with level chords one bay long", () => {
    for (const { from, to } of chords) expect(Math.hypot(from[0] - to[0], from[2] - to[2])).toBeCloseTo(10);
  });

  it("draws bars that reach from the deck to the chords", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addSpaceFrame(kit, { frame: FRAME, material: "bronze", thickness: 0.4 });
    const position = requirePresent(kit.build().get("bronze"), "bars").getAttribute("position");
    const heights = Array.from({ length: position.count }, (_, vertex) => position.getY(vertex));
    expect(Math.min(...heights)).toBeCloseTo(10, 0);
    expect(Math.max(...heights)).toBeCloseTo(18, 0);
  });
});

describe("a turned grid", () => {
  it("keeps distances and turns about its middle", () => {
    const spotAt = turnedGrid({ x: 5, z: 7 }, 90);
    expect(spotAt(0, 0)).toEqual({ x: 5, z: 7 });
    expect(spotAt(3, 0).x).toBeCloseTo(5);
    expect(spotAt(3, 0).z).toBeCloseTo(4);
  });
});

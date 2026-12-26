import { Box3, Mesh } from "three";
import { describe, expect, it } from "vitest";
import { bodyOfTemplate } from "./templateBodies";

const ring = [[0, 0], [10, 0], [10, 6], [0, 6]] as const;

describe("the body of a building from the template", () => {
  it("has walls and a roof up to its eaves, and up to the top of every upper part", () => {
    const bounds = bodyOfTemplate({ ring, ground: 2, eaves: 9, tiers: [{ ring: [[2, 1], [5, 1], [5, 4], [2, 4]], base: 9, top: 14 }] }).map(({ geometry }) => new Box3().expandByObject(new Mesh(geometry)));
    expect(bounds.map(({ min, max }) => [min.toArray(), max.toArray()])).toEqual([[[0, 2, 0], [10, 9, 6]], [[2, 9, 1], [5, 14, 4]]]);
  });
});

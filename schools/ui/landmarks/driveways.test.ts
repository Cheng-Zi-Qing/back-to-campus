import type { BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { createOpeningProbe } from "../../../src/architecture/openingProbe";
import { requirePresent } from "../../../src/invariant";
import { inwardAt, laneFault, lanesIntoWall } from "../../../src/world/buildingChecks";
import type { LinkLine } from "../../../src/world/links";
import type { MapSummary } from "../../../src/world/mapPackage";
import { buildPappajohn, PAPPAJOHN_ID } from "./pappajohn";
import { buildVoxman, VOXMAN_ID } from "./voxman";

const map = JSON.parse(rawMap) as MapSummary;
const lines = map.lines as unknown as readonly LinkLine[];
const ALONG = [0, -0.8, 0.8] as const;
type Case = Readonly<{ name: string; id: number; build: () => ReadonlyMap<string, BufferGeometry>; floor: number; lanes: number }>;
const CASES: readonly Case[] = [
  { name: "Pappajohn Business Building", id: PAPPAJOHN_ID, build: buildPappajohn, floor: 0.72, lanes: 2 },
  { name: "Voxman Music Building", id: VOXMAN_ID, build: buildVoxman, floor: -4.8, lanes: 1 },
];

describe("driveways that end at a crafted building", () => {
  it.each(CASES)("$name lets every one of them in", ({ id, build, floor, lanes }) => {
    const { ring } = requirePresent(map.buildings.find((building) => building.id === id), "building");
    const probe = createOpeningProbe(build());
    const ends = lanesIntoWall(lines, ring);
    expect(ends).toHaveLength(lanes);
    const faults = ends.map((end) => {
      const { x, z, inward } = inwardAt(ring, end);
      return laneFault(ALONG.map((along) => probe({ x: x + inward[1] * along, z: z - inward[0] * along, inward, floor })));
    });
    expect(faults).toEqual(ends.map(() => null));
  });
});

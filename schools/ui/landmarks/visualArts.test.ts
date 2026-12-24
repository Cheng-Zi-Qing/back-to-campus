import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { placeOnWall, straightWalls, levelRing } from "../../../src/architecture/shiftedLevels";
import { requirePresent } from "../../../src/invariant";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildVisualArts, DOOR_FLOORS, visualArtsEntries, VISUAL_ARTS_ID } from "./visualArts";
import { COURT, LEVELS, WINDOWS } from "./visualArtsPlan";

const { buildings } = JSON.parse(rawMap) as { buildings: Building[] };
const arts = buildings.find(({ id }) => id === VISUAL_ARTS_ID);

describe("Visual Arts Building", () => {
  it("is marked as a crafted building on the map", () => {
    expect(arts?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of buildVisualArts().values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("draws the top floor of the plans where the map outlines the building", () => {
    const top = levelRing(LEVELS[3].runs);
    const { ring } = requirePresent(arts, "arts building");
    const spots = Array.from({ length: 90 * 90 }, (_, index) => [-501 + (index % 90), -585 + Math.floor(index / 90)] as const);
    const differing = spots.filter(([x, z]) => isInsideRing(top, x, z) !== isInsideRing(ring, x, z)).length;
    expect(differing / spots.filter(([x, z]) => isInsideRing(ring, x, z)).length).toBeLessThan(0.06);
  });

  it("finds a wall for every window and keeps it within its floor and clear of the others", () => {
    const spots = WINDOWS.map((window) => {
      const spot = requirePresent(placeOnWall(straightWalls(requirePresent(LEVELS[window.level], "level").runs, COURT), window), `wall for window at ${window.at.x}`);
      const level = requirePresent(LEVELS[window.level], "level");
      expect(window.sill).toBeGreaterThan(level.bottom);
      expect(window.sill + window.height).toBeLessThan(level.top);
      return { ...window, ...spot };
    });
    const clashes = spots.flatMap((a, first) => spots.slice(first + 1).filter((b) => a.level === b.level && a.index === b.index && Math.abs(a.x - b.x) < (a.width + b.width) / 2 && a.sill < b.sill + b.height && b.sill < a.sill + a.height));
    expect(clashes).toEqual([]);
  });

  it("has a door in each of the three entrance courts", () => {
    expect(visualArtsEntries).toHaveLength(DOOR_FLOORS.length);
    expect(visualArtsEntries.every(({ frame }) => frame.width > 4)).toBe(true);
  });
});

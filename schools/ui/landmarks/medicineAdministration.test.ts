import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { isInsideRing } from "../../../src/world/rings";
import type { MapSummary } from "../../../src/world/mapPackage";
import { SITE } from "./ecksteinPlan";
import { Vector3 } from "three";
import { MEDICINE_ADMINISTRATION_IDS, MEDICINE_ADMINISTRATION_LETTERS, buildMedicineAdministration, medicineAdministrationWalls } from "./medicineAdministration";

const map = JSON.parse(rawMap) as MapSummary;
const isBlocked = (x: number, z: number): boolean => medicineAdministrationWalls.some((wall) => isInsideRing(wall, x, z));

describe("College of Medicine Administration Building", () => {
  it("is marked as crafted together with its pavilion", () => {
    expect(MEDICINE_ADMINISTRATION_IDS.map((own) => map.buildings.find(({ id }) => id === own)?.isLandmark)).toEqual([true, true]);
  });

  it("has a building and a court as tall as the laser measured", () => {
    const tops = buildMedicineAdministration().map((parts) => Math.max(...[...parts.values()].map((geometry) => {
      geometry.computeBoundingBox();
      return geometry.boundingBox?.max.y ?? NaN;
    })));
    expect(tops[0]).toBeCloseTo(24.3, 0);
    expect(tops[1]).toBeCloseTo(22.4, 0);
  });

  it("shows its names to the street in the north west", () => {
    const facings = MEDICINE_ADMINISTRATION_LETTERS.map(({ matrix }) => new Vector3().setFromMatrixColumn(matrix, 2));
    expect(facings.filter(({ x, z }) => x < 0 && z < 0)).toHaveLength(2);
  });

  it("blocks the building but lets a walker through the gate and the pavilion", () => {
    expect([isBlocked(-850, -10), isBlocked(-843.5, -30)]).toEqual([true, true]);
    const court = [[-33, -32], [-33, -28], [-33, -25], [-42, -25.5]] as const;
    const spots = SITE.ringAt(court).map(([x, z]) => ({ x, z }));
    expect(spots.filter(({ x, z }) => isBlocked(x, z))).toEqual([]);
  });
});

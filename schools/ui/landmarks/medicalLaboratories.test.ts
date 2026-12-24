import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import { isInsideRing } from "../../../src/world/rings";
import type { MapSummary } from "../../../src/world/mapPackage";
import { buildMedicalLaboratoriesGate, medicalLaboratoriesWalls, MEDICAL_LABORATORIES_ID, MEDICAL_LABORATORIES_STEPS } from "./medicalLaboratories";

const map = JSON.parse(rawMap) as MapSummary;
const parts = buildMedicalLaboratoriesGate();

describe("the east gate of Medical Laboratories", () => {
  it("stands in front of a building that keeps its own walls", () => {
    expect(map.buildings.find(({ id }) => id === MEDICAL_LABORATORIES_ID)).toMatchObject({ name: "Medical Laboratories", isLandmark: false });
  });

  it("has sound geometry between the two wings and domes where the laser found them", () => {
    for (const geometry of parts.values()) {
      expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
      geometry.computeBoundingBox();
      expect(geometry.boundingBox?.min.z).toBeGreaterThan(2.5);
      expect(geometry.boundingBox?.max.z).toBeLessThan(38.3);
    }
    expect(parts.get("copper")?.boundingBox?.max.y).toBeCloseTo(27.3);
  });

  it("walks down from the door to the drive in even steps", () => {
    const levels = MEDICAL_LABORATORIES_STEPS.map(({ top }) => top);
    const drops = levels.slice(1).map((level, index) => (levels[index] ?? 0) - level);
    expect(Math.max(...drops) - Math.min(...drops)).toBeLessThan(0.001);
    expect(Math.max(...drops)).toBeLessThan(0.18);
  });

  it("blocks the planters and leaves the steps open", () => {
    const isBlocked = (x: number, z: number): boolean => medicalLaboratoriesWalls.some((wall) => isInsideRing(wall, x, z));
    expect([isBlocked(-754, 12), isBlocked(-754, 21.9), isBlocked(-753, 19)]).toEqual([true, true, false]);
  });
});

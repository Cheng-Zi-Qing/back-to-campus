import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import rawMap from "../../../public/schools/ui/map.json?raw";
import type { Building } from "../../../src/world/mapPackage";
import { isInsideRing } from "../../../src/world/rings";
import { buildChildrensHospital, CHILDRENS_HOSPITAL_ID, CHILDRENS_HOSPITAL_PLAN, childrensHospitalWalls } from "./childrensHospital";

const { buildings } = JSON.parse(rawMap) as { buildings: (Building & Readonly<{ roofHigh: number }>)[] };
const tower = buildings.find(({ id }) => id === CHILDRENS_HOSPITAL_ID);
const parts = buildChildrensHospital();
const asRing = (outline: readonly Readonly<{ x: number; z: number }>[]) => outline.map(({ x, z }) => [x, z] as const);
const isWalled = (x: number, z: number): boolean => childrensHospitalWalls.some((ring) => isInsideRing(ring, x, z));
const highestOf = (material: Parameters<typeof parts.get>[0]): number => {
  const position = parts.get(material)?.getAttribute("position");
  return Math.max(...Array.from({ length: position?.count ?? 0 }, (_, vertex) => position?.getY(vertex) ?? 0));
};

describe("Stead Family Children's Hospital", () => {
  it("is marked as a crafted building on the map", () => {
    expect(tower?.isLandmark).toBe(true);
  });

  it("contains no broken coordinates", () => {
    for (const geometry of parts.values()) expect(Array.from(geometry.getAttribute("position").array).every(Number.isFinite)).toBe(true);
  });

  it("reaches the height that the laser scan measured", () => {
    expect(Math.abs(highestOf("roof") - (tower?.roofHigh ?? 0))).toBeLessThan(0.3);
    expect(Math.abs(highestOf("paleMetal") - (tower?.eaves ?? 0))).toBeLessThan(0.3);
  });

  it("ends the crown where the laser scan saw the roof end, not at the outline on the map", () => {
    const { crown } = CHILDRENS_HOSPITAL_PLAN;
    expect(isInsideRing(asRing(crown), -1046.5, 294.5)).toBe(false);
    expect(isInsideRing(asRing(crown), -1053.5, 333.5)).toBe(false);
    expect(isInsideRing(asRing(crown), -1105.5, 301.5)).toBe(false);
    expect(isInsideRing(asRing(crown), -1126, 337)).toBe(true);
  });

  it("keeps the lobby glass behind the tower wall and the tower under the crown and over the canopy", () => {
    const { tower: wall, lobby, canopy, crown } = CHILDRENS_HOSPITAL_PLAN;
    expect(wall.filter(({ x, z }) => !isInsideRing(asRing(crown), x, z))).toEqual([]);
    expect(wall.filter(({ x, z }) => !isInsideRing(asRing(canopy), x, z))).toEqual([]);
    expect(lobby.filter(({ x, z }) => !isInsideRing(asRing(wall), x, z))).toEqual([]);
  });

  it("bands every glass strip between the window segments with four bars to a floor", () => {
    const bars = new Mesh(parts.get("paleMetal"), new MeshBasicMaterial({ side: DoubleSide }));
    const { strips, framedFloors } = CHILDRENS_HOSPITAL_PLAN;
    expect(strips.length).toBe(12);
    for (const { x, z, outX, outZ } of strips) {
      const down = new Raycaster(new Vector3(x + outX * 0.12, framedFloors.top - 0.02, z + outZ * 0.12), new Vector3(0, -1, 0), 0, framedFloors.top - framedFloors.bottom - 0.04);
      const tops = new Set(down.intersectObject(bars).map(({ point }) => Math.round(point.y * 10)));
      expect(tops.size / 2).toBeGreaterThanOrEqual(framedFloors.count * 4 - 1);
    }
  });

  it("lets a walker stand under the canopy but not walk through the lobby glass", () => {
    expect(isWalled(-1080, 320)).toBe(true);
    expect(isWalled(-1130.5, 337)).toBe(false);
    expect(isWalled(-1066, 286.5)).toBe(false);
  });

  it("stands every pier under the canopy", () => {
    const { piers, canopy } = CHILDRENS_HOSPITAL_PLAN;
    expect(piers.length).toBeGreaterThan(8);
    expect(piers.filter(({ x, z }) => !isInsideRing(asRing(canopy), x, z))).toEqual([]);
  });
});

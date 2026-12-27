import { describe, expect, it } from "vitest";
import { createHeightGrid } from "../world/heightGrid";
import { isInsideRing } from "../world/rings";
import { drapedHeight } from "../world/streets/drape";
import { addDrapedBed, spotsInBed } from "./drapedBed";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";

const AREA = { west: -20, east: 20, north: -20, south: 20 };
const HILLS = createHeightGrid(AREA, Int16Array.from({ length: 1600 }, (_, cell) => Math.round(80 * Math.sin(cell * 0.7) + (cell % 40) * 5)));
const OUTLINE = [{ x: -9.3, z: -4.1 }, { x: 0.4, z: -1.2 }, { x: 8.7, z: -6.6 }, { x: 6.1, z: 7.9 }, { x: -5.5, z: 5.2 }];
const ring = OUTLINE.map(({ x, z }) => [x, z] as const);

describe("bed that lies on uneven ground", () => {
  const kit = createMeshKit<FacadeMaterial>();
  addDrapedBed(kit, { outline: OUTLINE, heightAt: HILLS.heightAt, lift: 0.04, material: "darkTimber" });
  const spots = kit.build().get("darkTimber")?.getAttribute("position");
  const corners = Array.from({ length: spots?.count ?? 0 }, (_, vertex) => [spots?.getX(vertex) ?? 0, spots?.getY(vertex) ?? 0, spots?.getZ(vertex) ?? 0] as const);

  it("covers its outline exactly", () => {
    let area = 0;
    for (let index = 0; index < corners.length; index += 3) {
      const [a, b, c] = [corners[index], corners[index + 1], corners[index + 2]] as [typeof corners[0], typeof corners[0], typeof corners[0]];
      area += Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) / 2;
    }
    const wanted = Math.abs(ring.reduce((sum, [x, z], index) => { const [nextX, nextZ] = ring[(index + 1) % ring.length] ?? [0, 0]; return sum + x * nextZ - nextX * z; }, 0)) / 2;
    expect(area).toBeCloseTo(wanted, 3);
  });

  it("keeps the same distance from the drawn ground everywhere, inside its triangles too", () => {
    const groundAt = drapedHeight(HILLS);
    for (let index = 0; index < corners.length; index += 3) {
      const triangle = corners.slice(index, index + 3);
      const [x, y, z] = [0, 1, 2].map((axis) => triangle.reduce((sum, corner) => sum + (corner[axis] ?? 0) / 3, 0)) as [number, number, number];
      expect(y - groundAt(x, z)).toBeCloseTo(0.04, 4);
    }
  });

  it("sets out plants inside the outline, away from its edge", () => {
    const plants = spotsInBed({ outline: OUTLINE, apart: 0.8, fromEdge: 0.5 });
    expect(plants.length).toBeGreaterThan(80);
    for (const { x, z } of plants) for (const [dx, dz] of [[0.35, 0], [-0.35, 0], [0, 0.35], [0, -0.35]] as const) expect(isInsideRing(ring, x + dx, z + dz)).toBe(true);
  });
});

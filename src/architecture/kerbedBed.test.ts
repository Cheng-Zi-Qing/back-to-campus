import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { addKerbedBed, bedFloors, floorsInside } from "./kerbedBed";
import { createMeshKit } from "./meshKit";
import { bedRims } from "./yardFurniture";

const outline = [{ x: 0, z: 0 }, { x: 4, z: 0 }, { x: 4, z: 10 }, { x: 0, z: 10 }];
const slope = ({ z }: Readonly<{ z: number }>): number => 2 - z / 10;
const build = () => {
  const kit = createMeshKit<FacadeMaterial>();
  addKerbedBed(kit, { outline, groundAt: slope, high: 0.12, thick: 0.2 });
  return kit.build();
};
const boxOf = (material: FacadeMaterial): Box3 => new Box3().setFromBufferAttribute(build().get(material)?.getAttribute("position") as never);

describe("bed with a kerb on sloping ground", () => {
  it("follows the slope of the ground from end to end", () => {
    const spots = Array.from(build().get("concrete")?.getAttribute("position").array ?? []);
    const highestAt = (end: number): number => Math.max(...spots.filter((_, index) => index % 3 === 1 && Math.abs((spots[index + 1] ?? 0) - end) < 0.01));
    expect(highestAt(0)).toBeCloseTo(2.12);
    expect(highestAt(10)).toBeCloseTo(1.12);
  });

  it("keeps the soil inside the kerb and below its top", () => {
    const [soil, kerb] = [boxOf("darkTimber"), boxOf("concrete")];
    expect(soil.min.x).toBeCloseTo(0.2);
    expect(soil.max.x).toBeCloseTo(3.8);
    expect(soil.max.y).toBeLessThan(kerb.max.y);
    expect(kerb.min.y).toBeLessThan(1);
  });
});

describe("a bed whose corners are listed the other way round", () => {
  it("keeps the soil inside the kerb all the same", () => {
    const kit = createMeshKit<FacadeMaterial>();
    addKerbedBed(kit, { outline: outline.toReversed(), groundAt: slope, high: 0.12, thick: 0.2 });
    const built = kit.build();
    const soil = new Box3().setFromBufferAttribute(built.get("darkTimber")?.getAttribute("position") as never);
    expect([soil.min.x, soil.max.x, soil.min.z, soil.max.z].map((edge) => Number(edge.toFixed(3)))).toEqual([0.2, 3.8, 0.2, 9.8]);
  });

  it("gives the same rims to walk against", () => {
    const reach = (rings: ReturnType<typeof bedRims>): readonly number[] => {
      const spots = rings.flat();
      return [Math.min(...spots.map(([x]) => x)), Math.max(...spots.map(([x]) => x)), Math.min(...spots.map(([, z]) => z)), Math.max(...spots.map(([, z]) => z))];
    };
    expect(reach(bedRims(outline.toReversed()))).toEqual(reach(bedRims(outline)));
  });
});

describe("soil draped over uneven ground", () => {
  const hill = ({ x, z }: Readonly<{ x: number; z: number }>): number => Math.max(0, 1 - Math.hypot(x - 2, z - 5) / 2);
  const soilOf = (isDraped: boolean) => {
    const kit = createMeshKit<FacadeMaterial>();
    addKerbedBed(kit, { outline, groundAt: hill, high: 0.1, thick: 0.05, isDraped });
    const built = kit.build().get("darkTimber");
    return { spots: Array.from(built?.getAttribute("position").array ?? []), ups: Array.from(built?.getAttribute("normal").array ?? []).filter((_, index) => index % 3 === 1) };
  };

  it("lies on a hill in the middle of the bed that corners alone do not see", () => {
    const highest = (isDraped: boolean): number => Math.max(...soilOf(isDraped).spots.filter((_, index) => index % 3 === 1));
    expect(highest(true)).toBeGreaterThan(0.9);
    expect(highest(false)).toBeLessThan(0.1);
  });

  it("shows its upper side", () => {
    for (const up of soilOf(true).ups) expect(up).toBeGreaterThan(0);
  });
});

describe("floors on the soil of a bed", () => {
  const across = (corners: readonly (readonly [x: number, z: number])[]) => bedFloors(corners.map(([x, z]) => ({ x, z })), slope);

  it("covers the whole bed at the height of its soil", () => {
    const floors = across([[0, 0], [4, 0], [4, 10], [0, 10]]);
    expect(floors.reduce((sum, { width }) => sum + width, 0)).toBeCloseTo(4);
    for (const { points } of floors) expect(points.map(({ y, z }) => [z, y])).toEqual([[0, 2], [10, 1]]);
  });

  it("stays inside a bed with a slanting side", () => {
    const longest = across([[0, 0], [6, 0], [0, 6]]).map(({ points }) => (points[1]?.z ?? 0) - (points[0]?.z ?? 0));
    expect(longest).toEqual(longest.toSorted((a, b) => b - a));
    expect(Math.max(...longest)).toBeLessThan(6);
  });

  it("leaves the notch of an L-shaped bed open", () => {
    const floors = across([[0, 0], [6, 0], [6, 2], [2, 2], [2, 8], [0, 8]]);
    for (const { points } of floors.filter(({ points: [from] }) => (from?.x ?? 0) > 2)) expect(points[1]?.z).toBeCloseTo(2);
  });

  it("says that it is a bed and no way", () => {
    expect(across([[0, 0], [4, 0], [4, 10], [0, 10]]).every(({ isBed }) => isBed)).toBe(true);
  });

  it("lays the same floor inside a terrace, where one walks", () => {
    const floors = floorsInside(outline, slope);
    expect(floors.map(({ points }) => points)).toEqual(bedFloors(outline, slope).map(({ points }) => points));
    expect(floors.some(({ isBed }) => isBed)).toBe(false);
  });

  it("has no fence around it", () => {
    for (const { isFloor, edges } of across([[0, 0], [4, 0], [4, 10], [0, 10]])) expect([isFloor, edges]).toEqual([true, { left: "none", right: "none" }]);
  });
});

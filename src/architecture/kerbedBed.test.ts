import { Box3 } from "three";
import { describe, expect, it } from "vitest";
import type { FacadeMaterial } from "./facade";
import { addKerbedBed } from "./kerbedBed";
import { createMeshKit } from "./meshKit";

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

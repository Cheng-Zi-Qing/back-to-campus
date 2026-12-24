import type { BufferGeometry } from "three";
import { addGlassDoors } from "./facade";
import type { FacadeMaterial } from "./facade";
import { createMeshKit } from "./meshKit";
import { facadeFrame } from "./parts";

export type WallDoor = Readonly<{ x: number; z: number; out: readonly [x: number, z: number]; floor: number }>;

const HALF_WIDTH = 1;

export function buildWallDoors(doors: readonly WallDoor[]): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  for (const { x, z, out, floor } of doors) {
    const size = Math.hypot(...out);
    const [alongX, alongZ] = [(-out[1] / size) * HALF_WIDTH, (out[0] / size) * HALF_WIDTH];
    addGlassDoors(kit, facadeFrame({ x: x - alongX, z: z - alongZ }, { x: x + alongX, z: z + alongZ }), { x: HALF_WIDTH, floor });
  }
  return kit.build();
}

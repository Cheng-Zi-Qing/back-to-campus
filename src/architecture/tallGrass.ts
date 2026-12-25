import { BufferGeometry, Float32BufferAttribute } from "three";
import type { FacadeMaterial, Kit } from "./facade";

export type GrassClump = Readonly<{ x: number; y: number; z: number; high: number; spread: number }>;
const BLADES = 110;
const GOLDEN_ANGLE = 2.39996;
const BLADE_HALF = 0.018;
const BASE_SHARE = 0.25;

export function addTallGrass(kit: Kit, clumps: readonly GrassClump[], material: FacadeMaterial): void {
  const points = clumps.flatMap(({ x, y, z, high, spread }, clump) =>
    Array.from({ length: BLADES }, (_, blade): readonly number[] => {
      const angle = (blade + clump * 0.37) * GOLDEN_ANGLE;
      const out = spread * Math.sqrt((blade + 0.5) / BLADES);
      const [ox, oz] = [Math.cos(angle), Math.sin(angle)];
      const [wx, wz] = [-oz * BLADE_HALF, ox * BLADE_HALF];
      const [footX, footZ] = [x + ox * out * BASE_SHARE, z + oz * out * BASE_SHARE];
      const [kneeX, kneeZ, kneeY] = [x + ox * out * 0.6, z + oz * out * 0.6, y + high * 0.65];
      const tip = [x + ox * out, y + high * (1 - 0.35 * (out / spread) ** 2), z + oz * out];
      return [
        footX - wx, y, footZ - wz, footX + wx, y, footZ + wz, kneeX + wx, kneeY, kneeZ + wz,
        footX - wx, y, footZ - wz, kneeX + wx, kneeY, kneeZ + wz, kneeX - wx, kneeY, kneeZ - wz,
        kneeX - wx, kneeY, kneeZ - wz, kneeX + wx, kneeY, kneeZ + wz, ...tip,
      ];
    }).flat());
  const geometry = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  kit.add(material, geometry);
}

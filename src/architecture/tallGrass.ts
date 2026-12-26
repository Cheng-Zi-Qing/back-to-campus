import { BufferGeometry, Float32BufferAttribute } from "three";
import type { FacadeMaterial, Kit } from "./facade";

export type GrassClump = Readonly<{ x: number; y: number; z: number; high: number; spread: number; blades?: number }>;
const BLADES = 260;
const GOLDEN_ANGLE = 2.39996;
const BLADE_HALF = 0.014;
const FOOT_SHARE = 0.18;
const KNEE = { out: 0.62, high: 0.8 } as const;
const DROOP = 0.72;
const SHORTEST = 0.7;
const UNEVEN = 12.9898;

const unevenAt = (seed: number): number => {
  const wild = Math.sin(seed * UNEVEN) * 43758.5453;
  return wild - Math.floor(wild);
};

export function addTallGrass(kit: Kit, clumps: readonly GrassClump[], material: FacadeMaterial): void {
  const points = clumps.flatMap((clump, index) => Array.from({ length: clump.blades ?? BLADES }, (_, blade) => bladeOf(clump, blade, index)).flat());
  const geometry = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  kit.add(material, geometry);
}

function bladeOf({ x, y, z, high, spread, blades = BLADES }: GrassClump, blade: number, clump: number): readonly number[] {
  const share = Math.sqrt((blade + 0.5) / blades);
  const angle = (blade + clump * 0.37) * GOLDEN_ANGLE;
  const [alongX, alongZ] = [Math.cos(angle), Math.sin(angle)];
  const [wx, wz] = [-alongZ * BLADE_HALF, alongX * BLADE_HALF];
  const length = SHORTEST + (1 - SHORTEST) * unevenAt(blade + clump * blades);
  const out = spread * share * length;
  const tipY = y + high * (1 - DROOP * share ** 2) * length;
  const kneeY = y + high * KNEE.high * (1 - 0.5 * share ** 2) * length;
  const at = (reach: number): readonly [number, number] => [x + alongX * reach, z + alongZ * reach];
  const [[footX, footZ], [kneeX, kneeZ], [tipX, tipZ]] = [at(spread * share * FOOT_SHARE), at(out * KNEE.out), at(out)];
  const [left, right] = [[kneeX - wx, kneeY, kneeZ - wz], [kneeX + wx, kneeY, kneeZ + wz]] as const;
  return [footX, y, footZ, ...right, ...left, ...left, ...right, tipX, tipY, tipZ];
}

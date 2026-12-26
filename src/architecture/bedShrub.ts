import { BufferGeometry, Float32BufferAttribute, Vector3 } from "three";
import type { FacadeMaterial, Kit } from "./facade";

export type BedShrub = Readonly<{ x: number; y: number; z: number; high: number; spread: number }>;
export type Foliage = Readonly<{ material: FacadeMaterial; leaf: number }>;
const GOLDEN_ANGLE = 2.39996;
const COVER = 1.9;
const LOWEST = -0.55;
const WAIST = 0.4;
const DEEPEST = 0.72;
const TILT = 0.9;
const LEAF_WIDTH = 0.55;
const UNEVEN = 78.233;

const unevenAt = (seed: number): number => {
  const wild = Math.sin(seed * UNEVEN) * 43758.5453;
  return wild - Math.floor(wild);
};

export function addBedShrubs(kit: Kit, shrubs: readonly BedShrub[], { material, leaf }: Foliage): void {
  const points = shrubs.flatMap((shrub, index) => {
    const leaves = leavesOf(shrub, leaf);
    return Array.from({ length: leaves }, (_, order) => leafOf(shrub, { share: (order + 0.5) / leaves, seed: order + index * 1000, leaf })).flat();
  });
  const geometry = new BufferGeometry().setAttribute("position", new Float32BufferAttribute(points, 3));
  geometry.computeVertexNormals();
  kit.add(material, geometry);
}

const leavesOf = ({ high, spread }: BedShrub, leaf: number): number => Math.round((COVER * Math.PI * spread * (spread + high)) / (leaf * leaf));

function leafOf({ x, y, z, high, spread }: BedShrub, { share, seed, leaf }: Readonly<{ share: number; seed: number; leaf: number }>): readonly number[] {
  const up = LOWEST + (1 - LOWEST) * share;
  const flat = Math.sqrt(1 - up * up);
  const angle = seed * GOLDEN_ANGLE;
  const depth = DEEPEST + (1 - DEEPEST) * unevenAt(seed);
  const rise = up > 0 ? 1 - WAIST : WAIST / -LOWEST;
  const center = new Vector3(x + Math.cos(angle) * flat * spread * depth, y + high * (WAIST + up * rise * depth), z + Math.sin(angle) * flat * spread * depth);
  const outward = new Vector3(Math.cos(angle) * flat, up, Math.sin(angle) * flat);
  const lean = new Vector3(unevenAt(seed + 0.3) - 0.5, unevenAt(seed + 0.6) - 0.5, unevenAt(seed + 0.9) - 0.5).multiplyScalar(TILT);
  const facing = outward.add(lean).normalize();
  const along = new Vector3(-facing.z, unevenAt(seed + 0.2) - 0.3, facing.x).cross(facing).normalize().multiplyScalar(leaf / 2);
  const aside = facing.clone().cross(along).multiplyScalar(LEAF_WIDTH);
  const [tip, left, stem, right] = [center.clone().add(along), center.clone().add(aside), center.clone().sub(along), center.clone().sub(aside)];
  return [tip, left, stem, stem, right, tip].flatMap((spot) => spot.toArray());
}

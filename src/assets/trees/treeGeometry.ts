import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, Matrix4, Quaternion, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { requirePresent } from "../../invariant";
import { randomBetween } from "../../random";
import type { Random } from "../../random";
import type { ProfilePoint, TreeRecipe } from "./recipes";

export const TRUNK_FOOT = 0.05;
export const TYPICAL_RADIUS_TO_HEIGHT = 0.42;
const TRUNK_TOP = 0.9;
export const TRUNK_BOTTOM = -2.4;
const LIMB_COUNT = 11;
const CROWN_EDGES = { foot: 0.05, top: 0.98 } as const;
const GOLDEN_ANGLE = 2.4;
const CARD_CORNERS = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]] as const;

export function createWoodGeometry({ limbLean, profile }: TreeRecipe, random: Random): BufferGeometry {
  const crownBase = requirePresent(profile[0], "crown base")[0];
  const trunk = new CylinderGeometry(0.008, TRUNK_FOOT, TRUNK_TOP, 9).translate(0, TRUNK_TOP / 2, 0);
  const limbs = Array.from({ length: LIMB_COUNT }, (_, index) => {
    const start = crownBase + ((0.78 - crownBase) * index) / LIMB_COUNT;
    const length = spreadAt(profile, start + 0.1) * 0.75;
    const limb = new CylinderGeometry(0.004, 0.018 * (1.15 - start), length, 5).translate(0, length / 2, 0);
    limb.applyMatrix4(new Matrix4().makeRotationZ(randomBetween(random, limbLean[0], limbLean[1])));
    limb.applyMatrix4(new Matrix4().makeScale(1, TYPICAL_RADIUS_TO_HEIGHT, 1));
    limb.applyMatrix4(new Matrix4().makeRotationY(index * GOLDEN_ANGLE + random()));
    return limb.translate(0, start, 0);
  });
  return requirePresent(mergeGeometries([trunk, ...limbs]), "tree wood");
}

export function createBuriedTrunk(): BufferGeometry {
  return new CylinderGeometry(TRUNK_FOOT, TRUNK_FOOT, -TRUNK_BOTTOM, 9, 1, true).translate(0, TRUNK_BOTTOM / 2, 0);
}

export function crownEdges(crown: BufferGeometry): Readonly<{ foot: number; top: number }> {
  const position = crown.getAttribute("position");
  const heights = Array.from({ length: position.count }, (_, vertex) => position.getY(vertex)).sort((a, b) => a - b);
  const at = (share: number): number => heights[Math.floor(share * (heights.length - 1))] ?? 0;
  return { foot: at(CROWN_EDGES.foot), top: at(CROWN_EDGES.top) };
}

export function createCrownGeometry(recipe: TreeRecipe, random: Random): BufferGeometry {
  const buffers = { positions: [] as number[], normals: [] as number[], uvs: [] as number[], colors: [] as number[] };
  const crownBase = requirePresent(recipe.profile[0], "crown base")[0];
  for (let index = 0; index < recipe.clumps; index++) {
    const rise = crownBase + (1 - crownBase) * (0.04 + (0.93 * (index + 0.5)) / recipe.clumps);
    const angle = index * GOLDEN_ANGLE + randomBetween(random, -0.5, 0.5);
    const out = spreadAt(recipe.profile, rise) * randomBetween(random, index % 3 === 0 ? 0.25 : 0.62, 0.86);
    const center = new Vector3(Math.cos(angle) * out, rise, Math.sin(angle) * out);
    for (let spray = 0; spray < recipe.spraysPerClump; spray++) addSpray(buffers, { center, recipe, random });
  }
  return new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(buffers.positions, 3))
    .setAttribute("normal", new Float32BufferAttribute(buffers.normals, 3))
    .setAttribute("uv", new Float32BufferAttribute(buffers.uvs, 2))
    .setAttribute("color", new Float32BufferAttribute(buffers.colors, 3));
}

type Buffers = Readonly<{ positions: number[]; normals: number[]; uvs: number[]; colors: number[] }>;
type Spray = Readonly<{ center: Vector3; recipe: TreeRecipe; random: Random }>;

function addSpray({ positions, normals, uvs, colors }: Buffers, { center, recipe, random }: Spray): void {
  const direction = new Vector3(random() - 0.5, random() - 0.45, random() - 0.5).normalize();
  const reach = recipe.clumpSize * Math.cbrt(random());
  const at = new Vector3(
    center.x + direction.x * reach,
    Math.min(1, center.y + direction.y * reach * TYPICAL_RADIUS_TO_HEIGHT),
    center.z + direction.z * reach,
  );
  const lean = new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(1.5).add(direction).normalize();
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), lean);
  const size = recipe.spraySize * randomBetween(random, 0.8, 1.2);
  const normal = new Vector3(at.x, (at.y - 0.45) * 1.2, at.z).normalize().lerp(direction, 0.45).normalize();
  const openness = Math.hypot(at.x, at.z) / Math.max(0.1, spreadAt(recipe.profile, at.y));
  const shade = Math.min(1, Math.max(0.42, 0.4 + 0.42 * openness + 0.28 * at.y + 0.18 * direction.y));
  for (const [u, v] of CARD_CORNERS) {
    const corner = new Vector3((u - 0.5) * size * 2, (v - 0.5) * size * 2, 0).applyQuaternion(turn);
    positions.push(at.x + corner.x, at.y + corner.y * TYPICAL_RADIUS_TO_HEIGHT, at.z + corner.z);
    normals.push(normal.x, normal.y, normal.z);
    uvs.push(u, v);
    colors.push(shade, shade, shade);
  }
}

export function spreadAt(profile: readonly ProfilePoint[], rise: number): number {
  const after = profile.findIndex(([height]) => height >= rise);
  if (after <= 0) return requirePresent(profile.at(after === 0 ? 0 : -1), "profile end")[1];
  const [lowRise, lowSpread] = requirePresent(profile[after - 1], "lower profile point");
  const [highRise, highSpread] = requirePresent(profile[after], "upper profile point");
  return lowSpread + ((highSpread - lowSpread) * (rise - lowRise)) / (highRise - lowRise);
}

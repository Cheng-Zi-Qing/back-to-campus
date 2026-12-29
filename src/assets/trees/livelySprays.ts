import { Vector3 } from "three";
import type { BufferAttribute, BufferGeometry, InterleavedBufferAttribute } from "three";
import { clamp, lerp } from "three/src/math/MathUtils.js";
import type { Random } from "../../random";
import { TYPICAL_RADIUS_TO_HEIGHT } from "./treeGeometry";

type Tint = readonly [red: number, green: number, blue: number];
type Attribute = BufferAttribute | InterleavedBufferAttribute;
type Lively = Readonly<{ random: Random; share: number; spraysPerClump: number }>;

const CORNERS_PER_SPRAY = 6;
const SHADES = { deepest: 0.42, lightest: 1 } as const;
const DEEP: Tint = [0.72, 0.88, 1.45];
const YOUNG: Tint = [1.2, 1.08, 1.0];
const ODD_SPRAYS = 0.25;
const UNDER_A_CLUMP = 0.36;
const CLUMP_ROUNDNESS = 0.75;
const BEND = 0.15;

const spotsOf = (position: Attribute, first: number, count: number): Vector3[] => Array.from({ length: count }, (_, corner) => new Vector3().fromBufferAttribute(position, first + corner));
const middleOf = (spots: readonly Vector3[]): Vector3 => spots.reduce((sum, spot) => sum.add(spot), new Vector3()).divideScalar(spots.length);
const inMeters = (step: Vector3): Vector3 => new Vector3(step.x, step.y / TYPICAL_RADIUS_TO_HEIGHT, step.z);

export function varySprays(crown: BufferGeometry, { random, share, spraysPerClump }: Lively): BufferGeometry {
  const varied = crown.clone();
  const [position, normal, color] = [varied.getAttribute("position"), varied.getAttribute("normal"), varied.getAttribute("color")];
  const clump = CORNERS_PER_SPRAY * spraysPerClump;
  for (let start = 0; start < position.count; start += clump) {
    const heart = middleOf(spotsOf(position, start, clump));
    const youthOfClump = (random() - 0.5) * ODD_SPRAYS;
    const sprays = Array.from({ length: spraysPerClump }, (_, spray) => start + spray * CORNERS_PER_SPRAY);
    const out = sprays.map((first) => inMeters(middleOf(spotsOf(position, first, CORNERS_PER_SPRAY)).sub(heart)));
    const reach = Math.max(...out.map((step) => step.length()));
    sprays.forEach((first, order) => {
      const outward = (out[order] ?? new Vector3()).clone().divideScalar(reach);
      const shade = color.getX(first);
      const openness = clamp((shade - SHADES.deepest) / (SHADES.lightest - SHADES.deepest), 0, 1);
      const youth = clamp(openness ** 2 * 0.75 + 0.15 * outward.y + youthOfClump, 0, 1);
      const light = shade * lerp(1, lerp(UNDER_A_CLUMP, 1.15, clamp(0.5 + 0.5 * outward.y + 0.25 * (outward.length() - 0.6), 0, 1)), share);
      const [red, green, blue] = DEEP.map((deep, channel) => light * lerp(1, lerp(deep, YOUNG[channel] ?? 1, youth), share)) as [number, number, number];
      for (let corner = first; corner < first + CORNERS_PER_SPRAY; corner++) color.setXYZ(corner, red, green, blue);
      turnOutward(first, outward, { position, normal });
    });
  }
  return varied;
}

function turnOutward(first: number, outward: Vector3, { position, normal }: Readonly<Record<"position" | "normal", Attribute>>): void {
  const spots = spotsOf(position, first, CORNERS_PER_SPRAY);
  const center = middleOf(spots);
  spots.forEach((spot, corner) => {
    const turned = new Vector3().fromBufferAttribute(normal, first + corner).addScaledVector(outward, CLUMP_ROUNDNESS).addScaledVector(inMeters(spot.sub(center)).normalize(), BEND).normalize();
    normal.setXYZ(first + corner, turned.x, turned.y, turned.z);
  });
}

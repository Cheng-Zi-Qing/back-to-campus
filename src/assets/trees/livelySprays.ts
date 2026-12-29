import { Vector3 } from "three";
import type { BufferAttribute, BufferGeometry, InterleavedBufferAttribute } from "three";
import { lerp } from "three/src/math/MathUtils.js";
import type { Random } from "../../random";

type Tint = readonly [red: number, green: number, blue: number];
const CORNERS_PER_SPRAY = 6;
const SHADES = { deepest: 0.42, lightest: 1 } as const;
const DEEP: Tint = [0.5, 0.74, 1.05];
const YOUNG: Tint = [1.5, 1.27, 0.95];
const YOUNG_SHOOTS = 0.2;
const ODD_SPRAYS = 0.25;
const BEND = 0.75;

const cornersOf = (first: number): number[] => Array.from({ length: CORNERS_PER_SPRAY }, (_, corner) => first + corner);

export function varySprays(crown: BufferGeometry, { random, share }: Readonly<{ random: Random; share: number }>): BufferGeometry {
  const varied = crown.clone();
  const [position, normal, color] = [varied.getAttribute("position"), varied.getAttribute("normal"), varied.getAttribute("color")];
  for (let first = 0; first < position.count; first += CORNERS_PER_SPRAY) {
    const corners = cornersOf(first);
    const shade = color.getX(first);
    const openness = (shade - SHADES.deepest) / (SHADES.lightest - SHADES.deepest);
    const youth = Math.min(1, Math.max(0, openness ** 2 * (1 - YOUNG_SHOOTS) + (random() - 0.5) * ODD_SPRAYS + (random() < YOUNG_SHOOTS * openness ? YOUNG_SHOOTS : 0)));
    const [red, green, blue] = DEEP.map((deep, channel) => shade * lerp(1, lerp(deep, YOUNG[channel] ?? 1, youth), share)) as [number, number, number];
    for (const corner of corners) color.setXYZ(corner, red, green, blue);
    bendOver(corners, { position, normal });
  }
  return varied;
}

type Surface = Readonly<Record<"position" | "normal", BufferAttribute | InterleavedBufferAttribute>>;

function bendOver(corners: readonly number[], { position, normal }: Surface): void {
  const spots = corners.map((corner) => new Vector3().fromBufferAttribute(position, corner));
  const center = spots.reduce((sum, spot) => sum.add(spot), new Vector3()).divideScalar(corners.length);
  spots.forEach((spot, index) => {
    const corner = corners[index] ?? 0;
    const outward = spot.sub(center).normalize().multiplyScalar(BEND);
    const bent = new Vector3().fromBufferAttribute(normal, corner).add(outward).normalize();
    normal.setXYZ(corner, bent.x, bent.y, bent.z);
  });
}

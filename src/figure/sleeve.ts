import { Color, MathUtils, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { requirePresent } from "../invariant";
import { skinned } from "./loft";
import type { Ring, Weights } from "./loft";
import { ASIDE, JOINT, signOf } from "./skeleton";
import type { Side } from "./skeleton";

const { lerp, smoothstep } = MathUtils;
export const isUnderSleeve = ({ x, y, z }: Vector3): number => {
  const reach = Math.hypot((y - ARMHOLE.y) / ARMHOLE.high, (z - ARMHOLE.z) / ARMHOLE.deep);
  return smoothstep(Math.abs(x), ARMHOLE.x + 0.007, ARMHOLE.x + 0.028) * (1 - smoothstep(reach, 0.7, 0.9));
};
export const CUT_WITH_ARMS_OUT = 0.62;
const ROUND = 72;
const SETTLES = 18;
const FELT = 0.001;
const ARMHOLE = { x: 0.163, y: 1.388, z: 0.01, high: 0.092, deep: 0.09, proud: 0.0012 } as const;
const CAP = { rows: 26, leaves: 0.13, arrives: 0.12, down: 0.13 } as const;
const TUBE = [
  { down: 0.13, wide: 0.0665, deep: 0.079 }, { down: 0.16, wide: 0.068, deep: 0.08 }, { down: 0.2, wide: 0.071, deep: 0.082 }, { down: 0.236, wide: 0.0745, deep: 0.0845 }, { down: 0.243, wide: 0.0735, deep: 0.0835 }, { down: 0.24, wide: 0.066, deep: 0.076 }, { down: 0.15, wide: 0.05, deep: 0.056 },
] as const;
const HEM_ROW = 4;
const FINE = 12;
const INSIDE = 0.4;
const colorOf = (hex: number): Color => new Color(hex);

type Surface = (place: Vector3) => number;

export function surfaceOf(rings: readonly Ring[]): Surface {
  const lying = rings.toSorted(({ at: [, y] }, { at: [, other] }) => y - other);
  const [lowest, highest] = [requirePresent(lying[0], "lowest ring"), requirePresent(lying.at(-1), "highest ring")];
  const ringAt = (height: number): Ring => {
    const above = lying.findIndex(({ at: [, y] }) => y >= height);
    if (above <= 0) return above === 0 ? lowest : highest;
    const [from, to] = [requirePresent(lying[above - 1], "ring below"), requirePresent(lying[above], "ring above")];
    const share = (height - from.at[1]) / (to.at[1] - from.at[1]);
    return { at: [0, height, lerp(from.at[2], to.at[2], share)], wide: lerp(from.wide, to.wide, share), deep: lerp(from.deep, to.deep, share), square: lerp(from.square ?? 1, to.square ?? 1, share), tilt: lerp(from.tilt ?? 0, to.tilt ?? 0, share) };
  };
  return ({ x, y, z }) => {
    const guess = ringAt(y);
    const level = y + (guess.at[2] - z) * (guess.tilt ?? 0);
    const { at, wide, deep, square = 1 } = ringAt(level);
    return (Math.abs(x) / wide) ** (2 / square) + (Math.abs(z - at[2]) / deep) ** (2 / square) - 1 + Math.max(0, level - highest.at[1]) * 40;
  };
}

function armholeOn(surface: Surface, angle: number): Vector3 {
  const middle = new Vector3(ARMHOLE.x, ARMHOLE.y, ARMHOLE.z);
  const wanted = new Vector3(ARMHOLE.x, ARMHOLE.y + Math.sin(angle) * ARMHOLE.high, ARMHOLE.z + Math.cos(angle) * ARMHOLE.deep);
  const isWithin = surface(wanted) < 0;
  const [from, to] = isWithin ? [wanted, wanted.clone().setX(ARMHOLE.x * 2)] : [middle, wanted];
  let [low, high] = [0, 1];
  for (let round = 0; round < SETTLES; round++) {
    const half = (low + high) / 2;
    if (surface(from.clone().lerp(to, half)) < 0) low = half;
    else high = half;
  }
  return from.clone().lerp(to, low);
}

function outOf(surface: Surface, place: Vector3): Vector3 {
  const slope = (axis: Vector3): number => surface(place.clone().addScaledVector(axis, FELT)) - surface(place.clone().addScaledVector(axis, -FELT));
  return new Vector3(slope(new Vector3(1, 0, 0)), slope(new Vector3(0, 1, 0)), slope(new Vector3(0, 0, 1))).normalize();
}

const along = [Math.sin(CUT_WITH_ARMS_OUT), -Math.cos(CUT_WITH_ARMS_OUT)] as const;
const DOWN_ARM = new Vector3(along[0], along[1], 0);
const OUT_OF_ARM = new Vector3(-along[1], along[0], 0);

function tubeAt(angle: number, { down, wide, deep }: Readonly<{ down: number; wide: number; deep: number }>): Vector3 {
  return new Vector3(ASIDE.shoulder, JOINT.shoulder, 0).addScaledVector(DOWN_ARM, down).addScaledVector(OUT_OF_ARM, Math.sin(angle) * wide).add(new Vector3(0, 0, Math.cos(angle) * deep));
}

function hermite([from, leaving]: readonly [Vector3, Vector3], [to, arriving]: readonly [Vector3, Vector3], share: number): Vector3 {
  const [square, cube] = [share * share, share ** 3];
  return from.clone().multiplyScalar(2 * cube - 3 * square + 1).addScaledVector(leaving, cube - 2 * square + share).addScaledVector(to, 3 * square - 2 * cube).addScaledVector(arriving, cube - square);
}

export type SleeveLook = Readonly<{ dye: (down: number) => number; fold: (angle: number, down: number) => number; shade: (angle: number, down: number) => number }>;

export function sleeveOn(surface: Surface, { side, trunk, look }: Readonly<{ side: Side; trunk: (place: Vector3) => Weights; look: SleeveLook }>): BufferGeometry {
  const out = signOf(side);
  const [first] = TUBE;
  const columns = Array.from({ length: ROUND }, (_, step) => {
    const angle = (step / ROUND) * Math.PI * 2;
    const rim = armholeOn(surface, angle);
    const outward = outOf(surface, rim);
    const leaving = DOWN_ARM.clone().addScaledVector(outward, -DOWN_ARM.dot(outward)).normalize().multiplyScalar(CAP.leaves);
    const seam = rim.clone().addScaledVector(outward, ARMHOLE.proud);
    return { angle, start: [seam, leaving] as const, end: [tubeAt(angle, first), DOWN_ARM.clone().multiplyScalar(CAP.arrives)] as const };
  });
  const capRows = Array.from({ length: CAP.rows }, (_, row) => ({ share: row / CAP.rows, down: (row / CAP.rows) * CAP.down, isInside: false }));
  const tubeRows = TUBE.slice(0, -1).flatMap((from, index) => {
    const to = requirePresent(TUBE[index + 1], "next ring of a sleeve");
    return Array.from({ length: FINE }, (_, step) => ({ ring: { down: lerp(from.down, to.down, step / FINE), wide: lerp(from.wide, to.wide, step / FINE), deep: lerp(from.deep, to.deep, step / FINE) }, isInside: index >= HEM_ROW }));
  });
  const spots = [
    ...capRows.flatMap(({ share, down, isInside }) => columns.map(({ angle, start, end }) => ({ angle, down, isInside, armShare: smoothstep(share, 0, 1), place: hermite(start, end, share) }))),
    ...tubeRows.flatMap(({ ring, isInside }) => columns.map(({ angle }) => ({ angle, down: ring.down, isInside, armShare: 1, place: tubeAt(angle, ring) }))),
  ];
  const middleOf = (down: number): Vector3 => new Vector3(ASIDE.shoulder, JOINT.shoulder, 0).addScaledVector(DOWN_ARM, down);
  const placed = spots.map(({ angle, down, isInside, armShare, place }) => {
    const folded = isInside ? place : place.clone().addScaledVector(place.clone().sub(middleOf(down)).normalize(), look.fold(angle, down) * armShare);
    return folded.setX(folded.x * out);
  });
  const colors = spots.flatMap(({ angle, down, isInside }) => {
    const { r, g, b } = colorOf(look.dye(down));
    const light = isInside ? INSIDE : look.shade(angle, down);
    return [r * light, g * light, b * light];
  });
  const rows = capRows.length + tubeRows.length;
  const faces = Array.from({ length: (rows - 1) * ROUND }, (_, index) => {
    const [row, step] = [Math.floor(index / ROUND), index % ROUND];
    const [a, b] = [row * ROUND + step, row * ROUND + ((step + 1) % ROUND)];
    return out < 0 ? [a, b, a + ROUND, b, b + ROUND, a + ROUND] : [a, a + ROUND, b, b, a + ROUND, b + ROUND];
  }).flat();
  const shareAt = new Map(placed.map((place, index) => [place, spots[index]?.armShare ?? 1]));
  const bones = (place: Vector3): Weights => {
    const share = shareAt.get(place) ?? 1;
    return [[`${side}Arm`, share] as const, ...(share >= 1 ? [] : trunk(place).slice(0, 3).map(([bone, part]) => [bone, part * (1 - share)] as const))];
  };
  return skinned(placed, { colors, faces, bones });
}

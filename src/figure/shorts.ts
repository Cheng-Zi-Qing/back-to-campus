import { Color, MathUtils, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { requirePresent } from "../invariant";
import { refined, ringAt, skinned } from "./loft";
import type { Ring, Weights } from "./loft";
import { ASIDE, signOf, SIDES } from "./skeleton";
import type { Side } from "./skeleton";

type LegLook = Readonly<{ drape: (angle: number, y: number) => number; shade: (angle: number, y: number) => number }>;
type Seat = Readonly<{ color: number; look: Readonly<Record<Side, LegLook>>; bones: (place: Vector3) => Weights }>;
type Hit = Readonly<{ reach: number; angle: number }>;

const { lerp, smoothstep } = MathUtils;
export const LEG_SMOOTH = 14;
export const TOP_OF_LEG = 0.85;
export const MEETS = { at: 0.712, under: 0.006, until: 0.75 } as const;
const WAIST = 0.94;
const PROUD = 0.0007;
const ROWS = 46;
const COLUMNS = 128;
const MELTS = 0.016;
const CROTCH = { closes: 0.722, from: 0.8, least: 0.02 } as const;
const CHEEKS = { y: 0.872, above: 0.055, below: 0.1, deep: 0.03, aside: 0.082, wide: 0.055, cleft: 0.009 } as const;
const HIPS: readonly Ring[] = [
  { at: [0, WAIST, 0.005], wide: 0.179, deep: 0.114, square: 0.92 }, { at: [0, 0.89, 0.005], wide: 0.193, deep: 0.122, square: 0.88 }, { at: [0, 0.84, 0.003], wide: 0.199, deep: 0.123, square: 0.86 }, { at: [0, 0.79, 0.001], wide: 0.2, deep: 0.121, square: 0.84 }, { at: [0, 0.7, 0], wide: 0.2, deep: 0.119, square: 0.84 },
];

export function legRings(side: Side): readonly Ring[] {
  const x = signOf(side) * ASIDE.hip;
  return [
    { at: [x * 0.98, TOP_OF_LEG, 0.003], wide: 0.09, deep: 0.108 }, { at: [x, 0.82, 0.002], wide: 0.1, deep: 0.119 }, { at: [x * 1.06, 0.77, 0], wide: 0.103, deep: 0.119 }, { at: [x * 1.11, 0.66, -0.004], wide: 0.104, deep: 0.115 }, { at: [x * 1.14, 0.54, -0.005], wide: 0.106, deep: 0.117 },
    { at: [x * 1.14, 0.517, -0.005], wide: 0.106, deep: 0.117 }, { at: [x * 1.14, 0.519, -0.005], wide: 0.097, deep: 0.108 }, { at: [x * 1.05, 0.62, -0.002], wide: 0.072, deep: 0.078 },
  ];
}

const near = (value: number, middle: number, width: number): number => Math.exp(-(((value - middle) / width) ** 2));
const larger = (one: number, other: number): number => {
  const close = Math.max(0, MELTS - Math.abs(one - other)) / MELTS;
  return Math.max(one, other) + close * close * MELTS * 0.25;
};

function hipsReach({ wide, deep, square = 1 }: Ring, angle: number, y: number): number {
  const [aside, ahead] = [Math.cos(angle), Math.sin(angle)];
  const bare = ((Math.abs(aside) / wide) ** (2 / square) + (Math.abs(ahead) / deep) ** (2 / square)) ** (-square / 2);
  const x = aside * bare;
  const high = near(y, CHEEKS.y, y > CHEEKS.y ? CHEEKS.above : CHEEKS.below);
  const cheeks = Math.max(0, -ahead) ** 0.6 * high * (CHEEKS.deep * near(Math.abs(x), CHEEKS.aside, CHEEKS.wide) - CHEEKS.cleft * near(x, 0, 0.018));
  return (bare + cheeks) * lerp(CROTCH.least, 1, smoothstep(y, CROTCH.closes, CROTCH.from));
}

function legReach({ at: [x, , z], wide, deep }: Ring, { angle, from, out }: Readonly<{ angle: number; from: number; out: number }>): Hit | undefined {
  const [aside, back] = [Math.cos(angle), -Math.sin(angle)];
  const [a, b, off] = [wide + out, deep + out, z - from];
  const [square, half, rest] = [(aside / a) ** 2 + (back / b) ** 2, (aside * x) / a ** 2 + (back * off) / b ** 2, (x / a) ** 2 + (off / b) ** 2 - 1];
  const inside = half ** 2 - square * rest;
  if (inside < 0) return undefined;
  const reach = (half + Math.sqrt(inside)) / square;
  return reach <= 0 ? undefined : { reach, angle: Math.atan2((off - back * reach) / b, (aside * reach - x) / a) };
}

export function seatOfShorts({ color, look, bones }: Seat): BufferGeometry {
  const legs = { left: refined(legRings("left").slice(0, 5), LEG_SMOOTH), right: refined(legRings("right").slice(0, 5), LEG_SMOOTH) };
  const hips = refined(HIPS, LEG_SMOOTH);
  const base = new Color(color);
  const spots = Array.from({ length: (ROWS + 1) * COLUMNS }, (_, index) => {
    const y = lerp(WAIST, MEETS.at, Math.floor(index / COLUMNS) / ROWS);
    const angle = ((index % COLUMNS) / COLUMNS) * Math.PI * 2;
    const ring = ringAt(hips, y);
    const hits = y > TOP_OF_LEG ? [] : SIDES.flatMap((side) => {
      const leg = ringAt(legs[side], y);
      const bare = legReach(leg, { angle, from: ring.at[2], out: 0 });
      const hit = bare === undefined ? undefined : legReach(leg, { angle, from: ring.at[2], out: look[side].drape(bare.angle, y) });
      return hit === undefined ? [] : [{ ...hit, side }];
    });
    const furthest = hits.toSorted((one, other) => other.reach - one.reach)[0];
    const own = hipsReach(ring, angle, y);
    const reach = (furthest === undefined ? own : larger(own, furthest.reach)) + PROUD;
    const onLeg = furthest === undefined ? 0 : smoothstep(furthest.reach - own, -0.012, 0.006);
    const light = furthest === undefined ? 1 : lerp(1, look[furthest.side].shade(furthest.angle, y), onLeg);
    return { place: new Vector3(Math.cos(angle) * reach, y, ring.at[2] - Math.sin(angle) * reach), light };
  });
  const faces = Array.from({ length: ROWS * COLUMNS }, (_, index) => {
    const [row, column] = [Math.floor(index / COLUMNS) * COLUMNS, index % COLUMNS];
    const [a, b] = [row + column, row + ((column + 1) % COLUMNS)];
    return [a, a + COLUMNS, b, b, a + COLUMNS, b + COLUMNS];
  }).flat();
  return skinned(spots.map(({ place }) => place), { colors: spots.flatMap(({ light }) => [base.r * light, base.g * light, base.b * light]), faces, bones });
}

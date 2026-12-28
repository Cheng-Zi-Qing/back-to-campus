import { Bone as ThreeBone, MathUtils, Matrix4, Skeleton, SkinnedMesh, Vector3 } from "three";
import type { BufferGeometry } from "three";
import { worn, wornMaterial } from "./cloth";
import { createHead } from "./head";
import { joined, loft } from "./loft";
import type { Ring, Weights } from "./loft";
import { letteringOn } from "./lettering";
import { ASIDE, BONES, FOOT, JOINT, JOINTS, SIDES, signOf } from "./skeleton";
import type { Bone, Pose, Side } from "./skeleton";
import { CUT_WITH_ARMS_OUT, isUnderSleeve, sleeveOn, surfaceOf } from "./sleeve";

const { smoothstep } = MathUtils;
export const CLOTHES = { cap: 0x2c2d31, shades: 0x0d0f13, hair: 0x2b1d14, lips: 0xa8685a, stripe: 0xdfa011, shirt: 0x303136, print: 0xdfa011, shorts: 0xd6980f, side: 0x2e2f34, rib: 0x2a2b2f, sock: 0xdedbd3, shoe: 0xdcd8ce, sole: 0xe0dcd2, skin: 0xc68e6c } as const;
export type Clothes = Readonly<Record<keyof typeof CLOTHES, number>>;
const JOINT_BLEND = 0.055;
const FRONT = Math.PI / 2;
const BACK = -Math.PI / 2;

const chain = (places: readonly (readonly [Bone, number])[]) => ({ y }: Vector3): Weights => {
  const [top] = places;
  if (top === undefined) return [];
  return places.slice(1).reduce<Weights>((held, [bone, joint]) => {
    const below = 1 - smoothstep(y, joint - JOINT_BLEND, joint + JOINT_BLEND);
    return below <= 0 ? held : [...held.map(([one, share]) => [one, share * (1 - below)] as const), [bone, below] as const];
  }, [[top[0], 1]]).toSorted(([, one], [, other]) => other - one).slice(0, 4);
};
const only = (bone: Bone) => (): Weights => [[bone, 1]];
const facing = (angle: number, middle: number, width: number): number => Math.exp(-((Math.atan2(Math.sin(angle - middle), Math.cos(angle - middle)) / width) ** 2));
const near = (value: number, middle: number, width: number): number => Math.exp(-(((value - middle) / width) ** 2));

const dusk = (value: number, middle: number, width: number, depth: number): number => 1 - depth * near(value, middle, width);

const outside = (side: Side): number => (side === "left" ? Math.PI : 0);
const inside = (side: Side): number => outside(side) + Math.PI;

const HEM = { y: 0.868, from: 1.05, follows: 0.7 } as const;
const PRINT = ["I", "O", "W", "A"] as const;

const drapedOverThighs = (upper: (place: Vector3) => Weights) => (place: Vector3): Weights => {
  const follows = HEM.follows * (1 - smoothstep(place.y, HEM.y, HEM.from));
  if (follows <= 0) return upper(place);
  const right = smoothstep(place.x, -0.07, 0.07);
  return [["hips", 1 - follows], ["leftThigh", follows * (1 - right)], ["rightThigh", follows * right]];
};

const ridge = (phase: number): number => (1 - Math.abs(Math.sin(phase))) ** 2;
const CREASES = { deep: 0.012, settles: 1.26, slack: 0.01 } as const;

function hanging(angle: number, { y }: Vector3): number {
  const loose = 1 - smoothstep(y, 0.93, CREASES.settles);
  const beside = facing(angle, 0, 0.75) + facing(angle, Math.PI, 0.75);
  const down = ridge(angle * 3.5 + 0.7 + (y - 0.9) * 2.2) * (0.35 + 0.65 * loose) * (1 - smoothstep(y, 1.12, 1.3));
  const slack = ridge((y - 0.96) * 21 + Math.cos(angle * 2 + 0.6) * 1.3) * near(y, 1.03, 0.09) * beside;
  const fromArmpit = ridge((y - 1.3) * 15 - Math.abs(Math.cos(angle)) * 3.4) * near(y, 1.27, 0.07) * (1 - beside) * smoothstep(Math.abs(Math.cos(angle)), 0.45, 0.75);
  return CREASES.deep * down + CREASES.slack * (slack + fromArmpit);
}
const shadeOfFold = (raised: number): number => 0.72 + 0.28 * smoothstep(raised, 0, 0.006);

const SHIRT_RINGS: readonly Ring[] = [
    { at: [0, 0.94, 0.004], wide: 0.16, deep: 0.12, square: 0.88 }, { at: [0, HEM.y + 0.004, 0.006], wide: 0.203, deep: 0.152, square: 0.88 }, { at: [0, HEM.y, 0.006], wide: 0.209, deep: 0.158, square: 0.88 }, { at: [0, 0.9, 0.006], wide: 0.207, deep: 0.156, square: 0.88 }, { at: [0, 1.0, 0], wide: 0.199, deep: 0.148, square: 0.88 },
    { at: [0, 1.1, -0.006], wide: 0.197, deep: 0.145, square: 0.88 }, { at: [0, 1.2, -0.005], wide: 0.203, deep: 0.146, square: 0.86 }, { at: [0, 1.3, 0.002], wide: 0.21, deep: 0.147, square: 0.86 }, { at: [0, 1.37, 0.008], wide: 0.212, deep: 0.135, square: 0.88 }, { at: [0, 1.427, 0.012], wide: 0.204, deep: 0.115, square: 0.92, tilt: 0.05 }, { at: [0, 1.461, 0.015], wide: 0.175, deep: 0.1, square: 0.96, tilt: 0.16 }, { at: [0, 1.485, 0.016], wide: 0.123, deep: 0.09, tilt: 0.32 }, { at: [0, 1.5, 0.015], wide: 0.085, deep: 0.082, tilt: 0.42 },
];
const SHIRT_HEM = 2;
const UNDER_SLEEVE = 0.03;
const SHIRT_SURFACE = surfaceOf(SHIRT_RINGS.slice(SHIRT_HEM));
const shoulderOf = (side: Side): Vector3 => new Vector3(signOf(side) * ASIDE.shoulder, JOINT.shoulder, 0);
const raiseOf = (side: Side): number => signOf(side) * CUT_WITH_ARMS_OUT;

const raising = (side: Side): Matrix4 => {
  const { x, y, z } = shoulderOf(side);
  return new Matrix4().makeTranslation(x, y, z).multiply(new Matrix4().makeRotationZ(raiseOf(side))).multiply(new Matrix4().makeTranslation(-x, -y, -z));
};
const RAISING = { left: raising("left"), right: raising("right") } as const;
const raised = (side: Side, part: BufferGeometry): BufferGeometry => part.applyMatrix4(RAISING[side]);
const SHIRT_BONES = drapedOverThighs(chain([["neck", 0], ["chest", JOINT.neck + 0.01], ["spine", JOINT.chest], ["hips", JOINT.spine]]));
const UNDER_SHIRT = { from: 0.83, whole: 0.885 } as const;

const underShirt = (own: (place: Vector3) => Weights) => (place: Vector3): Weights => {
  const covered = smoothstep(place.y, UNDER_SHIRT.from, UNDER_SHIRT.whole);
  if (covered <= 0) return own(place);
  const held = new Map<Bone, number>();
  for (const [weights, share] of [[SHIRT_BONES(place), covered], [own(place), 1 - covered]] as const) for (const [bone, part] of weights) held.set(bone, (held.get(bone) ?? 0) + part * share);
  return [...held].toSorted(([, one], [, other]) => other - one).slice(0, 4);
};

function torso(clothes: Clothes): readonly BufferGeometry[] {
  const bones = SHIRT_BONES;
  const shirt = loft(SHIRT_RINGS, {
    color: clothes.shirt, round: 120, smooth: 9,
    shape: (angle, along, place) => hanging(angle, place) + (along > 0.1 ? 0.018 * near(place.y, 0.885, 0.1) * facing(angle, BACK, 0.95) : 0) - UNDER_SLEEVE * isUnderSleeve(place),
    shade: (angle, _, place) => shadeOfFold(hanging(angle, place)) * dusk(place.y, HEM.y + 0.016, 0.004, 0.3) * (1 - 0.3 * near(place.y, 1.26, 0.14) * (facing(angle, 0, 0.3) + facing(angle, Math.PI, 0.3))), bones,
  });
  const collar = loft([
    { at: [0, 1.488, 0.01], wide: 0.086, deep: 0.082, tilt: 0.42 }, { at: [0, 1.494, 0.01], wide: 0.091, deep: 0.087, tilt: 0.42 }, { at: [0, 1.504, 0.01], wide: 0.083, deep: 0.081, tilt: 0.42 }, { at: [0, 1.507, 0.01], wide: 0.075, deep: 0.074, tilt: 0.42 }, { at: [0, 1.496, 0.01], wide: 0.068, deep: 0.067, tilt: 0.42 },
  ], { color: clothes.rib, round: 48, smooth: 3, capped: false, bones });
  const neck = loft([{ at: [0, 1.42, 0.022], wide: 0.078, deep: 0.072 }, { at: [0, 1.47, 0.016], wide: 0.068, deep: 0.066 }, { at: [0, 1.53, 0.012], wide: 0.0625, deep: 0.0655 }, { at: [0, 1.575, 0], wide: 0.06, deep: 0.064 }, { at: [0, 1.62, -0.006], wide: 0.055, deep: 0.058 }], { color: clothes.skin, round: 32, shade: (_, __, { y }) => 1 - 0.25 * smoothstep(y, 1.52, 1.57), bones: chain([["head", 0], ["neck", JOINT.head], ["chest", JOINT.neck - 0.02]]) });
  return [worn("shirt", shirt), worn("knit", collar), worn("skin", neck), ...(["chest", "back"] as const).flatMap((where) => letteringOn(PRINT, { onto: shirt, side: where, middle: where === "back" ? 1.3 : 1.27, high: 0.088, color: clothes.print, edge: clothes.sock, bones }).map((part) => worn("print", part)))];
}

const SLEEVE_STRIPES = [["stripe", 1.264, 1.25], ["sock", 1.246, 1.236], ["stripe", 1.232, 1.218]] as const;
const sleeveDye = (y: number, clothes: Clothes): number => clothes[SLEEVE_STRIPES.find(([, top, bottom]) => y < top && y > bottom)?.[0] ?? "shirt"];

const sleeveFold = (angle: number, down: number): number => 0.006 * ridge(angle * 2.5 + 0.5 + down * 5) * smoothstep(down, 0.05, 0.2) + 0.005 * ridge(down * 20 + Math.cos(angle) * 1.4) * near(down, 0.13, 0.05);

function palmRings(side: Side): readonly Ring[] {
  const [out, x] = [signOf(side), signOf(side) * ASIDE.shoulder];
  return [{ at: [x, 0.8108, -0.002], wide: 0.0255, deep: 0.041 }, { at: [x - out * 0.003, 0.7716, -0.002], wide: 0.0235, deep: 0.0455 }, { at: [x - out * 0.006, 0.7436, -0.002], wide: 0.0195, deep: 0.0445 }, { at: [x - out * 0.007, 0.7346, -0.002], wide: 0.01, deep: 0.036 }];
}

const MUSCLES = [
  { grows: 0.0075, y: 1.215, high: 0.045, faces: FRONT, wide: 0.75 }, { grows: 0.006, y: 1.25, high: 0.055, faces: BACK, wide: 0.8 },
  { grows: 0.0055, y: 1.134, high: 0.016, faces: BACK, wide: 0.4 }, { grows: -0.004, y: 1.138, high: 0.014, faces: FRONT, wide: 0.7 },
  { grows: 0.003, y: 0.862, high: 0.012, faces: BACK, wide: 0.5 },
] as const;
const FOREARM = { grows: 0.0055, y: 1.075, high: 0.038, wide: 0.7, turnsOut: 0.8 } as const;

function muscle(angle: number, y: number, side: Side): number {
  const outerFront = side === "left" ? FRONT + FOREARM.turnsOut : FRONT - FOREARM.turnsOut;
  return MUSCLES.reduce((sum, { grows, y: middle, high, faces, wide }) => sum + grows * near(y, middle, high) * facing(angle, faces, wide), FOREARM.grows * near(y, FOREARM.y, FOREARM.high) * facing(angle, outerFront, FOREARM.wide));
}

function sleeve(side: Side, clothes: Clothes): readonly BufferGeometry[] {
  const x = signOf(side) * ASIDE.shoulder;
  const bones = chain([[`${side}Arm`, 0], [`${side}Forearm`, JOINT.elbow], [`${side}Hand`, JOINT.wrist - 0.02]]);
  const cloth = sleeveOn(SHIRT_SURFACE, {
    side, trunk: SHIRT_BONES,
    look: { dye: (down) => sleeveDye(JOINT.shoulder - down, clothes), fold: sleeveFold, shade: (angle, down) => dusk(down, 0.226, 0.004, 0.3) * dusk(down, 0.002, 0.004, 0.25) * shadeOfFold(sleeveFold(angle, down)) * (1 - 0.3 * near(down, 0.12, 0.1) * facing(angle, BACK, 0.7)) },
  });
  const arm = loft([
    { at: [x, 1.36, 0], wide: 0.05, deep: 0.056 }, { at: [x, 1.27, -0.003], wide: 0.052, deep: 0.059 }, { at: [x, 1.18, 0], wide: 0.046, deep: 0.05 }, { at: [x, 1.13, 0.002], wide: 0.044, deep: 0.046 }, { at: [x + signOf(side) * 0.003, 1.065, -0.002], wide: 0.048, deep: 0.0475 }, { at: [x, 0.97, -0.001], wide: 0.038, deep: 0.038 }, { at: [x, 0.89, 0], wide: 0.029, deep: 0.032 }, { at: [x, 0.85, 0], wide: 0.0265, deep: 0.0325 }, ...palmRings(side),
  ], { color: clothes.skin, smooth: 8, round: 44, bones, shape: (angle, _, { y }) => muscle(angle, y, side) });
  return [worn("sleeve", cloth), ...[arm, ...hand(side, clothes)].map((part) => worn("skin", raised(side, part)))];
}

const FINGERS = [{ z: -0.037, long: 0.085, curls: 0.022 }, { z: -0.013, long: 0.096, curls: 0.028 }, { z: 0.011, long: 0.089, curls: 0.034 }, { z: 0.033, long: 0.07, curls: 0.036 }] as const;

const PALM_END = JOINT.wrist - 0.1;

function hand(side: Side, clothes: Clothes): readonly BufferGeometry[] {
  const [out, x] = [signOf(side), signOf(side) * ASIDE.shoulder];
  const bones = only(`${side}Hand`);
  const color = clothes.skin;
  const fingers = FINGERS.map(({ z, long, curls }) => loft([
    { at: [x - out * 0.005, 0.7548, z], wide: 0.0135, deep: 0.0118 }, { at: [x - out * (0.007 + curls * 0.12), PALM_END - long * 0.35, z], wide: 0.0128, deep: 0.0115 }, { at: [x - out * (0.007 + curls * 0.5), PALM_END - long * 0.7, z * 0.96], wide: 0.0118, deep: 0.0108 }, { at: [x - out * (0.007 + curls * 0.95), PALM_END - long * 0.96, z * 0.92], wide: 0.0095, deep: 0.009 }, { at: [x - out * (0.007 + curls), PALM_END - long, z * 0.92], wide: 0.003, deep: 0.003 },
  ], { color, round: 14, smooth: 4, bones }));
  const thumb = loft([{ at: [x - out * 0.004, 0.822, -0.028], wide: 0.017, deep: 0.018 }, { at: [x - out * 0.016, 0.7828, -0.056], wide: 0.017, deep: 0.018 }, { at: [x - out * 0.026, 0.747, -0.066], wide: 0.0145, deep: 0.0155 }, { at: [x - out * 0.03, 0.7335, -0.067], wide: 0.006, deep: 0.006 }], { color, round: 14, smooth: 4, bones });
  return [...fingers, thumb];
}

const SEAT = { y: 0.872, above: 0.055, below: 0.1, deep: 0.03, aside: 0.082, wide: 0.055, cleft: 0.009 } as const;
const STRIPE_HALF = 0.034;
const PANTS = { crotch: 0.7, covers: 0.75, under: 0.012 } as const;
const PANTS_RINGS: readonly Ring[] = [
  { at: [0, 0.94, 0.005], wide: 0.179, deep: 0.114, square: 0.92 }, { at: [0, 0.89, 0.005], wide: 0.193, deep: 0.122, square: 0.88 }, { at: [0, 0.84, 0.003], wide: 0.1995, deep: 0.1245, square: 0.84 },
  { at: [0, 0.79, 0.001], wide: 0.2, deep: 0.1235, square: 0.8 }, { at: [0, 0.755, 0], wide: 0.196, deep: 0.118, square: 0.8 }, { at: [0, 0.725, 0], wide: 0.165, deep: 0.095, square: 0.85 }, { at: [0, PANTS.crotch, 0], wide: 0.1, deep: 0.05 },
];

function cheeks(angle: number, { x, y }: Vector3): number {
  const high = near(y, SEAT.y, y > SEAT.y ? SEAT.above : SEAT.below);
  return Math.max(0, -Math.sin(angle)) ** 0.6 * high * (SEAT.deep * near(Math.abs(x), SEAT.aside, SEAT.wide) - SEAT.cleft * near(x, 0, 0.018));
}

function pants(clothes: Clothes): BufferGeometry {
  const drape = (angle: number, y: number): number => 0.004 * ridge((y - 0.79) * 17 + Math.cos(angle * 2) * 1.8) * near(y, 0.78, 0.05) * facing(angle, FRONT, 0.9);
  return worn("shorts", loft(PANTS_RINGS, {
    color: clothes.shorts, round: 84, smooth: 5,
    shape: (angle, _, place) => cheeks(angle, place) + drape(angle, place.y),
    dye: (_, { x, z }) => (Math.abs(x) > 0.1 && Math.abs(z) < STRIPE_HALF ? clothes.side : clothes.shorts),
    shade: (angle, _, { x, y }) => (1 - 0.22 * near(x, 0, 0.012) * facing(angle, BACK, 1) * near(y, 0.85, 0.09)) * (1 - 0.3 * near(x, 0, 0.03) * smoothstep(0.78 - y, 0, 0.05)),
    bones: underShirt(({ x, y }) => {
      const [follows, right] = [1 - smoothstep(y, JOINT.hips - 0.03 - JOINT_BLEND, JOINT.hips - 0.03 + JOINT_BLEND), smoothstep(x, -0.07, 0.07)];
      return [["hips", 1 - follows], ["leftThigh", follows * (1 - right)], ["rightThigh", follows * right]];
    }),
  }));
}


function shortsRings(side: Side): readonly Ring[] {
  const out = signOf(side);
  const x = out * ASIDE.hip;
  return [
    { at: [x * 0.98, 0.85, 0.003], wide: 0.09, deep: 0.108 }, { at: [x, 0.82, 0.002], wide: 0.1, deep: 0.119 }, { at: [x * 1.06, 0.77, 0], wide: 0.103, deep: 0.119 }, { at: [x * 1.11, 0.66, -0.004], wide: 0.104, deep: 0.115 }, { at: [x * 1.14, 0.54, -0.005], wide: 0.106, deep: 0.117 },
    { at: [x * 1.14, 0.517, -0.005], wide: 0.106, deep: 0.117 }, { at: [x * 1.14, 0.519, -0.005], wide: 0.097, deep: 0.108 }, { at: [x * 1.05, 0.62, -0.002], wide: 0.072, deep: 0.078 },
  ];
}
const SHORTS_BONES = Object.fromEntries(SIDES.map((side) => [side, underShirt(chain([["hips", 0], [`${side}Thigh`, JOINT.hips - 0.03], [`${side}Shin`, 0.45]]))])) as Readonly<Record<Side, (place: Vector3) => Weights>>;

function leg(side: Side, clothes: Clothes): readonly BufferGeometry[] {
  const out = signOf(side);
  const x = out * ASIDE.hip;
  const bones = chain([["hips", 0], [`${side}Thigh`, JOINT.hips - 0.03], [`${side}Shin`, JOINT.knee]]);
  const drape = (angle: number, y: number): number => 0.008 * ridge(angle * 3 + out + (y - 0.6) * 3) * (1 - smoothstep(y, 0.56, 0.78)) + 0.004 * ridge((y - 0.79) * 17 + Math.cos(angle - inside(side)) * 1.8) * near(y, 0.77, 0.06) * facing(angle, FRONT, 1.1);
  const shorts = loft(shortsRings(side), {
    color: clothes.shorts, round: 72, smooth: 14, bones: SHORTS_BONES[side],
    shape: (angle, along, { y }) => (along < 0.86 ? drape(angle, y) - PANTS.under * smoothstep(y, PANTS.covers, PANTS.covers + 0.04) : 0),
    dye: (angle, { z }) => (facing(angle, outside(side), 1) > 0.5 && Math.abs(z) < STRIPE_HALF ? clothes.side : clothes.shorts),
    shade: (angle, along, { y }) => (along > 0.88 ? 0.4 : dusk(y, 0.54, 0.004, 0.3) * shadeOfFold(drape(angle, y))) * (1 - 0.3 * near(y, 0.75, 0.12) * facing(angle, inside(side), 0.6)),
  });
  const inwards = -out;
  const skin = loft([
    { at: [x, 0.66, -0.003], wide: 0.074, deep: 0.08 }, { at: [x, 0.57, -0.004], wide: 0.063, deep: 0.067 }, { at: [x, 0.5, -0.002], wide: 0.057, deep: 0.062 }, { at: [x, 0.445, 0.005], wide: 0.055, deep: 0.059 }, { at: [x + inwards * 0.003, 0.365, 0.014], wide: 0.0605, deep: 0.066 }, { at: [x, 0.28, 0.011], wide: 0.049, deep: 0.053 }, { at: [x, 0.2, 0.006], wide: 0.038, deep: 0.042 },
  ], { color: clothes.skin, round: 36, smooth: 6, shape: (angle, _, { y }) => 0.0035 * near(y, 0.5, 0.03) * facing(angle, FRONT, 0.5) - 0.0025 * near(y, 0.445, 0.02) * facing(angle, FRONT, 0.9), shade: (_, __, { y }) => 1 - 0.35 * smoothstep(y, 0.47, 0.54), bones });
  const sock = loft([
    { at: [x, 0.3, 0.012], wide: 0.046, deep: 0.05 }, { at: [x, 0.299, 0.012], wide: 0.055, deep: 0.059 }, { at: [x, 0.25, 0.01], wide: 0.049, deep: 0.052 }, { at: [x, 0.18, 0.007], wide: 0.041, deep: 0.045 }, { at: [x, 0.125, 0.008], wide: 0.039, deep: 0.046 }, { at: [x, 0.08, 0.012], wide: 0.042, deep: 0.054 },
  ], {
    color: clothes.sock, round: 32, smooth: 14, bones: chain([[`${side}Shin`, 0], [`${side}Foot`, JOINT.ankle + 0.02]]),
    dye: (_, { y }) => (Math.abs(y - 0.276) < 0.006 ? clothes.side : Math.abs(y - 0.256) < 0.006 ? clothes.stripe : clothes.sock),
    shape: (angle, _, { y }) => 0.0015 * Math.sin(y * 260 + Math.sin(angle) * 1.2) * (1 - smoothstep(y, 0.15, 0.19)),
    shade: (_, __, { y }) => dusk(y, 0.13, 0.012, 0.25),
  });
  return [worn("shorts", shorts), worn("skin", skin), worn("knit", sock)];
}

const LACES = { from: -0.1, to: -0.022, apart: 0.0195, wide: 0.3, tongue: 0.42 } as const;
const SWOOP = { from: -0.052, leans: 0.55, half: 0.0055, apart: 0.021 } as const;

function shoeDye(clothes: Clothes): (angle: number, place: Vector3) => number {
  const isOnStripe = (y: number, z: number): boolean => [0, 1].some((index) => Math.abs(z - SWOOP.from - index * SWOOP.apart - (y - 0.06) * SWOOP.leans) < SWOOP.half);
  return (angle, { y, z }) => {
    const fromTop = Math.abs(Math.atan2(Math.sin(angle - Math.PI / 2), Math.cos(angle - Math.PI / 2)));
    if (z > LACES.from && z < LACES.to && fromTop < LACES.tongue) return fromTop < LACES.wide && ((z - LACES.from) / LACES.apart) % 1 < 0.5 ? clothes.sock : clothes.side;
    return z < 0.02 && fromTop > 0.75 && isOnStripe(y, z) ? clothes.stripe : clothes.shoe;
  };
}

const TOE_BLEND = 0.022;
const SHOE_LONGER = 1.055;

function shoe(side: Side, clothes: Clothes): readonly BufferGeometry[] {
  const [x, inward] = [signOf(side) * ASIDE.hip, -signOf(side)];
  const bones = ({ z }: Vector3): Weights => {
    const bent = smoothstep(-z, FOOT.ball - TOE_BLEND, FOOT.ball + TOE_BLEND);
    return bent <= 0 ? [[`${side}Foot`, 1]] : [[`${side}Foot`, 1 - bent], [`${side}Toe`, bent]];
  };
  const ringOf = (z: number, wide: number, [low, high]: readonly [number, number], square = 0.72, aside = 0): Ring => ({ at: [x + inward * aside, (low + high) / 2, z * SHOE_LONGER], wide, deep: (high - low) / 2, square });
  const sole = loft([
    ringOf(0.09, 0.016, [0.006, 0.026], 0.7), ringOf(0.084, 0.034, [0.001, 0.03], 0.6), ringOf(0.05, 0.041, [0, 0.03], 0.5), ringOf(0, 0.04, [0, 0.029], 0.5), ringOf(-0.06, 0.047, [0, 0.028], 0.5, 0.002), ringOf(-0.115, 0.053, [0, 0.028], 0.5, 0.004), ringOf(-0.155, 0.047, [0.001, 0.03], 0.55, 0.007), ringOf(-0.182, 0.03, [0.005, 0.032], 0.65, 0.01), ringOf(-0.191, 0.012, [0.01, 0.028], 0.9, 0.011),
  ], { color: clothes.sole, along: "ahead", smooth: 6, round: 32, shade: (_, __, { y }) => (y < 0.004 ? 0.6 : 1), bones });
  const upper = loft([
    ringOf(0.082, 0.014, [0.03, 0.09], 0.9), ringOf(0.077, 0.029, [0.024, 0.1], 0.85), ringOf(0.055, 0.037, [0.022, 0.1], 0.8), ringOf(0.02, 0.0385, [0.022, 0.097], 0.8), ringOf(-0.015, 0.041, [0.022, 0.101], 0.85), ringOf(-0.05, 0.044, [0.022, 0.09], 0.88), ringOf(-0.09, 0.048, [0.022, 0.071], 0.84, 0.003), ringOf(-0.13, 0.048, [0.022, 0.058], 0.76, 0.005), ringOf(-0.163, 0.037, [0.023, 0.05], 0.76, 0.008), ringOf(-0.182, 0.016, [0.025, 0.04], 0.95, 0.01),
  ], {
    color: clothes.shoe, along: "ahead", smooth: 22, round: 120, dye: shoeDye(clothes), bones,
    shape: (angle, _, { z }) => (Math.sin(angle) > 0.4 && z > LACES.from && z < LACES.to ? 0.0022 * Math.max(0, Math.sin(((z - LACES.from) / LACES.apart) * Math.PI * 2)) : 0),
    shade: (_, __, { y, z }) => dusk(y, 0.031, 0.005, 0.35) * (1 - 0.22 * near(z, -0.128 + (y - 0.03) * 0.3, 0.0022)),
  });
  const collar = loft([
    { at: [x, 0.08, 0.012], wide: 0.043, deep: 0.056 }, { at: [x, 0.1, 0.012], wide: 0.05, deep: 0.065 }, { at: [x, 0.109, 0.012], wide: 0.049, deep: 0.064 }, { at: [x, 0.111, 0.012], wide: 0.045, deep: 0.06 }, { at: [x, 0.1, 0.012], wide: 0.041, deep: 0.053 },
  ], { color: clothes.side, smooth: 6, round: 40, capped: false, bones });
  return [worn("shoe", sole), worn("shoe", upper), worn("knit", collar)];
}

export type FigureBody = Readonly<{ mesh: SkinnedMesh; bones: Readonly<Record<Bone, ThreeBone>>; take: (pose: Pose) => void }>;

type Parts = readonly (readonly BufferGeometry[])[];
export const bodySteps = (clothes: Clothes = CLOTHES): readonly (() => readonly BufferGeometry[])[] => [() => torso(clothes), () => [pants(clothes)], ...SIDES.flatMap((side) => [() => sleeve(side, clothes), () => leg(side, clothes), () => shoe(side, clothes)])];

export function createBody(clothes: Clothes = CLOTHES, parts: Parts = bodySteps(clothes).map((make) => make())): FigureBody {
  const shape = joined(parts.flat());
  const mesh = new SkinnedMesh(shape, wornMaterial());
  const bones = Object.fromEntries(BONES.map((name) => {
    const bone = new ThreeBone();
    bone.name = name;
    return [name, bone];
  })) as Record<Bone, ThreeBone>;
  for (const name of BONES) {
    const { parent, at: [x, y, z] } = JOINTS[name];
    const [fromX, fromY, fromZ] = parent === undefined ? [0, 0, 0] : JOINTS[parent].at;
    bones[name].position.set(x - fromX, y - fromY, z - fromZ);
    if (parent === undefined) mesh.add(bones[name]);
    else bones[parent].add(bones[name]);
  }
  bones.head.add(createHead({ ...clothes, brim: clothes.stripe }));
  for (const side of SIDES) bones[`${side}Arm`].rotation.z = raiseOf(side);
  mesh.updateMatrixWorld(true);
  mesh.bind(new Skeleton(BONES.map((name) => bones[name])));
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return {
    mesh,
    bones,
    take: ({ hips, turns }) => {
      bones.hips.position.copy(hips);
      for (const name of BONES) bones[name].quaternion.copy(turns[name]);
    },
  };
}

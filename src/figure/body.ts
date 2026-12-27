import { Bone as ThreeBone, MathUtils, MeshStandardMaterial, Skeleton, SkinnedMesh } from "three";
import type { BufferGeometry, Vector3 } from "three";
import { createHelmet } from "./helmet";
import { joined, loft } from "./loft";
import type { Ring, Weights } from "./loft";
import { letteringOn } from "./lettering";
import { ASIDE, BONES, JOINT, JOINTS, SIDES, signOf } from "./skeleton";
import type { Bone, Pose, Side } from "./skeleton";

const { smoothstep } = MathUtils;
export const CLOTHES = { helmet: 0x17181b, visor: 0x0d0f13, stripe: 0xf7b000, shirt: 0x1f2024, print: 0xf7b000, shorts: 0xf0aa08, side: 0x1c1d21, rib: 0x141518, glove: 0x1b1c20, sock: 0xf1eee6, shoe: 0xe8e4da, sole: 0xf3efe6, skin: 0xc68e6c } as const;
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

type Fold = Readonly<{ y: number; reach: number; depth: number; turn: number }>;
const folds = (places: readonly Fold[]) => (angle: number, _: number, { y }: Vector3): number =>
  places.reduce((sum, { y: at, reach, depth, turn }) => sum + depth * near(y, at, reach) * Math.sin(((y - at) / reach) * 3.4 + Math.sin(angle + turn) * 1.6), 0);
const dusk = (value: number, middle: number, width: number, depth: number): number => 1 - depth * near(value, middle, width);

const outside = (side: Side): number => (side === "left" ? Math.PI : 0);
const inside = (side: Side): number => outside(side) + Math.PI;

const HEM = { y: 0.868, from: 1.05, follows: 0.92 } as const;
const PRINT = ["I", "O", "W", "A"] as const;

const drapedOverThighs = (upper: (place: Vector3) => Weights) => (place: Vector3): Weights => {
  const follows = HEM.follows * (1 - smoothstep(place.y, HEM.y, HEM.from));
  if (follows <= 0) return upper(place);
  const right = smoothstep(place.x, -0.07, 0.07);
  return [["hips", 1 - follows], ["leftThigh", follows * (1 - right)], ["rightThigh", follows * right]];
};

const ridge = (phase: number): number => (1 - Math.abs(Math.sin(phase))) ** 2;
const CREASES = { deep: 0.0085, settles: 1.2, slack: 0.006 } as const;

function hanging(angle: number, { y }: Vector3): number {
  const loose = 1 - smoothstep(y, 0.93, CREASES.settles);
  const beside = facing(angle, 0, 0.75) + facing(angle, Math.PI, 0.75);
  const down = ridge(angle * 3.5 + 0.7 + (y - 0.9) * 2.2) * (0.35 + 0.65 * loose) * (1 - smoothstep(y, 1.12, 1.3));
  const slack = ridge((y - 0.96) * 21 + Math.cos(angle * 2 + 0.6) * 1.3) * near(y, 1.03, 0.09) * beside;
  const fromArmpit = ridge((y - 1.3) * 15 - Math.abs(Math.cos(angle)) * 3.4) * near(y, 1.27, 0.07) * (1 - beside) * smoothstep(Math.abs(Math.cos(angle)), 0.45, 0.75);
  return CREASES.deep * down + CREASES.slack * (slack + fromArmpit);
}
const shadeOfFold = (raised: number): number => 0.8 + 0.2 * smoothstep(raised, 0, 0.005);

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
  const shirt = loft([
    { at: [0, 0.94, 0.004], wide: 0.155, deep: 0.115, square: 0.88 }, { at: [0, HEM.y + 0.004, 0.006], wide: 0.2, deep: 0.145, square: 0.86 }, { at: [0, HEM.y, 0.006], wide: 0.206, deep: 0.151, square: 0.86 }, { at: [0, 0.9, 0.006], wide: 0.203, deep: 0.149, square: 0.86 }, { at: [0, 1.0, 0.003], wide: 0.188, deep: 0.135, square: 0.86 },
    { at: [0, 1.12, 0], wide: 0.177, deep: 0.123, square: 0.85 }, { at: [0, 1.23, -0.003], wide: 0.187, deep: 0.125, square: 0.84 }, { at: [0, 1.33, -0.002], wide: 0.2, deep: 0.127, square: 0.85 }, { at: [0, 1.405, 0.006], wide: 0.199, deep: 0.114, square: 0.87 }, { at: [0, 1.45, 0.012], wide: 0.17, deep: 0.096, square: 0.93 }, { at: [0, 1.482, 0.015], wide: 0.112, deep: 0.085 }, { at: [0, 1.496, 0.015], wide: 0.087, deep: 0.079 },
  ], {
    color: clothes.shirt, round: 120, smooth: 9,
    shape: (angle, along, place) => hanging(angle, place) + (along > 0.1 ? 0.028 * near(place.y, 0.885, 0.085) * facing(angle, BACK, 0.95) : 0),
    shade: (angle, _, place) => shadeOfFold(hanging(angle, place)) * dusk(place.y, HEM.y + 0.016, 0.004, 0.3) * (1 - 0.3 * near(place.y, 1.26, 0.14) * (facing(angle, 0, 0.3) + facing(angle, Math.PI, 0.3))), bones,
  });
  const collar = loft([
    { at: [0, 1.478, 0.015], wide: 0.086, deep: 0.079 }, { at: [0, 1.488, 0.015], wide: 0.093, deep: 0.086 }, { at: [0, 1.499, 0.015], wide: 0.085, deep: 0.08 }, { at: [0, 1.502, 0.015], wide: 0.076, deep: 0.072 }, { at: [0, 1.49, 0.015], wide: 0.068, deep: 0.066 },
  ], { color: clothes.rib, round: 36, smooth: 3, capped: false, bones });
  const neck = loft([{ at: [0, 1.44, 0.014], wide: 0.07, deep: 0.068 }, { at: [0, 1.49, 0.013], wide: 0.062, deep: 0.063 }, { at: [0, 1.53, 0.01], wide: 0.057, deep: 0.06 }, { at: [0, 1.6, 0.006], wide: 0.056, deep: 0.06 }], { color: clothes.skin, round: 28, shade: (_, __, { y }) => 1 - 0.35 * smoothstep(y, 1.51, 1.55), bones: chain([["head", 0], ["neck", JOINT.head], ["chest", JOINT.neck - 0.02]]) });
  return [shirt, collar, neck, ...(["chest", "back"] as const).flatMap((where) => letteringOn(PRINT, { onto: shirt, side: where, middle: where === "back" ? 1.3 : 1.27, high: 0.088, color: clothes.print, edge: clothes.sock, bones }))];
}

const SLEEVE_STRIPES = [["stripe", 1.252, 1.236], ["sock", 1.232, 1.222], ["stripe", 1.218, 1.202]] as const;
const sleeveDye = (y: number, clothes: Clothes): number => clothes[SLEEVE_STRIPES.find(([, top, bottom]) => y < top && y > bottom)?.[0] ?? "shirt"];

function sleeve(side: Side, clothes: Clothes): readonly BufferGeometry[] {
  const x = signOf(side) * ASIDE.shoulder;
  const bones = chain([[`${side}Arm`, 0], [`${side}Forearm`, JOINT.elbow], [`${side}Hand`, JOINT.wrist - 0.02]]);
  const cloth = loft([
    { at: [x * 0.55, 1.452, 0.008], wide: 0.02, deep: 0.045 }, { at: [x * 0.72, 1.45, 0.008], wide: 0.047, deep: 0.074 }, { at: [x * 0.9, 1.425, 0.006], wide: 0.066, deep: 0.087 }, { at: [x * 1.02, 1.37, 0.003], wide: 0.075, deep: 0.092 }, { at: [x * 1.09, 1.28, 0], wide: 0.081, deep: 0.095 },
    { at: [x * 1.12, 1.178, 0], wide: 0.085, deep: 0.098 }, { at: [x * 1.12, 1.166, 0], wide: 0.084, deep: 0.097 }, { at: [x * 1.12, 1.168, 0], wide: 0.076, deep: 0.089 }, { at: [x, 1.27, 0], wide: 0.046, deep: 0.051 },
  ], {
    color: clothes.shirt, smooth: 20, round: 40, bones: only(`${side}Arm`), dye: (_, { y }) => sleeveDye(y, clothes),
    shape: (angle, along, place) => folds([{ y: 1.27, reach: 0.06, depth: 0.006, turn: 0.7 }])(angle, along, place) + 0.004 * Math.sin(angle * 5) * (1 - smoothstep(place.y, 1.18, 1.3)),
    shade: (angle, along, { y }) => (along > 0.88 ? 0.4 : dusk(y, 1.184, 0.004, 0.3)) * (1 - 0.3 * near(y, 1.32, 0.12) * facing(angle, inside(side), 0.7)),
  });
  const arm = loft([
    { at: [x, 1.34, 0], wide: 0.047, deep: 0.051 }, { at: [x, 1.24, -0.002], wide: 0.047, deep: 0.052 }, { at: [x, 1.17, 0], wide: 0.043, deep: 0.046 }, { at: [x, 1.12, 0], wide: 0.043, deep: 0.044 }, { at: [x, 1.07, -0.002], wide: 0.045, deep: 0.046 }, { at: [x, 0.98, -0.001], wide: 0.035, deep: 0.037 }, { at: [x, 0.91, 0], wide: 0.028, deep: 0.032 }, { at: [x, 0.88, 0], wide: 0.027, deep: 0.031 },
  ], { color: clothes.skin, smooth: 6, round: 28, bones });
  return [cloth, arm, ...glove(side, clothes)];
}

const FINGERS = [{ z: -0.037, long: 0.076, curls: 0.022 }, { z: -0.013, long: 0.086, curls: 0.028 }, { z: 0.011, long: 0.08, curls: 0.034 }, { z: 0.033, long: 0.063, curls: 0.036 }] as const;

function glove(side: Side, clothes: Clothes): readonly BufferGeometry[] {
  const [out, x] = [signOf(side), signOf(side) * ASIDE.shoulder];
  const bones = only(`${side}Hand`);
  const color = clothes.glove;
  const gauntlet = loft([{ at: [x, 0.925, 0], wide: 0.022, deep: 0.026 }, { at: [x, 0.924, 0], wide: 0.034, deep: 0.038 }, { at: [x, 0.905, 0], wide: 0.034, deep: 0.038 }, { at: [x, 0.885, 0], wide: 0.031, deep: 0.037 }, { at: [x, 0.87, 0], wide: 0.03, deep: 0.036 }], { color, smooth: 4, bones });
  const band = loft([{ at: [x, 0.915, 0], wide: 0.0355, deep: 0.0395 }, { at: [x, 0.903, 0], wide: 0.0355, deep: 0.0395 }], { color: clothes.stripe, smooth: 1, capped: false, bones });
  const palm = loft([
    { at: [x, 0.885, 0], wide: 0.028, deep: 0.034 }, { at: [x, 0.85, -0.002], wide: 0.027, deep: 0.042 }, { at: [x - out * 0.003, 0.815, -0.002], wide: 0.024, deep: 0.046 }, { at: [x - out * 0.006, 0.79, -0.002], wide: 0.02, deep: 0.045 }, { at: [x - out * 0.007, 0.782, -0.002], wide: 0.01, deep: 0.036 },
  ], { color, round: 28, smooth: 5, bones });
  const fingers = FINGERS.map(({ z, long, curls }) => loft([
    { at: [x - out * 0.005, 0.8, z], wide: 0.0135, deep: 0.0118 }, { at: [x - out * (0.007 + curls * 0.12), 0.795 - long * 0.35, z], wide: 0.0128, deep: 0.0115 }, { at: [x - out * (0.007 + curls * 0.5), 0.795 - long * 0.7, z * 0.96], wide: 0.0118, deep: 0.0108 }, { at: [x - out * (0.007 + curls * 0.95), 0.795 - long * 0.96, z * 0.92], wide: 0.0095, deep: 0.009 }, { at: [x - out * (0.007 + curls), 0.795 - long, z * 0.92], wide: 0.003, deep: 0.003 },
  ], { color, round: 14, smooth: 4, bones }));
  const thumb = loft([{ at: [x - out * 0.004, 0.86, -0.028], wide: 0.017, deep: 0.018 }, { at: [x - out * 0.016, 0.825, -0.056], wide: 0.017, deep: 0.018 }, { at: [x - out * 0.026, 0.793, -0.066], wide: 0.0145, deep: 0.0155 }, { at: [x - out * 0.03, 0.781, -0.067], wide: 0.006, deep: 0.006 }], { color, round: 14, smooth: 4, bones });
  return [gauntlet, band, palm, ...fingers, thumb];
}

const SEAT = { y: 0.845, high: 0.05, deep: 0.036, wide: 0.75, crease: 0.782 } as const;
const seat = (angle: number, y: number): number => SEAT.deep * near(y, SEAT.y, SEAT.high) * facing(angle, BACK, SEAT.wide) - 0.012 * near(y, SEAT.crease, 0.025) * facing(angle, BACK, SEAT.wide);

const SIDE_STRIPE = 0.3;
const isOnStripe = (angle: number, side: Side): boolean => Math.abs(Math.atan2(Math.sin(angle - outside(side)), Math.cos(angle - outside(side)))) < SIDE_STRIPE;

function leg(side: Side, clothes: Clothes): readonly BufferGeometry[] {
  const out = signOf(side);
  const x = out * ASIDE.hip;
  const bones = chain([["hips", 0], [`${side}Thigh`, JOINT.hips - 0.03], [`${side}Shin`, JOINT.knee]]);
  const drape = folds([{ y: 0.63, reach: 0.075, depth: 0.008, turn: 1.1 + out }, { y: 0.78, reach: 0.05, depth: 0.004, turn: 2 }]);
  const shorts = loft([
    { at: [out * 0.05, 1.02, 0.004], wide: 0.045, deep: 0.06 }, { at: [out * 0.066, 0.95, 0.006], wide: 0.068, deep: 0.086 }, { at: [x * 0.96, 0.89, 0.005], wide: 0.088, deep: 0.106 }, { at: [x, 0.85, 0.003], wide: 0.099, deep: 0.118 }, { at: [x * 1.08, 0.78, 0], wide: 0.107, deep: 0.119 }, { at: [x * 1.14, 0.66, -0.004], wide: 0.112, deep: 0.121 }, { at: [x * 1.18, 0.52, -0.004], wide: 0.117, deep: 0.126 },
    { at: [x * 1.18, 0.497, -0.004], wide: 0.117, deep: 0.126 }, { at: [x * 1.18, 0.499, -0.004], wide: 0.107, deep: 0.116 }, { at: [x * 1.06, 0.62, -0.002], wide: 0.07, deep: 0.076 },
  ], {
    color: clothes.shorts, round: 60, smooth: 8, bones: underShirt(chain([["hips", 0], [`${side}Thigh`, JOINT.hips - 0.03], [`${side}Shin`, 0.462]])),
    shape: (angle, along, place) => (along < 0.86 ? drape(angle, along, place) + seat(angle, place.y) + 0.005 * Math.sin(angle * 6 + out) * (1 - smoothstep(place.y, 0.54, 0.74)) : 0),
    dye: (angle) => (isOnStripe(angle, side) ? clothes.side : clothes.shorts),
    shade: (angle, along, { y }) => (along > 0.88 ? 0.4 : dusk(y, 0.52, 0.004, 0.3)) * (1 - 0.25 * near(y, SEAT.crease, 0.02) * facing(angle, BACK, 0.8)) * (1 - 0.3 * near(y, 0.75, 0.12) * facing(angle, inside(side), 0.6)),
  });
  const skin = loft([
    { at: [x, 0.66, -0.003], wide: 0.064, deep: 0.069 }, { at: [x, 0.57, -0.004], wide: 0.056, deep: 0.061 }, { at: [x, 0.5, 0.001], wide: 0.053, deep: 0.058 }, { at: [x, 0.44, 0.008], wide: 0.055, deep: 0.06 }, { at: [x, 0.37, 0.013], wide: 0.056, deep: 0.061 }, { at: [x, 0.28, 0.01], wide: 0.047, deep: 0.05 }, { at: [x, 0.2, 0.006], wide: 0.037, deep: 0.041 },
  ], { color: clothes.skin, round: 32, smooth: 6, shade: (_, __, { y }) => 1 - 0.35 * smoothstep(y, 0.47, 0.54), bones });
  const sock = loft([
    { at: [x, 0.317, 0.012], wide: 0.046, deep: 0.05 }, { at: [x, 0.316, 0.012], wide: 0.056, deep: 0.06 }, { at: [x, 0.27, 0.01], wide: 0.052, deep: 0.055 }, { at: [x, 0.2, 0.007], wide: 0.046, deep: 0.05 }, { at: [x, 0.13, 0.008], wide: 0.044, deep: 0.051 }, { at: [x, 0.08, 0.012], wide: 0.042, deep: 0.054 },
  ], {
    color: clothes.sock, round: 32, smooth: 14, bones: chain([[`${side}Shin`, 0], [`${side}Foot`, JOINT.ankle + 0.02]]),
    dye: (_, { y }) => (Math.abs(y - 0.29) < 0.007 ? clothes.side : Math.abs(y - 0.268) < 0.007 ? clothes.stripe : clothes.sock),
    shape: (angle, _, { y }) => 0.003 * Math.sin(y * 260 + Math.sin(angle) * 1.2) * (1 - smoothstep(y, 0.18, 0.22)),
    shade: (_, __, { y }) => dusk(y, 0.14, 0.012, 0.3),
  });
  return [shorts, skin, sock];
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

function shoe(side: Side, clothes: Clothes): readonly BufferGeometry[] {
  const [x, inward] = [signOf(side) * ASIDE.hip, -signOf(side)];
  const bones = only(`${side}Foot`);
  const ringOf = (z: number, wide: number, [low, high]: readonly [number, number], square = 0.72, aside = 0): Ring => ({ at: [x + inward * aside, (low + high) / 2, z], wide, deep: (high - low) / 2, square });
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
  return [sole, upper, collar];
}

export type FigureBody = Readonly<{ mesh: SkinnedMesh; bones: Readonly<Record<Bone, ThreeBone>>; take: (pose: Pose) => void }>;

export function createBody(clothes: Clothes = CLOTHES): FigureBody {
  const shape = joined([...torso(clothes), ...SIDES.flatMap((side) => [...sleeve(side, clothes), ...leg(side, clothes), ...shoe(side, clothes)])]);
  const mesh = new SkinnedMesh(shape, new MeshStandardMaterial({ vertexColors: true, roughness: 0.86 }));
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
  bones.head.add(createHelmet(clothes));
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

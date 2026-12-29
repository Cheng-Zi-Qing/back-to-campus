import { Bone as ThreeBone, MathUtils, Matrix4, Quaternion, Skeleton, SkinnedMesh, Vector3 } from "three";
import type { BufferGeometry, Group } from "three";
import manBody from "./bodies/man.json";
import { requirePresent } from "../invariant";
import { worn, wornMaterial } from "./cloth";
import { createFutureHelmet } from "./futureHelmet";
import { HELMET_STYLES } from "./helmetStyle";
import { dressed } from "./human";
import { joined, loft } from "./loft";
import type { Ring, Weights } from "./loft";
import { ASIDE, BINDS, BONES, FOOT, JOINT, JOINTS, OWN_FOOT, SIDES, signOf } from "./skeleton";
import type { Bone, Pose, Side } from "./skeleton";
import { createSwungCloth } from "./swungCloth";
import type { Swing } from "./swungCloth";

const { smoothstep } = MathUtils;
export const CLOTHES = { cap: 0x292a2e, shades: 0xd89c28, hair: 0x2b1d14, lips: 0xa8685a, stripe: 0xdfa011, shirt: 0x303136, print: 0xdfa011, shorts: 0xd6980f, side: 0x2e2f34, rib: 0x2a2b2f, sock: 0xdedbd3, shoe: 0xdcd8ce, sole: 0xe0dcd2, skin: 0xc68e6c } as const;
export type Clothes = Readonly<Record<keyof typeof CLOTHES, number>>;
const near = (value: number, middle: number, width: number): number => Math.exp(-(((value - middle) / width) ** 2));
const dusk = (value: number, middle: number, width: number, depth: number): number => 1 - depth * near(value, middle, width);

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

const SHOE_LONGER = 1.055;

const SHOE = { long: 0.2965, back: 0.095, wide: 0.106, ankle: 0.09, room: 0.026, behind: 0.011, beside: 0.012 } as const;
const TOE_BLEND = 0.022;
const FITS = {
  longer: (OWN_FOOT.to - OWN_FOOT.from + SHOE.room) / SHOE.long, wider: (OWN_FOOT.wide - OWN_FOOT.narrow + SHOE.beside) / SHOE.wide, taller: JOINT.ankle / SHOE.ankle,
  ahead: OWN_FOOT.to + SHOE.behind, aside: (OWN_FOOT.wide + OWN_FOOT.narrow) / 2,
} as const;

function onFoot(side: Side): Matrix4 {
  const [x = 0, , z = 0, ...turn] = requirePresent(BINDS[`${side}Foot`], "resting foot");
  return new Matrix4().compose(new Vector3(x, 0, z), new Quaternion().fromArray(turn), new Vector3(1, 1, 1))
    .multiply(new Matrix4().makeTranslation(signOf(side) * FITS.aside, 0, FITS.ahead - SHOE.back * FITS.longer))
    .multiply(new Matrix4().makeScale(FITS.wider, FITS.taller, FITS.longer))
    .multiply(new Matrix4().makeTranslation(-signOf(side) * ASIDE.hip, 0, 0));
}

function shoe(side: Side, clothes: Clothes): readonly BufferGeometry[] {
  const [x, inward] = [signOf(side) * ASIDE.hip, -signOf(side)];
  const bones = ({ z }: Vector3): Weights => {
    const bent = smoothstep(-(z * FITS.longer + FITS.ahead - SHOE.back * FITS.longer), FOOT.ball - TOE_BLEND, FOOT.ball + TOE_BLEND);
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
  return [worn("shoe", sole), worn("shoe", upper), worn("knit", collar)].map((part) => part.applyMatrix4(onFoot(side)));
}

export type FigureBody = Readonly<{ mesh: SkinnedMesh; bones: Readonly<Record<Bone, ThreeBone>>; take: (pose: Pose, swing?: Swing) => void }>;

type Parts = readonly (readonly BufferGeometry[])[];
export const bodySteps = (clothes: Clothes = CLOTHES): readonly (() => readonly BufferGeometry[])[] => [() => dressed(manBody, clothes), ...SIDES.map((side) => () => shoe(side, clothes))];

function restingAt(bone: Bone): Matrix4 {
  const [x = 0, y = 0, z = 0, ...turn] = requirePresent(BINDS[bone], "resting bone");
  return new Matrix4().compose(new Vector3(x, y, z), new Quaternion().fromArray(turn), new Vector3(1, 1, 1));
}

export function createBody(clothes: Clothes = CLOTHES, parts: Parts = bodySteps(clothes).map((make) => make()), helmet: Group = createFutureHelmet(HELMET_STYLES.campus)): FigureBody {
  const cloth = createSwungCloth(manBody);
  const mesh = new SkinnedMesh(joined(parts.flat()), wornMaterial(cloth.texture));
  const bones = Object.fromEntries(BONES.map((name) => [name, Object.assign(new ThreeBone(), { name })])) as Record<Bone, ThreeBone>;
  for (const name of BONES) {
    const { parent, at: [x, y, z] } = JOINTS[name];
    const [fromX, fromY, fromZ] = parent === undefined ? [0, 0, 0] : JOINTS[parent].at;
    bones[name].position.set(x - fromX, y - fromY, z - fromZ);
    if (parent === undefined) mesh.add(bones[name]);
    else bones[parent].add(bones[name]);
  }
  bones.head.add(helmet);
  mesh.updateMatrixWorld(true);
  mesh.bind(new Skeleton(BONES.map((name) => bones[name]), BONES.map((name) => restingAt(name).invert())), new Matrix4());
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  return {
    mesh,
    bones,
    take: ({ hips, turns }, swing = []) => {
      cloth.swing(swing);
      bones.hips.position.copy(hips);
      for (const name of BONES) bones[name].quaternion.copy(turns[name]);
    },
  };
}

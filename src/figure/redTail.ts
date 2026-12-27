import { CatmullRomCurve3, Color, FrontSide, Group, MathUtils, Mesh, MeshStandardMaterial, SphereGeometry, TubeGeometry, Vector3 } from "three";
import type { BufferGeometry, Texture } from "three";
import type { Limb } from "../atmosphere/figureShade";
import type { Bird } from "./bird";
import { drawFeatherAtlas, speck } from "./featherAtlas";
import type { FeatherKind } from "./featherAtlas";
import { joined } from "./loft";
import { plumageOf } from "./quills";
import type { Quill } from "./quills";
import { patch, tinted } from "./surface";

const { lerp, smoothstep } = MathUtils;
const PLUMAGE = { back: 0x49321f, breast: 0xeee5d4, streak: 0x3d291b, head: 0x7b5232, beak: 0x2c3036, cere: 0xd9c24a, leg: 0xe0ae35, talon: 0x17171a, eye: 0xc89a3e, pupil: 0x060606 } as const;
const SHOULDER = new Vector3(0.085, 0.06, -0.13);
const ELBOW = new Vector3(0.27, 0, 0.06);
const WRIST = new Vector3(0.37, 0, -0.12);
const HAND = new Vector3(0.19, 0, 0.012);
const START = new Vector3();
const UP = new Vector3(0, 1, 0);
const SQUARE = Math.PI / 2;
export const TAIL_ROOT = new Vector3(0, 0.022, 0.33);
export const TAIL_DROPS = 0.26;
const UNDER_TAIL = 0.012;
type Girth = readonly [z: number, y: number, wide: number, high: number];
const HEAD: readonly Girth[] = [[-0.532, 0.064, 0, 0], [-0.518, 0.066, 0.036, 0.036], [-0.486, 0.072, 0.064, 0.062], [-0.44, 0.07, 0.079, 0.075], [-0.385, 0.054, 0.086, 0.086], [-0.32, 0.034, 0.096, 0.097], [-0.26, 0.022, 0.082, 0.084], [-0.225, 0.018, 0, 0]];
const BODY: readonly Girth[] = [[-0.38, 0.034, 0, 0], [-0.355, 0.032, 0.062, 0.064], [-0.31, 0.024, 0.094, 0.096], [-0.25, 0.012, 0.114, 0.112], [-0.17, 0, 0.136, 0.128], [-0.06, -0.012, 0.145, 0.132], [0.08, -0.006, 0.132, 0.114], [0.2, 0.004, 0.112, 0.086], [0.29, 0.012, 0.094, 0.05], [0.345, 0.016, 0.078, 0.022], [0.362, 0.016, 0, 0]];
const NECK = new Vector3(0, 0.028, -0.3);
const HEAD_LEVELS = 0.92;

const mix = (from: number, to: number, share: number): Color => new Color(from).lerp(new Color(to), share);
const toward = (way: number): Vector3 => new Vector3(Math.cos(way), 0, Math.sin(way));

const wingBone = (from: Vector3, to: Vector3, [thick, thin]: readonly [number, number]): BufferGeometry => {
  const way = to.clone().sub(from);
  const across = new Vector3(0, 1, 0).cross(way).normalize();
  return patch({
    rows: 24, round: 24, dye: () => new Color(PLUMAGE.back),
    at: (angle, share) => {
      const radius = lerp(thick, thin, share) * Math.sqrt(Math.max(0, 1 - Math.abs(share * 2 - 1) ** 14));
      return from.clone().addScaledVector(way, lerp(-0.05, 1.05, share)).addScaledVector(across, Math.cos(angle) * radius * 1.6).add(new Vector3(0, -Math.sin(angle) * radius * 0.55, 0));
    },
  });
};

type Span = Readonly<{ from: Vector3; to: Vector3; ways: readonly [number, number] }>;
type Row = Readonly<{ count: number; long: readonly [number, number]; wide: number; lift: number; ahead?: number; over?: FeatherKind; under?: FeatherKind; fingersFrom?: number; rows?: number }>;
const LAID_OVER = 0.0011;

const rowOn = ({ from, to, ways }: Span, { count, long, wide, lift, ahead = 0, over, under, fingersFrom = Number.POSITIVE_INFINITY, rows = 6 }: Row): readonly Quill[] => Array.from({ length: count }, (_, index) => {
  const share = (index + 0.5) / count;
  const isFinger = index >= fingersFrom;
  const variant = Math.floor(speck(index, count + long[0]) * 3);
  const along = toward(lerp(ways[0], ways[1], share));
  const worn = over === "covertPale" && speck(index, long[0] + 9) > 0.45 ? "covert" : over;
  const kinds = isFinger ? { over: "fingerOver", under: "fingerUnder" } as const : { ...(worn === undefined ? {} : { over: worn }), ...(under === undefined ? {} : { under }) };
  return { root: from.clone().lerp(to, share).addScaledVector(along, -ahead).addScaledVector(UP, lift + Math.sign(lift || 1) * index * LAID_OVER * 0.6), along, up: UP, long: lerp(long[0], long[1], share) * (0.97 + 0.06 * speck(index, 5)), wide, variant, isFinger, rows, ...kinds };
});

function coverts(span: Span, { count, chord, isHand = false }: Readonly<{ count: number; chord: number; isHand?: boolean }>): readonly Quill[] {
  const size = (share: number): readonly [number, number] => [chord * share, chord * share];
  const many = Math.round(count * 1.5);
  return [
    ...rowOn(span, { count, long: size(0.56), wide: 0.078, lift: 0.012, over: "covert" }), ...rowOn(span, { count: many, long: size(0.39), wide: 0.062, lift: 0.021, over: isHand ? "covert" : "covertPale" }),
    ...rowOn(span, { count: many, long: size(0.27), wide: 0.056, lift: 0.026, ahead: 0.012, over: "covert" }), ...rowOn(span, { count: many, long: size(0.19), wide: 0.05, lift: 0.027, ahead: 0.028, over: "lesser" }), ...rowOn(span, { count: many, long: size(0.14), wide: 0.046, lift: 0.021, ahead: 0.047, over: "lesser" }),
    ...rowOn(span, { count, long: size(0.46), wide: 0.078, lift: -0.012, under: isHand ? "comma" : "lining" }), ...rowOn(span, { count: many, long: size(0.3), wide: 0.06, lift: -0.019, under: "lining" }),
    ...rowOn(span, { count: many, long: size(0.19), wide: 0.052, lift: -0.024, ahead: 0.016, under: isHand ? "lining" : "patagium" }), ...rowOn(span, { count: many, long: size(0.14), wide: 0.046, lift: -0.02, ahead: 0.042, under: isHand ? "lining" : "patagium" }),
  ];
}

type Part = Readonly<{ bone: BufferGeometry; plumage: BufferGeometry }>;
function wingParts(): Readonly<Record<"arm" | "forearm" | "hand", Part>> {
  const arm: Span = { from: new Vector3(-0.03, 0, 0), to: ELBOW, ways: [SQUARE + 0.1, SQUARE + 0.06] };
  const forearm: Span = { from: START, to: WRIST, ways: [SQUARE + 0.06, SQUARE - 0.12] };
  const hand: Span = { from: START, to: HAND, ways: [SQUARE - 0.14, 0.1] };
  return {
    arm: { bone: wingBone(START, ELBOW, [0.05, 0.036]), plumage: plumageOf([...rowOn(arm, { count: 7, long: [0.44, 0.44], wide: 0.092, lift: 0, over: "secondaryOver", under: "secondaryUnder", rows: 12 }), ...coverts(arm, { count: 7, chord: 0.46 })]) },
    forearm: { bone: wingBone(START, WRIST, [0.036, 0.026]), plumage: plumageOf([...rowOn(forearm, { count: 12, long: [0.46, 0.5], wide: 0.082, lift: 0, over: "secondaryOver", under: "secondaryUnder", rows: 12 }), ...coverts(forearm, { count: 11, chord: 0.48 })]) },
    hand: { bone: wingBone(START, HAND, [0.026, 0.012]), plumage: plumageOf([...rowOn(hand, { count: 10, long: [0.5, 0.6], wide: 0.092, lift: 0, over: "primaryOver", under: "primaryUnder", fingersFrom: 5, rows: 14 }), ...coverts({ ...hand, ways: [SQUARE - 0.14, 0.28] }, { count: 9, chord: 0.45, isHand: true })]) },
  };
}

function girthAt(girths: readonly Girth[], share: number): Girth {
  const spot = MathUtils.clamp(share, 0, 1) * (girths.length - 1);
  const [before, after] = [girths[Math.floor(spot)], girths[Math.min(girths.length - 1, Math.floor(spot) + 1)]];
  return [0, 1, 2, 3].map((part) => lerp(before?.[part] ?? 0, after?.[part] ?? 0, spot % 1)) as unknown as Girth;
}

const smoothGirth = (girths: readonly Girth[], share: number): Girth => {
  const near = [-0.04, -0.02, 0, 0.02, 0.04].map((shift) => girthAt(girths, share + shift * Math.min(1, share * 12, (1 - share) * 12)));
  return [0, 1, 2, 3].map((part) => near.reduce((sum, one) => sum + (one[part] ?? 0), 0) / near.length) as unknown as Girth;
};
const onTrunk = (girths: readonly Girth[], { angle, share }: Readonly<{ angle: number; share: number }>): Vector3 => {
  const [z, y, wide, high] = smoothGirth(girths, share);
  return new Vector3(-Math.cos(angle) * wide, y + Math.sin(angle) * high, z);
};

const trunk = (girths: readonly Girth[], dye: (angle: number, z: number) => Color): BufferGeometry => patch({
  rows: 48, round: 36, at: (angle, share) => onTrunk(girths, { angle, share }), dye: (angle, share) => dye(angle, smoothGirth(girths, share)[0]),
});

function contourKind({ angle, z }: Readonly<{ angle: number; z: number }>, chance: number): FeatherKind {
  const [top, beside] = [Math.sin(angle), Math.abs(Math.cos(angle))];
  if (z < -0.3) return top > -0.45 ? "crown" : "throat";
  if (top > -0.05) return beside > 0.3 && beside < 0.9 && z > -0.2 && z < 0.1 && chance < 0.6 ? "mantle" : z > 0.24 ? "rump" : "back";
  const isBellyBand = z > -0.1 && z < 0.1;
  return chance < (isBellyBand ? 0.72 : 0.1) + (beside > 0.75 ? 0.35 : 0) + (z < -0.24 ? 0.35 : 0) ? "streak" : "breast";
}

type Coat = Readonly<{ lifts?: number; rows: number; around: number; long: number; wide: number; from: number; to: number }>;
const contourOn = (girths: readonly Girth[], { rows, around, long, wide, from, to, lifts = 0.1 }: Coat): readonly Quill[] => Array.from({ length: rows * around }, (_, index): Quill => {
  const [row, step] = [Math.floor(index / around), index % around];
  const [chance, stray] = [speck(row + 3, step), speck(step, row + 11) - 0.5];
  const angle = ((step + (row % 2) * 0.5 + stray * 0.3) / around) * Math.PI * 2;
  const share = lerp(from, to, (row + stray * 0.3) / (rows - 1));
  const root = onTrunk(girths, { angle, share });
  const along = onTrunk(girths, { angle, share: Math.min(1, share + 0.04) }).sub(root).normalize();
  const around_ = onTrunk(girths, { angle: angle + 0.05, share }).sub(root).normalize();
  const up = around_.clone().cross(along).normalize();
  const middle = smoothGirth(girths, share);
  const outward = root.clone().sub(new Vector3(0, middle[1], middle[0]));
  if (up.dot(outward) < 0) up.negate();
  return { root, along: along.addScaledVector(up, lifts).normalize(), up, long: long * (0.9 + 0.25 * chance), wide, curl: -0.06, variant: Math.floor(chance * 2.99), over: contourKind({ angle, z: root.z }, speck(row, step + 40)), rows: 4 };
});

export const bodyCoat = (): readonly Quill[] => contourOn(BODY, { rows: 26, around: 28, long: 0.088, wide: 0.052, from: 0.06, to: 0.87 }).filter(({ root, along, long, over }) => over === "rump" || over === "back" || root.z + along.z * long < TAIL_ROOT.z + UNDER_TAIL);

function headOfHawk(): BufferGeometry {
  const beakWay = new CatmullRomCurve3([[0.068, -0.5], [0.076, -0.545], [0.062, -0.585], [0.018, -0.604]].map(([y = 0, z = 0]) => new Vector3(0, y, z)));
  const beak = patch({
    rows: 30, round: 24, dye: (_, share) => mix(PLUMAGE.cere, PLUMAGE.beak, smoothstep(share, 0.36, 0.42)),
    at: (angle, share) => {
      const radius = 0.036 * Math.max(0, 1 - share) ** 0.58;
      const [middle, along] = [beakWay.getPoint(share), beakWay.getTangent(share)];
      return middle.addScaledVector(new Vector3(1, 0, 0), -Math.cos(angle) * radius * 0.7).addScaledVector(new Vector3(1, 0, 0).cross(along), -Math.sin(angle) * radius);
    },
  });
  const jaw = tinted(new SphereGeometry(1, 18, 12).scale(0.02, 0.011, 0.04).translate(0, 0.042, -0.523), PLUMAGE.beak);
  const gape = [-1, 1].map((side) => tinted(new SphereGeometry(1, 12, 8).scale(0.006, 0.005, 0.03).rotateY(-side * 0.35).translate(side * 0.029, 0.052, -0.515), PLUMAGE.cere));
  const eyes = [-1, 1].flatMap((side) => [
    tinted(new SphereGeometry(0.0185, 20, 14).translate(side * 0.052, 0.088, -0.488), PLUMAGE.eye), tinted(new SphereGeometry(0.0115, 16, 12).translate(side * 0.0605, 0.088, -0.4955), PLUMAGE.pupil), tinted(new SphereGeometry(0.0028, 8, 6).translate(side * 0.068, 0.094, -0.503), 0xffffff),
    tinted(new SphereGeometry(1, 18, 10).scale(0.012, 0.006, 0.034).rotateX(0.28).rotateY(-side * 0.3).translate(side * 0.049, 0.106, -0.49), PLUMAGE.head),
  ]);
  return joined([trunk(HEAD, (angle) => new Color(Math.sin(angle) > -0.5 ? PLUMAGE.head : PLUMAGE.breast)), beak, jaw, ...gape, ...eyes]).translate(-NECK.x, -NECK.y, -NECK.z);
}

function foot(): BufferGeometry {
  const curved = (places: readonly (readonly [number, number])[], way: number): CatmullRomCurve3 => new CatmullRomCurve3(places.map(([out, y]) => new Vector3(Math.sin(way) * out, y, -Math.cos(way) * out)));
  const toe = (way: number, long: number): readonly BufferGeometry[] => {
    const claw = curved([[long * 0.93, -0.182], [long * 1.15, -0.184], [long * 1.28, -0.208], [long * 1.24, -0.232]], way);
    return [
      tinted(new TubeGeometry(curved([[0, -0.168], [long * 0.5, -0.166], [long, -0.185]], way), 14, 0.0098, 10), PLUMAGE.leg),
      patch({ rows: 12, round: 10, dye: () => new Color(PLUMAGE.talon), at: (angle, share) => claw.getPoint(share).add(new Vector3(-Math.cos(angle), Math.sin(angle), 0).multiplyScalar(0.0088 * (1 - share) ** 0.7)) }),
    ];
  };
  const trousers = patch({
    rows: 40, round: 48, dye: (_, share) => mix(PLUMAGE.breast, 0xc9ab84, 0.5 * share),
    at: (angle, share) => { const radius = 0.056 * Math.sqrt(Math.max(0, 1 - share ** 3)); return new Vector3(-Math.cos(angle) * radius * 0.85, 0.02 - 0.14 * share, Math.sin(angle) * radius); },
  });
  const shank = tinted(new TubeGeometry(new CatmullRomCurve3([new Vector3(0, -0.09, 0), new Vector3(0, -0.13, 0.002), new Vector3(0, -0.17, 0)]), 8, 0.0135, 12), PLUMAGE.leg);
  return joined([trousers, shank, ...toe(-0.55, 0.068), ...toe(0, 0.08), ...toe(0.55, 0.068), ...toe(Math.PI, 0.05)].map((part) => { part.deleteAttribute("uv"); return part; }));
}

function tailQuills(): readonly Quill[] {
  const fan = (count: number, { spread, long, wide, lift, over, under }: Readonly<{ spread: number; long: number; wide: number; lift: number; over?: FeatherKind; under?: FeatherKind }>): readonly Quill[] => Array.from({ length: count }, (_, index) => {
    const share = (index / (count - 1)) * 2 - 1;
    return { root: new Vector3(-share * 0.062, lift + (1 - Math.abs(share)) * 0.009, 0), along: toward(SQUARE + share * spread), up: UP, long, wide, variant: index % 3, rows: 12, curl: 0.02, ...(over === undefined ? {} : { over }), ...(under === undefined ? {} : { under }) };
  });
  return [
    ...fan(12, { spread: 0.42, long: 0.4, wide: 0.082, lift: 0, over: "tailOver", under: "tailUnder" }),
    ...fan(11, { spread: 0.34, long: 0.15, wide: 0.052, lift: 0.01, over: "rump" }), ...fan(9, { spread: 0.3, long: 0.19, wide: 0.062, lift: -0.01, under: "breast" }),
  ];
}

function layBack(feathers: Mesh, turned: number): void {
  feathers.matrix.makeBasis(new Vector3(1, 0, 0), UP, new Vector3(-Math.sin(turned), 0, Math.cos(turned)));
  feathers.matrixWorldNeedsUpdate = true;
}

export function createRedTail(atlas: Texture = drawFeatherAtlas()): Bird {
  const plumage = new MeshStandardMaterial({ map: atlas, roughness: 0.8, side: FrontSide });
  const solid = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: FrontSide });
  const parts = wingParts();
  const wings = [1, -1].map((side) => {
    const [arm, forearm, hand] = [new Group(), new Group(), new Group()];
    const [onArm, onForearm] = [new Mesh(parts.arm.plumage, plumage), new Mesh(parts.forearm.plumage, plumage)];
    for (const feathers of [onArm, onForearm]) feathers.matrixAutoUpdate = false;
    arm.add(new Mesh(parts.arm.bone, solid), onArm, forearm);
    forearm.add(new Mesh(parts.forearm.bone, solid), onForearm, hand);
    hand.add(new Mesh(parts.hand.bone, solid), new Mesh(parts.hand.plumage, plumage));
    forearm.position.copy(ELBOW);
    hand.position.copy(WRIST);
    forearm.name = "forearm";
    const mirrored = new Group().add(arm);
    mirrored.scale.x = side;
    arm.position.copy(SHOULDER);
    return { mirrored, arm, forearm, hand, onArm, onForearm };
  });
  const tail = new Group().add(new Mesh(plumageOf(tailQuills()), plumage));
  tail.position.copy(TAIL_ROOT);
  const footShape = foot();
  const feet = [-1, 1].map((side) => {
    const one = new Group().add(new Mesh(footShape, solid));
    one.name = "foot";
    one.position.set(side * 0.05, -0.075, 0.13);
    return one;
  });
  const head = new Group().add(new Mesh(headOfHawk(), solid), new Mesh(plumageOf(contourOn(HEAD, { rows: 17, around: 26, long: 0.052, wide: 0.026, from: 0.2, to: 0.86, lifts: 0.03 })).translate(-NECK.x, -NECK.y, -NECK.z), plumage));
  head.position.copy(NECK);
  const group = new Group().add(new Mesh(trunk(BODY, (angle) => new Color(Math.sin(angle) > -0.05 ? PLUMAGE.back : PLUMAGE.breast)), solid), new Mesh(plumageOf(bodyCoat()), plumage), head, tail, ...feet, ...wings.map(({ mirrored }) => mirrored));
  group.traverse((part) => { part.receiveShadow = true; });
  const inWorld = (part: Group, x: number, z: number, y = 0): Vector3 => new Vector3(x, y, z).applyMatrix4(part.matrixWorld);

  return {
    group,
    take: ({ wings: { shoulder, elbow, wrist, sweep, tuck }, pitch, bank, hanging }) => {
      head.rotation.set(-pitch * HEAD_LEVELS, 0, -bank * 0.6);
      const [armTurn, forearmTurn] = [0.2 * sweep - 1.0 * tuck, 0.12 * sweep + 1.35 * tuck];
      for (const { arm, forearm, hand, onArm, onForearm } of wings) {
        arm.rotation.set(-0.05, armTurn, shoulder);
        forearm.rotation.set(0, forearmTurn, elbow);
        layBack(onArm, armTurn);
        layBack(onForearm, armTurn + forearmTurn);
        hand.rotation.set(0, lerp(-0.75 * sweep, -1.45, tuck), wrist);
      }
      tail.scale.x = lerp(0.8, 1.35, hanging);
      tail.rotation.x = TAIL_DROPS * hanging;
      for (const one of feet) {
        one.rotation.x = lerp(-1.5, 0.45, hanging);
        one.position.y = lerp(-0.066, -0.075, hanging);
        one.scale.setScalar(lerp(0.45, 1, hanging));
      }
    },
    limbs: () => [
      { from: inWorld(group, 0, -0.22), to: inWorld(group, 0, 0.14), radius: 0.125 }, { from: inWorld(head, 0, -0.17), to: inWorld(head, 0, 0), radius: 0.068 },
      ...[-0.05, 0.05].map((x): Limb => ({ from: inWorld(tail, x, 0.06, -0.07), to: inWorld(tail, x * 2.6, 0.34, -0.05), radius: 0.05 })),
      ...wings.flatMap(({ arm, forearm, hand }): readonly Limb[] => [
        { from: inWorld(arm, 0, 0.02), to: inWorld(arm, 0.27, 0.12), radius: 0.09 }, { from: inWorld(arm, 0, 0.22), to: inWorld(arm, 0.27, 0.3), radius: 0.1 },
        { from: inWorld(forearm, 0, 0.05), to: inWorld(forearm, 0.36, -0.06), radius: 0.08 }, { from: inWorld(forearm, 0, 0.24), to: inWorld(forearm, 0.38, 0.2), radius: 0.1 },
        { from: inWorld(hand, 0, 0.05), to: inWorld(hand, 0.62, 0.06), radius: 0.075 }, { from: inWorld(hand, 0.02, 0.15), to: inWorld(hand, 0.5, 0.26), radius: 0.075 }, { from: inWorld(hand, 0, 0.26), to: inWorld(hand, 0.3, 0.42), radius: 0.07 },
      ]),
    ],
  };
}

import { Color, Euler, Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { createBody } from "./body";
import { LEVELS } from "./head";
import type { Clothes } from "./body";
import { BONES, JOINT, SKULL, TALL } from "./skeleton";
import type { Bone } from "./skeleton";

const MEASURED_STATURE = 1.7562;
const SOLE = 0.022;
const CURLED_FINGERS_SHORTEN = 0.2;
const HANGING_AT_LEAST = 0.9;
const scaled = (meters: number): number => (meters * TALL) / MEASURED_STATURE;
const MEN = {
  acromion: scaled(1.4407), upperArm: scaled(0.335), forearm: scaled(0.268), hand: scaled(0.193), knee: scaled(0.488), trochanter: scaled(0.901), nape: scaled(1.517), breastbone: scaled(1.439),
  neckAround: scaled(0.398), chestAround: scaled(1.059), waistAround: scaled(0.941), forearmAround: scaled(0.31), calfAround: scaled(0.392), aboveKneeAround: scaled(0.4093), aboveKneeAroundAtMost: scaled(0.463), ankleAround: scaled(0.229), acrossShoulders: scaled(0.51), footLong: scaled(0.271), headWide: scaled(0.154), headLong: scaled(0.199), chinToNose: scaled(0.123),
} as const;

const PARTS = ["cap", "shades", "hair", "lips", "stripe", "shirt", "print", "shorts", "side", "rib", "sock", "shoe", "sole", "skin"] as const satisfies readonly (keyof Clothes)[];
const clothes = Object.fromEntries(PARTS.map((part, index) => [part, new Color().setHSL(index / PARTS.length, 1, 0.5).getHex()])) as Clothes;
const hues = new Map(PARTS.map((part) => [part, new Color(clothes[part]).getHSL({ h: 0, s: 0, l: 0 }).h]));
type Spot = readonly [x: number, z: number];
type Slice = Readonly<{ y: number; of: readonly (keyof Clothes)[]; isWanted?: (x: number) => boolean }>;

const ARMS_HANG = 0.14;
const body = createBody(clothes);
const { geometry } = body.mesh;
body.take({ hips: new Vector3(0, JOINT.hips, 0), turns: Object.fromEntries(BONES.map((bone) => [bone, new Quaternion().setFromEuler(new Euler(0, 0, bone === "leftArm" ? -ARMS_HANG : bone === "rightArm" ? ARMS_HANG : 0))])) as Record<Bone, Quaternion> });
body.mesh.updateMatrixWorld(true);
body.mesh.skeleton.update();
const place = geometry.getAttribute("position").clone();
for (let index = 0; index < place.count; index++) place.setXYZ(index, ...body.mesh.applyBoneTransform(index, new Vector3().fromBufferAttribute(place, index)).toArray());
const [color, faces] = [geometry.getAttribute("color"), Array.from(geometry.getIndex()?.array ?? [])];
const partOf = Array.from({ length: place.count }, (_, index) => {
  const { h } = new Color(color.getX(index), color.getY(index), color.getZ(index)).getHSL({ h: 0, s: 0, l: 0 });
  const away = (hue: number): number => Math.min(Math.abs(h - hue), 1 - Math.abs(h - hue));
  return PARTS.reduce((best, part) => (away(hues.get(part) ?? 0) < away(hues.get(best) ?? 0) ? part : best));
});

const BETWEEN_ROWS = 0.00003;

function sliceAt({ y: height, of, isWanted = () => true }: Slice): readonly Spot[] {
  const y = height + BETWEEN_ROWS;
  const spots: Spot[] = [];
  for (let face = 0; face < faces.length; face += 3) {
    const corners = [faces[face] ?? 0, faces[face + 1] ?? 0, faces[face + 2] ?? 0] as const;
    if (!corners.every((corner) => of.includes(partOf[corner] ?? "skin"))) continue;
    for (const [from, to] of [[corners[0], corners[1]], [corners[1], corners[2]], [corners[2], corners[0]]] as const) {
      const [low, high] = [place.getY(from), place.getY(to)];
      if ((low - y) * (high - y) >= 0) continue;
      const share = (y - low) / (high - low);
      const spot = [place.getX(from) + (place.getX(to) - place.getX(from)) * share, place.getZ(from) + (place.getZ(to) - place.getZ(from)) * share] as const;
      if (isWanted(spot[0])) spots.push(spot);
    }
  }
  return spots;
}

function around(slice: Slice): number {
  const spots = sliceAt(slice).toSorted(([x, z], [otherX, otherZ]) => x - otherX || z - otherZ);
  const half = (ordered: readonly Spot[]): readonly Spot[] => ordered.reduce<Spot[]>((hull, spot) => {
    const turnsIn = ([ax, az]: Spot, [bx, bz]: Spot): boolean => (bx - ax) * (spot[1] - az) - (bz - az) * (spot[0] - ax) <= 0;
    const kept = [...hull];
    for (let [before, last] = [kept.at(-2), kept.at(-1)]; before !== undefined && last !== undefined && turnsIn(before, last); [before, last] = [kept.at(-2), kept.at(-1)]) kept.pop();
    return [...kept, spot];
  }, []);
  const rim = [...half(spots).slice(0, -1), ...half(spots.toReversed()).slice(0, -1)];
  return rim.reduce((sum, [x, z], index) => sum + Math.hypot(x - (rim[(index + 1) % rim.length]?.[0] ?? x), z - (rim[(index + 1) % rim.length]?.[1] ?? z)), 0);
}

const every = Array.from({ length: place.count }, (_, index) => index);
const most = (heights: readonly number[], measure: (y: number) => number): number => Math.max(...heights.map(measure));
const steps = (from: number, to: number): readonly number[] => Array.from({ length: 13 }, (_, step) => from + ((to - from) * step) / 12);
const isRightArm = (x: number): boolean => x > 0.15;
const isRight = (x: number): boolean => x > 0;
const isTrunk = (x: number): boolean => Math.abs(x) < 0.24;
const topAt = (x: number): number => Math.max(...every.filter((index) => ["shirt", "rib"].includes(partOf[index] ?? "") && Math.abs(place.getX(index) - x) < 0.008).map((index) => place.getY(index)));
const near = (value: number, wanted: number, share: number): void => {
  expect(value).toBeGreaterThan(wanted * (1 - share));
  expect(value).toBeLessThan(wanted * (1 + share));
};

describe("the figure beside the mean of 4,082 measured men", () => {
  it("has limbs of their length", () => {
    near(JOINT.shoulder - JOINT.elbow, MEN.upperArm - 0.03, 0.04);
    near(JOINT.elbow - JOINT.wrist, MEN.forearm, 0.05);
    near(JOINT.knee - SOLE, MEN.knee, 0.03);
    near(JOINT.hips - SOLE, MEN.trochanter + 0.02, 0.02);
    const fingertip = Math.min(...every.filter((index) => partOf[index] === "skin" && place.getX(index) > 0.19).map((index) => place.getY(index)));
    expect(JOINT.wrist - fingertip).toBeGreaterThan(MEN.hand * (1 - CURLED_FINGERS_SHORTEN));
    expect(JOINT.wrist - fingertip).toBeLessThan(MEN.hand * 1.06);
  });

  it("lets its fingers hang, not fold across the palm", () => {
    const hand = every.filter((index) => partOf[index] === "skin" && place.getX(index) > 0.19 && place.getY(index) < JOINT.wrist);
    const fingertip = Math.min(...hand.map((index) => place.getY(index)));
    expect(JOINT.wrist - fingertip).toBeGreaterThan(MEN.hand * HANGING_AT_LEAST);
  });

  it("has a neck, forearms and calves of their girth", () => {
    near(Math.min(...steps(1.54, 1.575).map((y) => around({ y, of: ["skin"], isWanted: isTrunk }))), MEN.neckAround, 0.07);
    near(most(steps(1.0, 1.12), (y) => around({ y, of: ["skin"], isWanted: isRightArm })), MEN.forearmAround - 0.02, 0.07);
    near(most(steps(0.3, 0.42), (y) => around({ y, of: ["skin"], isWanted: isRight })), MEN.calfAround, 0.05);
    near(Math.min(...steps(0.11, 0.2).map((y) => around({ y, of: ["sock"], isWanted: isRight }))), MEN.ankleAround + 0.03, 0.1);
  });

  it("has legs above the knee as strong as theirs, no sticks under wide shorts", () => {
    const aboveKnee = around({ y: JOINT.knee + 0.035, of: ["skin"], isWanted: isRight });
    expect(aboveKnee).toBeGreaterThan(MEN.aboveKneeAround);
    expect(aboveKnee).toBeLessThan(MEN.aboveKneeAroundAtMost);
  });

  it("has a head of their size, not the size of a helmet", () => {
    near(Math.max(...LEVELS.map(([, , , wide]) => wide)) * 2, MEN.headWide, 0.03);
    near(Math.max(...LEVELS.map(([, , back]) => back)) - Math.min(...LEVELS.map(([, front]) => front)), MEN.headLong, 0.03);
    expect(Math.max(...LEVELS.map(([y]) => y))).toBeCloseTo(TALL + SOLE, 2);
    const bridge = 1.669 + SKULL.up;
    near(bridge - Math.min(...LEVELS.map(([y]) => y)), MEN.chinToNose, 0.05);
  });

  it("wears a shirt that is loose around the body, not a tube", () => {
    const chest = around({ y: 1.28, of: ["shirt", "print"], isWanted: isTrunk });
    expect(chest).toBeGreaterThan(MEN.chestAround * 1.08);
    expect(chest).toBeLessThan(MEN.chestAround * 1.28);
    expect(around({ y: 1.07, of: ["shirt"], isWanted: isTrunk })).toBeGreaterThan(MEN.waistAround * 1.15);
  });

  it("carries its shoulders like they do: one slope from the neck to the arm, without a dent or a puffed sleeve", () => {
    const outline = steps(0.09, 0.25).map(topAt);
    outline.slice(1).forEach((height, index) => { expect(height).toBeLessThan((outline[index] ?? 0) + 0.002); });
    near(topAt(0.2), MEN.acromion + SOLE + 0.005, 0.015);
    const widest = most(steps(1.3, 1.42), (y) => Math.max(...sliceAt({ y, of: ["shirt"] }).map(([x]) => x))) * 2;
    expect(widest).toBeGreaterThan(MEN.acrossShoulders);
    expect(widest).toBeLessThan(MEN.acrossShoulders * 1.12);
  });

  it("wears its collar high at the nape and low at the breastbone", () => {
    const collar = every.filter((index) => partOf[index] === "rib" && Math.abs(place.getX(index)) < 0.02);
    const topOf = (isWanted: (z: number) => boolean): number => Math.max(...collar.filter((index) => isWanted(place.getZ(index))).map((index) => place.getY(index)));
    near(topOf((z) => z > 0.03), MEN.nape + SOLE, 0.012);
    near(topOf((z) => z < -0.02), MEN.breastbone + SOLE + 0.01, 0.012);
  });

  it("wears shoes a little longer than their feet", () => {
    const along = every.filter((index) => partOf[index] === "sole").map((index) => place.getZ(index));
    near(Math.max(...along) - Math.min(...along), MEN.footLong + 0.025, 0.03);
  });
});

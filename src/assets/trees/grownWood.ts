import { BufferGeometry, Float32BufferAttribute, MathUtils, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { requirePresent } from "../../invariant";
import { randomBetween } from "../../random";
import type { Random } from "../../random";
import type { TreeRecipe } from "./recipes";
import { spreadAt, TRUNK_BOTTOM, TRUNK_FOOT, TYPICAL_RADIUS_TO_HEIGHT } from "./treeGeometry";

type Stem = Readonly<{ path: (along: number) => Vector3; radius: (along: number) => number; rings: number; sides: number; unevenness: number; isTrunk?: boolean }>;

const TURN = Math.PI * 2;
const { lerp } = MathUtils;
const GOLDEN_ANGLE = 2.4;
const BARK_ROUND = TURN * TRUNK_FOOT;
const BELOW = { reaches: -TRUNK_BOTTOM, widens: 1.7, until: 0.3 } as const;
const STRAIGHT_UNTIL = 0.3;
const TRUNK_RINGS = 14;
const DEEP_RING = 1 / TRUNK_RINGS;
const THINNEST = 0.12;
const TOP = { broadleaf: 0.8, conifer: 0.95 } as const;
const LIMBS = 5;
const WHORLS = 14;
const TWIGS_AT = [0.42, 0.62, 0.8] as const;

const grown = ([x, y, z]: readonly [number, number, number]): Vector3 => new Vector3(x, y / TYPICAL_RADIUS_TO_HEIGHT, z);

function bow(from: Vector3, over: Vector3, to: Vector3): (along: number) => Vector3 {
  return (along) => from.clone().multiplyScalar((1 - along) ** 2).addScaledVector(over, 2 * along * (1 - along)).addScaledVector(to, along ** 2);
}

function createStem({ path, radius, rings, sides, unevenness, isTrunk = false }: Stem, random: Random): BufferGeometry {
  const [positions, normals, uvs, stems, index]: [number[], number[], number[], number[], number[]] = [[], [], [], [], []];
  const girthShare = isTrunk ? 1 : radius(0) / TRUNK_FOOT;
  const [first, second] = [random() * TURN, random() * TURN];
  const step = 1 / rings;
  let length = 0;
  for (let ring = 0; ring <= rings; ring++) {
    const along = ring * step;
    const center = path(along);
    length += ring === 0 ? 0 : center.distanceTo(path(along - step));
    const forward = path(Math.min(1, along + 0.01)).sub(path(Math.max(0, along - 0.01))).normalize();
    const across = new Vector3(1, 0, 0.001).addScaledVector(forward, -forward.x).normalize();
    const beside = new Vector3().crossVectors(forward, across);
    for (let side = 0; side <= sides; side++) {
      const angle = ((side % sides) / sides) * TURN;
      const outward = across.clone().multiplyScalar(Math.cos(angle)).addScaledVector(beside, Math.sin(angle));
      const ridge = 1 + unevenness * (1 - 0.6 * along) * (Math.sin(angle * 3 + first) + 0.6 * Math.sin(angle * 5 + second));
      const spot = center.clone().addScaledVector(outward, radius(along) * ridge);
      positions.push(spot.x, spot.y * TYPICAL_RADIUS_TO_HEIGHT, spot.z);
      normals.push(outward.x, outward.y, outward.z);
      uvs.push(side / sides, length / BARK_ROUND);
      stems.push(girthShare, isTrunk ? 1 : 0);
      if (ring === rings || side === sides) continue;
      const corner = ring * (sides + 1) + side;
      index.push(corner, corner + 1, corner + sides + 1, corner + 1, corner + sides + 2, corner + sides + 1);
    }
  }
  return new BufferGeometry()
    .setAttribute("position", new Float32BufferAttribute(positions, 3))
    .setAttribute("normal", new Float32BufferAttribute(normals, 3))
    .setAttribute("uv", new Float32BufferAttribute(uvs, 2))
    .setAttribute("stem", new Float32BufferAttribute(stems, 2))
    .setIndex(index);
}

const tapering = (from: number, to: number) => (along: number): number => from + (to - from) * along;

function createTrunk(isConifer: boolean, random: Random): Readonly<{ wood: BufferGeometry; at: (rise: number) => Vector3 }> {
  const top = isConifer ? TOP.conifer : TOP.broadleaf;
  const [sway, turn] = [randomBetween(random, 0.015, 0.045), random() * TURN];
  const at = (rise: number): Vector3 => {
    const lean = sway * Math.sin(Math.max(0, rise - STRAIGHT_UNTIL) * 5);
    return grown([Math.cos(turn) * lean, rise, Math.sin(turn + rise * 2) * lean]);
  };
  const risesFrom = -BELOW.until;
  const riseAt = (along: number): number => (along < DEEP_RING ? lerp(-BELOW.reaches, risesFrom, along / DEEP_RING) : lerp(risesFrom, top, ((along - DEEP_RING) / (1 - DEEP_RING)) ** 1.3));
  const radius = (along: number): number => TRUNK_FOOT * trunkShareAt(riseAt(along), isConifer);
  return { wood: createStem({ path: (along) => at(riseAt(along)), radius, rings: TRUNK_RINGS, sides: 10, unevenness: 0.09, isTrunk: true }, random), at };
}

function createLimb({ profile }: TreeRecipe, { from, heading, tip }: Readonly<{ from: Vector3; heading: number; tip: number }>, random: Random): BufferGeometry[] {
  const out = spreadAt(profile, tip) * randomBetween(random, 0.6, 0.8);
  const end = grown([Math.cos(heading) * out, tip, Math.sin(heading) * out]);
  const over = from.clone().lerp(end, 0.35).add(new Vector3(0, 0.22 * (end.y - from.y), 0));
  const path = bow(from, over, end);
  const thick = randomBetween(random, 0.016, 0.025);
  const twigs = TWIGS_AT.map((along, order) => {
    const [start, side] = [path(along), heading + (order % 2 === 0 ? 1 : -1) * randomBetween(random, 0.6, 1.2)];
    const reach = randomBetween(random, 0.22, 0.4);
    const twigEnd = start.clone().add(new Vector3(Math.cos(side) * reach, reach * randomBetween(random, 0.2, 0.8), Math.sin(side) * reach));
    return createStem({ path: bow(start, start.clone().lerp(twigEnd, 0.5).add(new Vector3(0, reach * 0.12, 0)), twigEnd), radius: tapering(thick * 0.45, 0.002), rings: 3, sides: 4, unevenness: 0 }, random);
  });
  return [createStem({ path, radius: tapering(thick, 0.004), rings: 7, sides: 6, unevenness: 0.06 }, random), ...twigs];
}

function createWhorl({ profile, limbLean }: TreeRecipe, { from, heading, rise }: Readonly<{ from: Vector3; heading: number; rise: number }>, random: Random): BufferGeometry {
  const length = spreadAt(profile, rise) * 0.75;
  const lean = randomBetween(random, ...limbLean);
  const end = from.clone().add(new Vector3(Math.cos(heading) * Math.sin(lean), Math.cos(lean), Math.sin(heading) * Math.sin(lean)).multiplyScalar(length));
  return createStem({ path: bow(from, from.clone().lerp(end, 0.5).add(new Vector3(0, length * 0.08, 0)), end), radius: tapering(0.012 * (1.2 - rise), 0.002), rings: 3, sides: 4, unevenness: 0 }, random);
}

export function trunkShareAt(rise: number, isConifer: boolean): number {
  const top = isConifer ? TOP.conifer : TOP.broadleaf;
  return rise < 0 ? 1 + BELOW.widens * Math.min(BELOW.until, -rise) : Math.max(THINNEST, 1 - 0.95 * (rise / top) ** 0.85);
}

export function createGrownWood(recipe: TreeRecipe, { random, isConifer }: Readonly<{ random: Random; isConifer: boolean }>): BufferGeometry {
  const { wood, at } = createTrunk(isConifer, random);
  const base = requirePresent(recipe.profile[0], "crown base")[0];
  const branches = isConifer
    ? Array.from({ length: WHORLS }, (_, order) => {
      const rise = base + ((0.9 - base) * order) / WHORLS;
      return createWhorl(recipe, { from: at(rise), heading: order * GOLDEN_ANGLE, rise }, random);
    })
    : Array.from({ length: LIMBS }, (_, order) => {
      const from = at(base * 0.8 + order * 0.055);
      return createLimb(recipe, { from, heading: order * GOLDEN_ANGLE + randomBetween(random, -0.4, 0.4), tip: randomBetween(random, 0.55, 0.88) }, random);
    }).flat();
  return requirePresent(mergeGeometries([wood, ...branches]), "grown wood");
}

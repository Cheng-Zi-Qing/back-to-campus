import { requirePresent } from "../../invariant";
import type { PlanPoint } from "../../architecture/parts";
import { createSeededRandom } from "../../random";
import type { Building } from "../mapPackage";
import { longEdges } from "../rings";
import { alongRidge, riseOf } from "./pitchedRoof";
import { baseRecipe, sideRecipe } from "./looks";
import { recipeFor } from "./recipe";
import type { Recipe } from "./recipe";
import { planProjectingGables } from "./projectingGables";
import { coverWithRects } from "./roofRects";
import type { RoofRect } from "./roofRects";
import { planHillsideWall, withDoor } from "./wallPlan";
import type { WallRow, WallSpan } from "./wallPlan";
import { withGates } from "./gates";
import { withShopDoors } from "./shopfront";
import { withMappedDoors } from "./sideDoors";
import { isRaised, raisedFloor } from "./raised";
import { clearBehind, planEntrance } from "./entrance";
import type { Entrance } from "./entrance";
import { wallFrame } from "./meshWriter";
import { wallFoot } from "./wallFoot";
import { planPassages, withPassages } from "./passages";
import type { Hole, Passage } from "./passages";

export type Stretch = Readonly<{ left: number; right: number }>;
export type WallSide = Readonly<{ recipe: Recipe; from: PlanPoint; to: PlanPoint; rows: readonly WallRow[]; isStreet: boolean; isFront: boolean; entrance: Entrance | null; sideDoors: readonly Entrance[]; covered: readonly Stretch[]; holes?: readonly Hole[] }>;
export type Mass = Readonly<{ recipe: Recipe; building: Building; foot: number; bottom: number; top: number; sides: readonly WallSide[]; roof: readonly PlannedRoof[]; passages?: readonly Passage[] }>;
export type PlannedRoof = Readonly<{ rect: RoofRect; rise: number; isGable?: boolean }>;
export type BuildingPlan = Readonly<{ recipe: Recipe; masses: readonly Mass[] }>;
export type GroundHeight = (x: number, z: number) => number;

export const PARAPET_METERS = 0.9;
const FOUNDATION_LIFT = 0.35;
const LOWEST_WALL = { house: 2.65, church: 4.2 } as const;
const FACING_STREET = 0.7;
const SHORTEST_FRONT = 3;
const LONGEST_COUNTED = 14;
const EDGE_SEED = 7919;
const OUTSIDE_METERS = 1.6;
const NEAR_STREET = 40;
const FLUSH_METERS = 1.1;
const SAME_LEVEL = 0.05;

export const hasPitchedRoof = (building: Building): boolean => recipeFor(building).isPitched && building.tiers.length === 0 && !building.isOpenRoof;

export function planBuilding(building: Building, groundAt: GroundHeight): BuildingPlan {
  const recipe = recipeFor(building);
  const masses = withEntrances(building, recipe, groundAt);
  const gated = withGates(masses, building, (side) => outsideOf(side, groundAt)).map((mass) => withCoveredEdges(mass, masses));
  return { recipe, masses: withPassages(gated, planPassages(building, groundAt)) };
}

function withEntrances(building: Building, recipe: Recipe, groundAt: GroundHeight): readonly Mass[] {
  if (building.doors !== undefined && building.doors.length > 0) {
    const mapped = withMappedDoors(planMasses(building, { ...recipe, hasEntrance: false }, groundAt), building.doors, (side) => outsideOf(side, groundAt));
    if (mapped !== null) return mapped;
  }
  return withHillsideEntrance(planMasses(building, recipe, groundAt), recipe, groundAt);
}

function planMasses(building: Building, recipe: Recipe, groundAt: GroundHeight): readonly Mass[] {
  const roof = hasPitchedRoof(building) ? roofRectsOf(building) : [];
  const base = baseRecipe(recipe, building);
  const outline = building.look?.base && building.tiers.length > 0 ? null : building.ring;
  return massesOf(building).map((mass, index) =>
    planMass(index === 0 ? { building: mass, recipe: base, roof, groundAt, outline, lift: base.wall === "siding" ? FOUNDATION_LIFT : 0 } : { building: mass, recipe: upstairs(recipe, mass), roof: mass.isPitched ? roofRectsOf(mass) : [], groundAt, outline: building.ring, lift: 0 }));
}

const RIDGES = { eastWest: [1, 0], northSouth: [0, 1] } as const;

function roofRectsOf({ ring, roofForm, look }: Building): RoofRect[] {
  const [main, ...wings] = coverWithRects(ring);
  if (main === undefined) return [];
  const seen = look?.roofShape?.ridge;
  const ridge = seen === undefined ? roofForm?.ridge : RIDGES[seen];
  return [ridge ? alongRidge(main, ridge) : main, ...wings];
}

const upstairs = ({ lowerWall: _, ...recipe }: Recipe, { roofPitch }: Building): Recipe => ({ ...recipe, pitch: roofPitch ?? recipe.pitch, groundFloor: "same", hasDoor: false, hasEntrance: false, hasPorch: false });

export function massesOf(building: Building): Building[] {
  const towers = building.tiers.map(({ ring, base, top, slope }) => ({ ...building, ring: facingOut(ring), ground: base, eaves: top, isRoofMeasured: false, tiers: [], roofBoxes: [], ...slopedPart(slope) }));
  return [building, ...towers];
}

function slopedPart(slope: Building["tiers"][number]["slope"]): Partial<Building> {
  if (!slope) return { isPitched: false };
  const { ridge, isHipped, pitch, eaves, middle } = slope;
  return { isPitched: true, roofForm: { ridge, isHipped }, roofPitch: pitch, eaves, roof: middle };
}

export const flatPartsOf = (building: Building): Building[] => {
  if (hasPitchedRoof(building)) return [];
  const [base, ...towers] = massesOf(building);
  return [...(base === undefined ? [] : [base]), ...towers.filter(({ isPitched }) => !isPitched)];
};

type MassInput = Readonly<{ building: Building; recipe: Recipe; roof: readonly RoofRect[]; groundAt: GroundHeight; outline: Building["ring"] | null; lift: number }>;

function planMass({ building, recipe, roof, groundAt, outline, lift }: MassInput): Mass {
  const bottom = isRaised(building) ? raisedFloor(building) : building.ground + lift;
  const lowest = building.ground + (recipe.window.kind === "lancet" ? LOWEST_WALL.church : LOWEST_WALL.house);
  const highestRise = Math.max(1, 2 * (building.roof - lowest));
  const mainRise = roof[0] === undefined ? 0 : Math.min(building.look?.roofShape === undefined ? highestRise : Number.POSITIVE_INFINITY, riseOf(roof[0], recipe));
  const seen = building.look?.roofShape;
  const top = roof.length === 0 ? building.eaves : seen !== undefined ? building.ground + seen.wallMeters : Math.max(lowest, Math.min(building.roof - mainRise / 2, building.eaves, building.isRoofClear === true ? building.eaves : building.ground + recipe.tallest));
  const corners = longEdges(building.ring);
  const facings = corners.map((to, index) => facingOf(requirePresent(corners.at(index - 1), "previous corner"), to, building.street));
  const longEnough = facings.filter(({ length }) => length >= SHORTEST_FRONT);
  const front = longEnough.reduce<(typeof facings)[number] | undefined>((best, facing) => (best === undefined || facing.score > best.score ? facing : best), undefined);
  const sides = corners.map((to, index): WallSide => {
    const from = requirePresent(corners.at(index - 1), "previous corner");
    const { length, cosine } = requirePresent(facings[index], "wall facing");
    const isFront = front !== undefined && facings[index] === front;
    const isStreet = isFront || (recipe.groundFloor === "storefront" && cosine > FACING_STREET);
    const span: WallSpan = { length, bottom, top, isStreet, groundAt: (along) => groundAt(to.x + ((from.x - to.x) * along) / length, to.z + ((from.z - to.z) * along) / length) };
    const ownRecipe = outline === null ? recipe : sideRecipe(recipe, building, { from, to, outline });
    const rows = planHillsideWall(ownRecipe, span, createSeededRandom(building.id + index * EDGE_SEED));
    const needsDoor = isFront && (recipe.hasDoor || (recipe.hasEntrance && building.tiers.length === 0));
    const entrance = isFront && recipe.hasEntrance ? planEntrance({ length, top }, outsideOf({ from, to }, groundAt)) : null;
    if (entrance !== null) return { recipe: ownRecipe, from, to, isStreet, isFront, entrance, sideDoors: [], covered: [], rows: clearBehind(rows, entrance) };
    const outside = { ...span, groundAt: outsideOf({ from, to }, groundAt) };
    return { recipe: ownRecipe, from, to, isStreet, isFront, entrance, sideDoors: [], covered: [], rows: needsDoor ? withDoor(rows, { ...outside, ...(recipe.doorAt === undefined || recipe.porch === "enclosed" ? {} : { doorAt: recipe.doorAt }) }) : withShopDoors(rows, outside) };
  });
  return { recipe, building, foot: wallFoot(building, groundAt), bottom, top, sides, roof: [...roof.map((rect) => ({ rect, rise: Math.min(mainRise, riseOf(rect, recipe)) })), ...gablesOf(building, recipe, roof[0])] };
}

const gablesOf = ({ ring }: Building, { gables }: Recipe, main: RoofRect | undefined): PlannedRoof[] =>
  gables === undefined || main === undefined ? [] : planProjectingGables(ring, main, gables.facing).map((rect) => ({ rect, rise: (rect.width / 2) * gables.pitch, isGable: true }));

const outsideOf = ({ from, to }: Pick<WallSide, "from" | "to">, groundAt: GroundHeight) => (along: number): number => {
  const [x, , z] = wallFrame(from, to).at(along, 0, OUTSIDE_METERS);
  return groundAt(x, z);
};

function withHillsideEntrance(masses: readonly Mass[], recipe: Recipe, groundAt: GroundHeight): readonly Mass[] {
  const [base] = masses;
  if (base === undefined || !recipe.hasEntrance || masses.length === 1 || base.sides.some(({ entrance }) => entrance !== null)) return masses;
  const walls = masses.flatMap((mass) => mass.sides.filter((side) => mass === base || base.sides.some((outer) => overlap(outer, side) !== null)).map((side) => {
    const { length, score } = facingOf(side.from, side.to, base.building.street);
    return { side, score, entrance: length < SHORTEST_FRONT ? null : planEntrance({ length, top: mass.top }, outsideOf(side, groundAt)) };
  }));
  const chosen = walls.filter(({ entrance }) => entrance !== null).sort((a, b) => b.score - a.score)[0];
  if (chosen === undefined || chosen.entrance === null) return masses;
  const { side: door, entrance } = chosen;
  return masses.map((mass) => ({ ...mass, sides: mass.sides.map((side) => {
    if (side === door) return { ...side, isFront: true, entrance, rows: clearBehind(side.rows, entrance) };
    const shared = overlap(side, door);
    const shift = shared === null ? 0 : alongOf(side, pointOn(door, entrance.along));
    return { ...side, isFront: false, rows: shared === null ? side.rows : clearBehind(side.rows, { ...entrance, along: shift }) };
  }) }));
}

function withCoveredEdges(mass: Mass, masses: readonly Mass[]): Mass {
  const above = masses.filter((other) => other !== mass && Math.abs(other.bottom - mass.top) < SAME_LEVEL).flatMap(({ sides }) => sides);
  if (above.length === 0) return mass;
  return { ...mass, sides: mass.sides.map((side) => ({ ...side, covered: above.flatMap((other) => overlap(side, other) ?? []) })) };
}

type Edge = Pick<WallSide, "from" | "to">;

function pointOn({ from, to }: Edge, along: number): PlanPoint {
  const [x, , z] = wallFrame(from, to).at(along, 0, 0);
  return { x, z };
}

function alongOf({ from, to }: Edge, { x, z }: PlanPoint): number {
  const length = Math.hypot(from.x - to.x, from.z - to.z);
  return ((x - to.x) * (from.x - to.x) + (z - to.z) * (from.z - to.z)) / length;
}

export function overlap(wall: Edge, other: Edge): Stretch | null {
  const length = Math.hypot(wall.from.x - wall.to.x, wall.from.z - wall.to.z);
  const [start, end] = [alongOf(wall, other.to), alongOf(wall, other.from)];
  const [left, right] = [Math.max(0, start), Math.min(length, end)];
  if (right - left < FLUSH_METERS) return null;
  const gapAt = (along: number): number => {
    const share = (along - start) / (end - start);
    const foot = pointOn(wall, along);
    return Math.hypot(other.to.x + (other.from.x - other.to.x) * share - foot.x, other.to.z + (other.from.z - other.to.z) * share - foot.z);
  };
  return Math.max(gapAt(left), gapAt(right)) < FLUSH_METERS ? { left, right } : null;
}

function facingOf(from: PlanPoint, to: PlanPoint, street: Building["street"]): Readonly<{ length: number; cosine: number; score: number }> {
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  const length = Math.hypot(dx, dz);
  if (street === null) return { length, cosine: 0, score: Math.min(length, LONGEST_COUNTED) };
  const [awayX, awayZ] = [street[0] - (from.x + to.x) / 2, street[1] - (from.z + to.z) / 2];
  const cosine = (dz * awayX - dx * awayZ) / (length * Math.hypot(awayX, awayZ) || 1);
  const nearness = NEAR_STREET / (NEAR_STREET + Math.hypot(awayX, awayZ));
  return { length, cosine, score: cosine * Math.min(length, LONGEST_COUNTED) * nearness };
}

export function facingOut(ring: Building["ring"]): Building["ring"] {
  const doubledArea = ring.reduce((total, [x, z], index) => {
    const [nextX, nextZ] = requirePresent(ring[(index + 1) % ring.length], "next corner");
    return total + x * nextZ - nextX * z;
  }, 0);
  return doubledArea > 0 ? ring : [...ring].reverse();
}

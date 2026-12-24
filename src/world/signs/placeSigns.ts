import { requirePresent } from "../../invariant";
import { planBuilding } from "../buildings/massing";
import type { GroundHeight, WallSide } from "../buildings/massing";
import { wallFrame } from "../buildings/meshWriter";
import type { Building, MapSummary } from "../mapPackage";
import { isInsideRing, reachOf, touches } from "../rings";
import type { Reach } from "../rings";

export type Sign = Readonly<{ building: number; x: number; z: number; facing: readonly [number, number]; title: string; address: string | null; scale: number }>;
type SignMap = Pick<MapSummary, "buildings" | "lines" | "lots" | "signs">;

const BESIDE = [3.6, -3.6, 5, -5, 6.5, -6.5, 8.5, -8.5, 11, -11, 14, -14] as const;
const OUTWARD = [4.2, 5.5, 3, 7, 9, 2.2, 1.3] as const;
const FAR_OUTWARD = [7, 8.5, 5.5, 10, 4.2, 3, 2.2] as const;
const SMALL_BUILDING = { front: 30, high: 9.5, scale: 0.52 } as const;
const PLACING_RULES = [{ margin: 0.9, avoidsLots: true }, { margin: 0.2, avoidsLots: true }, { margin: 0.9, avoidsLots: false }, { margin: 0.2, avoidsLots: false }] as const;
const WALL_MARGIN = 0.8;
const SHORTEST_SIDE = 8;
const NEARBY = 60;

export function placeSigns(map: SignMap, groundAt: GroundHeight): Sign[] {
  const site = siteOf(map);
  const byHand = new Set(map.signs.map(({ building }) => building));
  const crafted = map.signs.map(({ building, x, z, facing, title, address: ownAddress, scale = 1 }): Sign => {
    const { name, address } = requirePresent(map.buildings.find(({ id }) => id === building), `building ${building} of a sign`);
    return { building, x, z, facing, title: title ?? titleOf(requirePresent(name, `name of building ${building}`)), address: ownAddress ?? address, scale };
  });
  const automatic = map.buildings
    .filter(({ id, isUniversity, name }) => isUniversity && name !== null && !byHand.has(id))
    .flatMap((building) => signBeside(building, site, groundAt) ?? []);
  return [...crafted, ...automatic];
}

const siteOf = (map: SignMap): SignSite => ({
  ...map,
  paths: pathsOf(map.lines),
  outlines: map.buildings.map(({ ring }) => ({ ring, reach: reachOf(ring) })),
  parking: map.lots.map((ring) => ({ ring, reach: reachOf(ring) })),
});

export const titleOf = (name: string): string => name.replace(/\s*\(.*?\)\s*/g, " ").trim();

function signBeside(building: Building, map: SignSite, groundAt: GroundHeight): Sign | null {
  const name = building.name;
  if (name === null) return null;
  const sides = planBuilding(building, groundAt).masses.flatMap((mass) => mass.sides).sort((a, b) => Number(b.entrance !== null) - Number(a.entrance !== null));
  const front = sides.find(({ isFront }) => isFront);
  if (front === undefined) return null;
  const fronts = [front, ...sides.filter((side) => side !== front && wallFrame(side.from, side.to).length >= SHORTEST_SIDE)];
  return firstOf(PLACING_RULES, (rule) => firstOf(fronts, (side) => signAlong(side, { building, name, map, rule })));
}

function firstOf<Item, Found>(items: readonly Item[], find: (item: Item) => Found | null): Found | null {
  for (const item of items) {
    const found = find(item);
    if (found !== null) return found;
  }
  return null;
}

type SignWish = Readonly<{ building: Building; name: string; map: SignSite; rule: (typeof PLACING_RULES)[number] }>;

function signAlong(side: WallSide, { building, name, map, rule: { margin, avoidsLots } }: SignWish): Sign | null {
  const { at, length } = wallFrame(side.from, side.to);
  const door = side.entrance?.along ?? length / 2;
  const [originX, , originZ] = at(door, 0, 0);
  const [outX, , outZ] = at(door, 0, 1);
  const isSmall = length < SMALL_BUILDING.front && building.roof - building.ground < SMALL_BUILDING.high;
  const spots = (isSmall ? FAR_OUTWARD : OUTWARD).flatMap((out) => BESIDE.map((beside) => at(door + beside, 0, out)));
  const allowed = avoidsLots ? outsideLots(spots, map) : spots;
  if (allowed.length === 0) return null;
  const isFree = freeSpotTest(map, { x: originX, z: originZ, margin });
  const free = allowed.find(([x, , z]) => isFree(x, z));
  if (free === undefined) return null;
  return { building: building.id, x: free[0], z: free[2], facing: [outX - originX, outZ - originZ], title: titleOf(name), address: building.address, scale: isSmall ? SMALL_BUILDING.scale : 1 };
}

function outsideLots<Spot extends readonly [number, number, number]>(spots: readonly Spot[], { parking }: SignSite): readonly Spot[] {
  const around = reachOf(spots.map(([x, , z]) => [x, z] as const));
  const near = parking.filter(({ reach }) => touches(reach, around));
  return spots.filter(([x, , z]) => !near.some(({ ring }) => isInsideRing(ring, x, z)));
}

type Path = Readonly<{ from: Plan; to: Plan; halfWidth: number; reach: Reach }>;
type Outline = Readonly<{ ring: Building["ring"]; reach: Reach }>;
type SignSite = SignMap & Readonly<{ paths: readonly Path[]; outlines: readonly Outline[]; parking: readonly Outline[] }>;

const pathsOf = (lines: SignMap["lines"]): Path[] =>
  lines.filter(({ bridge, tunnel }) => !bridge && !tunnel).flatMap(({ points, width }) => points.slice(1).map((to, index) => {
    const from = points[index] ?? to;
    return { from, to, halfWidth: width / 2, reach: reachOf([from, to]) };
  }));

function freeSpotTest({ outlines, paths }: SignSite, { x: originX, z: originZ, margin }: Readonly<{ x: number; z: number; margin: number }>): (x: number, z: number) => boolean {
  const isNear = ([x, z]: readonly [number, number]): boolean => Math.hypot(x - originX, z - originZ) < NEARBY;
  const around = reachOf([[originX, originZ]], NEARBY);
  const walls = outlines.filter(({ reach }) => touches(reach, around)).filter(({ ring }) => ring.some(isNear) || isInsideRing(ring, originX, originZ));
  const close = paths.filter(({ reach }) => touches(reach, around)).filter(({ from, to }) => distanceTo(from, to, [originX, originZ]) < NEARBY);
  return (x, z) =>
    close.every(({ from, to, halfWidth }) => distanceTo(from, to, [x, z]) > halfWidth + margin) &&
    !walls.some(({ ring }) => [[0, 0], [WALL_MARGIN, 0], [-WALL_MARGIN, 0], [0, WALL_MARGIN], [0, -WALL_MARGIN]].some(([dx = 0, dz = 0]) => isInsideRing(ring, x + dx, z + dz)));
}

type Plan = readonly [number, number];

export function distanceTo([x0, z0]: Plan, [x1, z1]: Plan, [x, z]: Plan): number {
  const [alongX, alongZ] = [x1 - x0, z1 - z0];
  const share = Math.min(1, Math.max(0, ((x - x0) * alongX + (z - z0) * alongZ) / (alongX ** 2 + alongZ ** 2 || 1)));
  return Math.hypot(x - x0 - alongX * share, z - z0 - alongZ * share);
}

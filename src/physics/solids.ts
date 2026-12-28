import type { LandmarkPlant, SchoolLandmarks } from "../app/schoolLandmarks";
import { TRUNK_FOOT } from "../assets/trees/treeGeometry";
import type { Deck, DeckEdge, DeckPoint } from "../world/bridges";
import { decksUnderfoot, wallsAround } from "../world/campusGround";
import type { CampusGround } from "../world/campusGround";
import type { HeightGrid } from "../world/heightGrid";
import { lampFooting } from "../world/lampFooting";
import type { MapSummary } from "../world/mapPackage";
import { retainingWallRings } from "../world/retainingWalls";
import type { Ring } from "../world/rings";
import { distanceToPath, nearestOnSegment } from "../world/segments";
import { planStairs } from "../world/stairs";
import { createWalkWorld } from "../world/surface";
import type { Crown } from "../world/crowns";
import { clearOfBridges } from "../world/treesBesideBridges";
import { indexRamps, kerbSections, planKerb } from "../world/streets/kerbs";
import type { KerbSection } from "../world/streets/kerbs";
import { easedSlopes } from "./easedSlopes";
import { gridOfSegments, meet } from "./segmentGrid";
import type { Segment, SegmentGrid } from "./segmentGrid";

type Bounds = Readonly<{ west: number; east: number; north: number; south: number }>;
export type Post = Readonly<{ kind: "post"; what: "tree" | "lamp"; x: number; z: number; radius: number; foot: number; top: number }>;
export type Wall = Readonly<{ kind: "wall"; ring: Ring; open?: readonly Ring[]; foot: number; top: number }>;
export type Slab = Readonly<{ kind: "slab"; from: DeckPoint; to: DeckPoint; width: number }>;
export type Fence = Readonly<{ kind: "fence"; from: DeckPoint; to: DeckPoint }>;
export type Kerb = Readonly<{ kind: "kerb"; sections: readonly KerbSection[] }>;
export type Shape = Readonly<{ kind: "shape"; corners: Float32Array }>;
export type Solid = Post | Wall | Slab | Fence | Kerb | Crown | Shape;
export type SolidSources = CampusGround & Readonly<{ plants: readonly LandmarkPlant[]; lamps: NonNullable<SchoolLandmarks["lamps"]>; crowns?: readonly Crown[] }>;

export const FENCE_HEIGHT = 1.1;
const POST_HEIGHT = 3;
const BURIED = 1;
const LAMP_RADIUS = 0.15;
const THINNEST_TRUNK = 0.1;
const OVERHEAD = 4;
const RETAINED_LIP = 0.08;
const KERB_LIP = 0.15;
const THIN_WALL = 0.7;
const LONGEST_MITER = 1.5;
const FENCED_FROM = 0.5;
const RAIL_FOOT = 0.1;
const STAIR_LIFT = 0.1;
const FENCE_INSET = 0.08;
const FENCE_PIECE = 1.5;
const OPENING = 1.5;
const KEPT_OPEN = 0.9;
const BESIDE_DECK = 0.3;
const DECK_CELL = 16;
const HEADROOM = { under: 0.5, over: 2.2 } as const;
const KERB_PIECE = 10;
const LEAST_GAP = 0.3;
const MOST_GAP = 2.5;
const APPROACH_SLOPE = 0.5;
const WALKED: ReadonlySet<string> = new Set(["footway", "path", "steps", "pedestrian", "cycleway"]);

const walksOf = ({ lines }: MapSummary): MapSummary["lines"] => lines.filter(({ kind, tunnel, bridge }) => WALKED.has(kind) && !tunnel && !bridge);

export function campusSolids(summary: MapSummary, sources: SolidSources): Solid[] {
  const { terrain, plants, lamps, decks, crafted, crowns = [] } = sources;
  const post = (what: Post["what"], { x, z }: Readonly<{ x: number; z: number }>, { radius, footing = terrain }: Readonly<{ radius: number; footing?: Pick<HeightGrid, "heightAt"> }>): Post => {
    const ground = footing.heightAt(x, z);
    return { kind: "post", what, x, z, radius, foot: ground - BURIED, top: ground + POST_HEIGHT };
  };
  const { heightAt } = terrain;
  const lampGround = lampFooting(terrain, createWalkWorld(terrain, [], decksUnderfoot(summary, sources)).surfaceAt);
  const stairs = planStairs(summary, heightAt).map(({ spine, width }): Deck => ({ kind: "path", width, points: spine.map(({ x, y, z }) => ({ x, y: y + STAIR_LIFT, z })) }));
  const walks = walksOf(summary);
  const openings = gridOfSegments(summary.lines.filter(({ tunnel }) => !tunnel).map(({ points }) => points));
  const walkGrid = gridOfSegments(walks.map(({ points }) => points));
  const ramps = indexRamps(summary.ramps);
  return [
    ...crowns,
    ...summary.kerbs.flatMap((kerb) => kerbsOf(kerbSections(planKerb(kerb, ramps), heightAt))),
    ...clearOfBridges([...summary.trees, ...plants], [...decks, ...crafted.decks], heightAt).map((tree) => post("tree", tree, { radius: Math.max(THINNEST_TRUNK, tree.crownRadius * TRUNK_FOOT) })),
    ...lamps.map((lamp) => post("lamp", lamp, { radius: LAMP_RADIUS, footing: lampGround })),
    ...wallsAround(summary, sources).map(({ ring, open }): Wall => ({ ...wallOn(ring, heightAt, isKerbAcross(ring, walkGrid) ? KERB_LIP : OVERHEAD), ...(open === undefined ? {} : { open }) })),
    ...(crafted.rails ?? []).map(({ ring, level }): Wall => ({ kind: "wall", ring, foot: level - RAIL_FOOT, top: level + FENCE_HEIGHT })),
    ...retainingWallRings(summary.retainingWalls).map((ring) => wallOn(ring, heightAt, RETAINED_LIP)),
    ...[...decksUnderfoot(summary, sources), ...stairs].flatMap(slabsOf),
    ...decks.flatMap((deck) => fencesOf(deck, heightAt)).filter((fence) => !isOpening(fence, openings)),
    ...decks.flatMap((deck) => approachesOf(deck, heightAt)),
    ...walks.flatMap(({ points, width }) => easedSlopes(points, heightAt).flatMap((points) => slabsOf({ kind: "path", points, width }))),
  ];
}

export function onMappedWalk(summary: MapSummary): (x: number, z: number) => boolean {
  const walks = gridOfSegments(walksOf(summary).map(({ points }) => points));
  return (x, z) => walks.near([[x, z], [x, z]], KEPT_OPEN).some((walk) => distanceToPath(walk, [x, z]) < KEPT_OPEN);
}

type Place = Readonly<{ x: number; y: number; z: number }>;
export function onListedDeck(decks: readonly Deck[]): (place: Place) => boolean {
  const spans = decks.flatMap(({ points, width }) => points.slice(1).map((to, index) => ({ from: points[index] ?? to, to, reach: width / 2 + BESIDE_DECK })));
  const cells = new Map<string, typeof spans>();
  const cellOf = (at: number): number => Math.floor(at / DECK_CELL);
  for (const span of spans) {
    const { from, to, reach } = span;
    for (let column = cellOf(Math.min(from.x, to.x) - reach); column <= cellOf(Math.max(from.x, to.x) + reach); column++) {
      for (let row = cellOf(Math.min(from.z, to.z) - reach); row <= cellOf(Math.max(from.z, to.z) + reach); row++) cells.set(`${column},${row}`, [...(cells.get(`${column},${row}`) ?? []), span]);
    }
  }
  return ({ x, y, z }) => (cells.get(`${cellOf(x)},${cellOf(z)}`) ?? []).some(({ from, to, reach }) => {
    const { distance, share } = nearestOnSegment([from.x, from.z], [to.x, to.z], [x, z]);
    const above = y - (from.y + (to.y - from.y) * share);
    return distance < reach && above > -HEADROOM.under && above < HEADROOM.over;
  });
}

type HeightAt = (x: number, z: number) => number;

function wallOn(ring: Ring, heightAt: HeightAt, above: number): Wall {
  const heights = ring.map(([x, z]) => heightAt(x, z));
  return { kind: "wall", ring, foot: Math.min(...heights) - BURIED, top: Math.max(...heights) + above };
}

function isKerbAcross(ring: Ring, walks: SegmentGrid): boolean {
  const sides = ring.map((corner, index): Segment => [corner, ring[(index + 1) % ring.length] ?? corner]);
  if (sides.length !== 4 || Math.min(...sides.map(([from, to]) => Math.hypot(to[0] - from[0], to[1] - from[1]))) > THIN_WALL) return false;
  return sides.some((side) => walks.near(side, 0).some((walk) => meet(walk, side)));
}

const kerbsOf = (sections: readonly KerbSection[]): Kerb[] => Array.from({ length: Math.ceil((sections.length - 1) / KERB_PIECE) }, (_, piece) => ({ kind: "kerb", sections: sections.slice(piece * KERB_PIECE, (piece + 1) * KERB_PIECE + 1) }));

type Side = Readonly<{ x: number; z: number }>;
const directionOf = (from: DeckPoint, to: DeckPoint): Side => {
  const long = Math.hypot(to.x - from.x, to.z - from.z) || 1;
  return { x: (to.x - from.x) / long, z: (to.z - from.z) / long };
};
const lengthOf = (from: DeckPoint, to: DeckPoint): number => Math.hypot(to.x - from.x, to.z - from.z);

function miter(before: Side, after: Side, width: number): number {
  const half = Math.acos(Math.min(1, Math.max(-1, before.x * after.x + before.z * after.z))) / 2;
  return Math.min(LONGEST_MITER, Math.tan(half) * (width / 2));
}

function slabsOf({ points, width }: Deck): Slab[] {
  const spans = points.slice(1).map((to, index) => ({ from: points[index] ?? to, to })).filter(({ from, to }) => lengthOf(from, to) > 0);
  const directions = spans.map(({ from, to }) => directionOf(from, to));
  return spans.map(({ from, to }, index) => {
    const here = directions[index] ?? { x: 1, z: 0 };
    const [before, after] = [directions[index - 1], directions[index + 1]];
    const [back, on] = [before === undefined ? 0 : miter(before, here, width), after === undefined ? 0 : miter(here, after, width)];
    const rise = (to.y - from.y) / lengthOf(from, to);
    const moved = ({ x, y, z }: DeckPoint, along: number): DeckPoint => ({ x: x + here.x * along, y: y + rise * along, z: z + here.z * along });
    return { kind: "slab", from: moved(from, -back), to: moved(to, on), width };
  });
}

function fencesOf({ points, width, kind, look, edges = { left: "railing", right: "railing" } }: Deck, heightAt: HeightAt): Fence[] {
  if (kind === "rail") return [];
  const isDrawn = (edge: DeckEdge): boolean => edge === "railing" || (edge === "barrier" && look?.hasBarrier === true && kind === "road");
  return points.slice(1).flatMap((to, index) => {
    const from = points[index] ?? to;
    const along = directionOf(from, to);
    return ([["left", -1], ["right", 1]] as const).filter(([side]) => isDrawn(edges[side])).flatMap(([, facing]) => {
      const reach = facing * (width / 2 - FENCE_INSET);
      const beside = ({ x, y, z }: DeckPoint): DeckPoint => ({ x: x - along.z * reach, y, z: z + along.x * reach });
      const [start, end] = [beside(from), beside(to)];
      const isHigh = [start, end].every(({ x, y, z }) => y - heightAt(x, z) > FENCED_FROM);
      return isHigh ? inPieces(start, end).map((piece) => ({ kind: "fence" as const, ...piece })) : [];
    });
  });
}

const between = (from: DeckPoint, to: DeckPoint, share: number): DeckPoint => ({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, z: from.z + (to.z - from.z) * share });

function inPieces(from: DeckPoint, to: DeckPoint): Readonly<{ from: DeckPoint; to: DeckPoint }>[] {
  const count = Math.max(1, Math.round(lengthOf(from, to) / FENCE_PIECE));
  return Array.from({ length: count }, (_, piece) => ({ from: between(from, to, piece / count), to: between(from, to, (piece + 1) / count) }));
}

function isOpening({ from, to }: Fence, ways: SegmentGrid): boolean {
  const along = directionOf(from, to);
  const widened: Segment = [[from.x - along.x * OPENING, from.z - along.z * OPENING], [to.x + along.x * OPENING, to.z + along.z * OPENING]];
  return ways.near(widened, 0).some((way) => meet(way, widened));
}

function approachesOf({ points, width }: Deck, heightAt: HeightAt): Slab[] {
  const ends = [[points[0], points[1]], [points.at(-1), points.at(-2)]] as const;
  return ends.flatMap(([end, inner]) => {
    if (end === undefined || inner === undefined) return [];
    const out = directionOf(inner, end);
    const gap = end.y - heightAt(end.x + out.x, end.z + out.z);
    if (gap < LEAST_GAP || gap > MOST_GAP) return [];
    const long = (gap + LEAST_GAP) / APPROACH_SLOPE;
    return [{ kind: "slab" as const, width, from: end, to: { x: end.x + out.x * long, y: end.y - gap - LEAST_GAP, z: end.z + out.z * long } }];
  });
}

export function boundsOf(solid: Solid): Bounds {
  if (solid.kind === "post") return { west: solid.x - solid.radius, east: solid.x + solid.radius, north: solid.z - solid.radius, south: solid.z + solid.radius };
  if (solid.kind === "shape") return boundsOfShape(solid);
  if (solid.kind === "kerb") return boundsOfSpots(solid.sections.flatMap(({ foot, end }) => [foot, end]));
  if (solid.kind === "crown") return { west: solid.x - solid.radius, east: solid.x + solid.radius, north: solid.z - solid.radius, south: solid.z + solid.radius };
  const [plan, reach] = solid.kind === "wall" ? [solid.ring, 0] : [[[solid.from.x, solid.from.z], [solid.to.x, solid.to.z]] as const, solid.kind === "slab" ? solid.width / 2 : 0];
  const [across, along] = [plan.map(([x]) => x), plan.map(([, z]) => z)];
  return { west: Math.min(...across) - reach, east: Math.max(...across) + reach, north: Math.min(...along) - reach, south: Math.max(...along) + reach };
}

function boundsOfShape({ corners }: Shape): Bounds {
  const bounds = { west: Number.POSITIVE_INFINITY, east: Number.NEGATIVE_INFINITY, north: Number.POSITIVE_INFINITY, south: Number.NEGATIVE_INFINITY };
  for (let at = 0; at < corners.length; at += 3) {
    const [x, z] = [corners[at] ?? 0, corners[at + 2] ?? 0];
    [bounds.west, bounds.east, bounds.north, bounds.south] = [Math.min(bounds.west, x), Math.max(bounds.east, x), Math.min(bounds.north, z), Math.max(bounds.south, z)];
  }
  return bounds;
}

function boundsOfSpots(spots: readonly KerbSection["foot"][]): Bounds {
  const [across, along] = [spots.map(([x]) => x), spots.map(([, , z]) => z)];
  return { west: Math.min(...across), east: Math.max(...across), north: Math.min(...along), south: Math.max(...along) };
}

import { isSoilOver } from "./plantFooting";
import type { Deck, DeckPoint } from "./bridges";
import { createCellIndex } from "./cellIndex";
import { nearestOnSegment } from "./segments";

type Tree = Readonly<{ x: number; z: number; height: number; crownRadius: number; crownBase?: number | undefined }>;
type GroundHeight = (x: number, z: number) => number;

const HEADROOM = 2.6;
const CLEARANCE = 0.3;
const SMALLEST_CROWN = 0.9;

export const leavesOverBridges = <Kind extends Tree>(trees: readonly Kind[], decks: readonly Deck[], groundAt: GroundHeight): readonly Kind[] =>
  treesBeside(trees, decks, groundAt).filter(({ tree, room }) => room < tree.crownRadius).map(({ tree }) => tree);

export const clearOfBridges = <Kind extends Tree>(trees: readonly Kind[], decks: readonly Deck[], groundAt: GroundHeight): readonly Kind[] =>
  treesBeside(trees, decks, groundAt).flatMap(({ tree, room }) => {
    if (room >= tree.crownRadius) return [tree];
    return room < SMALLEST_CROWN ? [] : [{ ...tree, crownRadius: room }];
  });

type Span = Readonly<{ from: DeckPoint; to: DeckPoint; half: number; isFloor: boolean; west: number; east: number; north: number; south: number }>;

function treesBeside<Kind extends Tree>(trees: readonly Kind[], decks: readonly Deck[], groundAt: GroundHeight): readonly Readonly<{ tree: Kind; room: number }>[] {
  const spans = decks.flatMap(({ points, width, isFloor = false }) => points.slice(1).map((to, index) => ({ ...spanBetween(points[index] ?? to, to, width / 2), isFloor })));
  const widest = trees.reduce((most, { crownRadius }) => Math.max(most, crownRadius), 0);
  const spansNear = createCellIndex(spans, ({ west, east, north, south }) => ({ west: west - widest, east: east + widest, north: north - widest, south: south + widest }));
  return trees.map((tree) => ({ tree, room: roomBeside(tree, spansNear(tree.x, tree.z), groundAt) }));
}

function spanBetween(from: DeckPoint, to: DeckPoint, half: number): Omit<Span, "isFloor"> {
  const reach = half + CLEARANCE;
  return { from, to, half, west: Math.min(from.x, to.x) - reach, east: Math.max(from.x, to.x) + reach, north: Math.min(from.z, to.z) - reach, south: Math.max(from.z, to.z) + reach };
}

function roomBeside({ x, z, height, crownBase = 0, crownRadius }: Tree, spans: readonly Span[], groundAt: GroundHeight): number {
  const near = spans.filter(({ west, east, north, south }) => x > west - crownRadius && x < east + crownRadius && z > north - crownRadius && z < south + crownRadius);
  if (near.length === 0) return crownRadius;
  const ground = groundAt(x, z);
  const rooms = near.flatMap(({ from, to, half, isFloor }) => {
    const { share, distance } = nearestOnSegment([from.x, from.z], [to.x, to.z], [x, z]);
    const beside = isFloor ? besideFloor({ from, to, half }, { x, z }) : distance - half;
    const floor = from.y + (to.y - from.y) * share;
    if (isFloor && isSoilOver(ground, floor)) return [];
    const isAtHeads = ground + height > floor && ground + crownBase < floor + HEADROOM;
    return isAtHeads ? [Math.max(0, beside - CLEARANCE)] : [];
  });
  return Math.min(crownRadius, ...rooms);
}

function besideFloor({ from, to, half }: Pick<Span, "from" | "to" | "half">, { x, z }: Readonly<{ x: number; z: number }>): number {
  const [east, south] = [to.x - from.x, to.z - from.z];
  const long = Math.hypot(east, south);
  if (long === 0) return Math.hypot(x - from.x, z - from.z) - half;
  const along = ((x - from.x) * east + (z - from.z) * south) / long;
  const aside = Math.abs((x - from.x) * south - (z - from.z) * east) / long;
  return Math.hypot(Math.max(-along, along - long, 0), Math.max(aside - half, 0));
}

import type { Deck } from "./bridges";
import { nearestOnSegment } from "./segments";

type Tree = Readonly<{ x: number; z: number; height: number; crownRadius: number; crownBase?: number | undefined }>;
type GroundHeight = (x: number, z: number) => number;

const HEADROOM = 2.6;
const CLEARANCE = 0.3;
const SMALLEST_CROWN = 0.9;

export const leavesOverBridges = <Kind extends Tree>(trees: readonly Kind[], decks: readonly Deck[], groundAt: GroundHeight): readonly Kind[] =>
  trees.filter((tree) => roomBeside(tree, decks, groundAt) < tree.crownRadius);

export const clearOfBridges = <Kind extends Tree>(trees: readonly Kind[], decks: readonly Deck[], groundAt: GroundHeight): readonly Kind[] =>
  trees.flatMap((tree) => {
    const room = roomBeside(tree, decks, groundAt);
    if (room >= tree.crownRadius) return [tree];
    return room < SMALLEST_CROWN ? [] : [{ ...tree, crownRadius: room }];
  });

function roomBeside({ x, z, height, crownBase = 0, crownRadius }: Tree, decks: readonly Deck[], groundAt: GroundHeight): number {
  const ground = groundAt(x, z);
  const rooms = decks.flatMap(({ points, width }) => points.slice(1).flatMap((to, index) => {
    const from = points[index] ?? to;
    const { share, distance } = nearestOnSegment([from.x, from.z], [to.x, to.z], [x, z]);
    const floor = from.y + (to.y - from.y) * share;
    const isAtHeads = ground + height > floor && ground + crownBase < floor + HEADROOM;
    return isAtHeads ? [Math.max(0, distance - width / 2 - CLEARANCE)] : [];
  }));
  return Math.min(crownRadius, ...rooms);
}

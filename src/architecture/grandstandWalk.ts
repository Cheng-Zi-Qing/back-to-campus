import { railBlocks } from "../world/railBlocks";
import type { RailBlock, RailPath } from "../world/railBlocks";
import type { Deck, DeckPoint } from "../world/bridges";
import { requirePresent } from "../invariant";
import { openingOnRows, rakeHeight } from "./grandstand";
import type { SeatingBlock, StandOpening } from "./grandstand";

export type StandWalk = Readonly<{ decks: readonly Deck[]; rails: readonly RailBlock[] }>;
type Aisle = Readonly<{ along: number; depth: readonly [number, number] }>;

const AISLE = 1.3;
const SIDE = AISLE / 2;
const ROW_ACROSS = 1.2;
const OPENING_WALL = 0.13;
const STEPS_RUN = 1.7;
const RISE_RUN = 0.9;
const LEVEL_ENOUGH = 0.35;

function standSpots(block: SeatingBlock) {
  const { front, back, profile } = block;
  const [start, end, behind] = [front[0], front[1], back[0]];
  const [long, deep] = [Math.hypot(end.x - start.x, end.z - start.z), Math.hypot(behind.x - start.x, behind.z - start.z)];
  const at = (along: number, depth: number, y = rakeHeight(profile, depth)): DeckPoint => {
    const [near, far] = [front, back].map(([from, to]) => ({ x: from.x + (to.x - from.x) * along, z: from.z + (to.z - from.z) * along }));
    const [low, high] = [requirePresent(near, "front of the stand"), requirePresent(far, "back of the stand")];
    return { x: low.x + (high.x - low.x) * depth, y, z: low.z + (high.z - low.z) * depth };
  };
  const line = (along: number, [from, to]: readonly [number, number]): readonly DeckPoint[] =>
    [from, ...profile.map(({ share }) => share).filter((share) => share > from && share < to), to].map((depth) => at(along, depth));
  return { long, deep, at, line };
}

const floorOn = (points: readonly DeckPoint[], width: number): Deck => ({ kind: "path", isFloor: true, width, points, edges: { left: "none", right: "none" } });
const railOf = (points: readonly DeckPoint[]): RailPath => points.map(({ x, y, z }) => [x, y, z] as const);

export function aisleWalk(block: SeatingBlock, { along, depth }: Aisle): StandWalk {
  const { long, line } = standSpots(block);
  return { decks: [floorOn(line(along, depth), AISLE)], rails: railBlocks([-1, 1].map((side) => railOf(line(along + (side * SIDE) / long, depth)))) };
}

export function openingWalk(block: SeatingBlock, { opening, aboveBy }: Readonly<{ opening: StandOpening; aboveBy: number }>): StandWalk {
  const { long, deep, at, line } = standSpots(block);
  const { along, wide, depth: [near, far], floor } = openingOnRows(block, opening);
  const toward = Math.sign(aboveBy);
  const above = along + aboveBy / long;
  const [across, middle] = [near - ROW_ACROSS / deep, near - ROW_ACROSS / 2 / deep];
  const wall = (wide / 2 - OPENING_WALL) / long;
  const side = SIDE / long;
  const outer = above + toward * side;
  const mouthOf = (spot: number, mouth: Readonly<{ near: number; far: number; floor: number }>): readonly Deck[] => {
    const level = rakeHeight(block.profile, mouth.near);
    const foot = mouth.near + STEPS_RUN / deep;
    if (level - mouth.floor < LEVEL_ENOUGH) return [floorOn([at(spot, mouth.far, mouth.floor), at(spot, mouth.near, mouth.floor)], wide)];
    return [floorOn([at(spot, mouth.far, mouth.floor), at(spot, foot, mouth.floor), at(spot, mouth.near, level)], wide)];
  };
  const decks = [
    ...mouthOf(along, { near, far, floor }),
    floorOn([...line(along, [0, Math.max(0, across - RISE_RUN / deep)]), at(along, across, rakeHeight(block.profile, middle)), at(along, middle), at(along, near)], AISLE),
    floorOn([at(along - toward * side, middle), at(outer, middle)], ROW_ACROSS),
    floorOn(line(above, [across, 1]), AISLE),
  ];
  const rails: readonly RailPath[] = [
    ...[-1, 1].map((end) => [at(along + end * wall, near, floor), at(along + end * wall, far, floor)]),
    line(along - toward * side, [0, near]),
    line(along + toward * side, [0, across]),
    [at(along - toward * side, near), at(along - toward * wall, near)],
    [at(along + toward * side, across), at(outer, across)],
    line(outer, [across, 1]),
    line(above - toward * side, [far, 1]),
    [at(above - toward * side, 1), at(outer, 1)],
  ].map(railOf);
  return { decks, rails: railBlocks(rails) };
}

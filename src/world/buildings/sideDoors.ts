import type { PlanPoint } from "../../architecture/parts";
import type { Building } from "../mapPackage";
import { clearBehind, planEntrance } from "./entrance";
import type { Entrance } from "./entrance";
import type { Mass, WallSide } from "./massing";
import { wallFrame } from "./meshWriter";

const ON_WALL = 1.6;
const BELOW_FOOT = 0.6;
const BETWEEN_DOORS = 1.5;

type OutsideGround = (side: WallSide) => (along: number) => number;
type Site = Readonly<{ side: WallSide; entrance: Entrance }>;

export function withMappedDoors(masses: readonly Mass[], doors: Building["doors"], outsideGround: OutsideGround): readonly Mass[] | null {
  const placed = (doors ?? []).reduce<readonly Mass[]>((current, [x, z]) => withDoorAt(current, { x, z }, outsideGround), masses);
  return placed === masses ? null : placed;
}

function withDoorAt(masses: readonly Mass[], spot: PlanPoint, outsideGround: OutsideGround): readonly Mass[] {
  const sites = masses.flatMap((mass, index) => mass.sides.flatMap((side) => siteOn(mass, side, { spot, groundAt: outsideGround(side), isBase: index === 0 })));
  const [site] = sites.sort((a, b) => distanceTo(a.side, spot) - distanceTo(b.side, spot));
  if (site === undefined) return masses;
  const isMain = !masses.some(({ sides }) => sides.some(({ entrance }) => entrance !== null));
  return masses.map((mass) => ({ ...mass, sides: mass.sides.map((side) => {
    if (side === site.side) return withEntrance(side, site.entrance, isMain);
    const along = reachOf(side, spot);
    const cleared = along === null ? side : { ...side, rows: clearBehind(side.rows, { ...site.entrance, along }) };
    return isMain ? { ...cleared, isFront: false } : cleared;
  }) }));
}

function withEntrance(side: WallSide, entrance: Entrance, isMain: boolean): WallSide {
  const rows = clearBehind(side.rows, entrance);
  return isMain ? { ...side, rows, isFront: true, entrance } : { ...side, rows, sideDoors: [...side.sideDoors, entrance] };
}

type Wanted = Readonly<{ spot: PlanPoint; groundAt: ReturnType<OutsideGround>; isBase: boolean }>;

function siteOn({ bottom, top }: Mass, side: WallSide, { spot, groundAt, isBase }: Wanted): Site[] {
  const along = reachOf(side, spot);
  if (along === null) return [];
  const entrance = planEntrance({ length: wallFrame(side.from, side.to).length, top, along }, groundAt);
  if (entrance === null || (!isBase && entrance.bottom < bottom - BELOW_FOOT)) return [];
  const isTaken = doorsOf(side).some((door) => Math.abs(door.along - entrance.along) < (door.width + entrance.width) / 2 + BETWEEN_DOORS);
  return isTaken ? [] : [{ side, entrance }];
}

export const doorsOf = ({ entrance, sideDoors }: Pick<WallSide, "entrance" | "sideDoors">): readonly Entrance[] => (entrance === null ? sideDoors : [entrance, ...sideDoors]);

function reachOf(side: WallSide, spot: PlanPoint): number | null {
  const { along, away, length } = positionOn(side, spot);
  return away > ON_WALL || along < -ON_WALL || along > length + ON_WALL ? null : along;
}

const distanceTo = (side: WallSide, spot: PlanPoint): number => {
  const { along, away, length } = positionOn(side, spot);
  return Math.hypot(away, Math.max(0, -along, along - length));
};

function positionOn({ from, to }: WallSide, { x, z }: PlanPoint): Readonly<{ along: number; away: number; length: number }> {
  const length = Math.hypot(from.x - to.x, from.z - to.z);
  const [alongX, alongZ] = [(from.x - to.x) / length, (from.z - to.z) / length];
  return { along: (x - to.x) * alongX + (z - to.z) * alongZ, away: Math.abs((x - to.x) * alongZ - (z - to.z) * alongX), length };
}


import type { PlanPoint } from "../../architecture/parts";
import type { Building } from "../mapPackage";
import type { Mass, WallSide } from "./massing";
import { doorsOf } from "./sideDoors";
import { withOverlay } from "./wallPlan";
import type { WallOpening } from "./wallPlan";

export type Gate = Readonly<{ width: number; height: number; kind: "vehicleGate" | "garageDoor" }>;
type Site = Readonly<{ side: WallSide; along: number; bottom: number; floor: number }>;
type OutsideGround = (side: WallSide) => (along: number) => number;

const RAMP_GATE: Gate = { width: 6, height: 2.5, kind: "vehicleGate" };
const DOCK_DOOR: Gate = { width: 3.2, height: 2.8, kind: "garageDoor" };
const NARROW_DOOR: Gate = { width: 2.5, height: 2.2, kind: "garageDoor" };
const ON_WALL = 1.2;
const CORNER = 0.4;
const HEAD_ROOM = 0.35;
const BELOW_FOOT = 0.6;
const BASEMENT = 2.8;
const BESIDE_ENTRANCE = 1;
const SIDESTEPS = [0, 1.5, -1.5, 3, -3] as const;

export function withGates(masses: readonly Mass[], building: Building, outsideGround: OutsideGround): readonly Mass[] {
  return (building.gates ?? []).reduce<readonly Mass[]>((current, [x, z]) => withGate(current, { x, z }, { building, outsideGround }), masses);
}

function withGate(masses: readonly Mass[], spot: PlanPoint, { building, outsideGround }: Readonly<{ building: Building; outsideGround: OutsideGround }>): readonly Mass[] {
  for (const gate of gatesFor(building)) {
    const sites = masses.flatMap((mass, index) => mass.sides.flatMap((side) => siteOn(mass, side, { spot, gate, below: index === 0 ? BASEMENT : BELOW_FOOT, groundAt: outsideGround(side) })));
    const [site] = sites;
    if (site === undefined) continue;
    const opening = { kind: gate.kind, left: site.along - gate.width / 2, right: site.along + gate.width / 2, blind: 0, foot: { bottom: site.bottom, top: site.bottom + gate.height, drop: 0 } } satisfies WallOpening;
    return masses.map((mass) => ({ ...mass, sides: mass.sides.map((side) => (side === site.side ? { ...side, rows: withOverlay(side.rows, opening, site.floor) } : side)) }));
  }
  return masses;
}

const gatesFor = ({ type }: Building): readonly Gate[] => (type === "ramp" ? [RAMP_GATE, DOCK_DOOR] : type === "house" || type === "apartment" ? [NARROW_DOOR] : [DOCK_DOOR, NARROW_DOOR]);

type Wanted = Readonly<{ spot: PlanPoint; gate: Gate; below: number; groundAt: (along: number) => number }>;

function siteOn({ bottom: massBottom, top }: Mass, side: WallSide, { spot, gate, below, groundAt }: Wanted): Site[] {
  const { from, to } = side;
  const length = Math.hypot(from.x - to.x, from.z - to.z);
  const [alongX, alongZ] = [(from.x - to.x) / length, (from.z - to.z) / length];
  const arrival = (spot.x - to.x) * alongX + (spot.z - to.z) * alongZ;
  const away = Math.abs((spot.x - to.x) * alongZ - (spot.z - to.z) * alongX);
  const room = gate.width / 2 + CORNER;
  if (away > ON_WALL || arrival < -ON_WALL || arrival > length + ON_WALL || length < 2 * room) return [];
  const isFree = (along: number): boolean => {
    const isInEntrance = doorsOf(side).some((door) => Math.abs(door.along - along) < (door.width + gate.width) / 2 + BESIDE_ENTRANCE);
    return !isInEntrance && !hasDoorAt(side, along, gate.width);
  };
  return SIDESTEPS.map((step) => Math.min(length - room, Math.max(room, arrival + step))).filter(isFree)
    .map((along) => ({ side, along, bottom: groundAt(along), floor: massBottom }))
    .filter(({ bottom }) => bottom >= massBottom - below && bottom + gate.height + HEAD_ROOM <= top)
    .slice(0, 1);
}

const hasDoorAt = ({ rows }: WallSide, along: number, width: number): boolean =>
  rows.some(({ openings }) => openings.some(({ kind, left, right, foot }) => (foot !== undefined || kind === "garageDoor") && left < along + width / 2 + CORNER && right > along - width / 2 - CORNER));

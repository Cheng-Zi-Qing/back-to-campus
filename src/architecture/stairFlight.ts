import type { Deck } from "../world/bridges";
import { addBox, frameOf } from "./facade";
import type { FacadeMaterial, Kit, Plot, Side } from "./facade";
import { addStepRail } from "./stepRail";

export type StairFlight = Readonly<{ plot: Plot; down: Side; from: number; to: number; foot: number; risers?: number }>;
type FlightLook = Readonly<{ wall: FacadeMaterial; tread: FacadeMaterial; rail: FacadeMaterial; railAt?: "sides" | "middle" | "none" | readonly number[] }>;
const RISER = 0.16;
const TREAD_THICK = 0.06;
const NOSING = 0.03;
const JOINT = { high: 0.022, out: 0.012, short: 0.02 } as const;
const RAIL_HIGH = 0.95;
const RAIL_INSET = 0.06;

export function addStairFlight(kit: Kit, { plot, down, from, to, foot, risers = Math.max(2, Math.round((from - to) / RISER)) }: StairFlight, { wall, tread, rail, railAt = "sides" }: FlightLook): void {
  const frame = frameOf(plot, down);
  const run = lengthOf(plot, down);
  const [rise, going] = [(from - to) / risers, run / (risers - 1)];
  const across = { x: frame.width / 2, width: frame.width };
  for (let step = 1; step < risers; step++) {
    const [top, back] = [from - step * rise, -run + (step - 1) * going];
    addBox(kit, frame, wall, { ...across, bottom: foot, top: top - TREAD_THICK, back, front: back + going - NOSING });
    addBox(kit, frame, "darkRoof", { x: across.x, width: frame.width - JOINT.short, bottom: top - rise, top: top - rise + JOINT.high, back: back + going - 2 * NOSING, front: back + going - NOSING + JOINT.out });
    addBox(kit, frame, tread, { ...across, bottom: top - TREAD_THICK, top, back, front: back + going });
  }
  for (const x of railsAcross(railAt, frame.width)) addStepRail(kit, frame, { x, floor: from, run: [-run, 0], drop: from - to, high: RAIL_HIGH, material: rail });
}

function railsAcross(railAt: NonNullable<FlightLook["railAt"]>, width: number): readonly number[] {
  if (railAt === "sides") return [RAIL_INSET, width - RAIL_INSET];
  if (railAt === "none") return [];
  return railAt === "middle" ? [width / 2] : railAt;
}

export function flightDeck({ plot: { x, z }, down, from, to }: StairFlight): Deck {
  const isAlongZ = down === "north" || down === "south";
  const [low, high] = isAlongZ ? z : x;
  const [start, end] = down === "south" || down === "east" ? [low, high] : [high, low];
  const middle = isAlongZ ? (x[0] + x[1]) / 2 : (z[0] + z[1]) / 2;
  const spot = (along: number, y: number) => (isAlongZ ? { x: middle, y, z: along } : { x: along, y, z: middle });
  return { kind: "path", width: isAlongZ ? x[1] - x[0] : z[1] - z[0], points: [spot(start, from), spot(end, to)] };
}

const lengthOf = ({ x, z }: Plot, down: Side): number => (down === "north" || down === "south" ? z[1] - z[0] : x[1] - x[0]);

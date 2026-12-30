import type { FacadeMaterial, Kit } from "./facade";
import { HOUSE_REVEAL } from "./houseWindow";
import { addStyledOpening } from "./houseWall";
import type { WindowStyle } from "./houseWall";
import { facadeFrame, placedIn, wallGeometry } from "./parts";
import type { PlanPoint } from "./parts";
import type { PlanFace } from "./planFace";

export type CantedBayPlan = Readonly<{ face: PlanFace; from: number; to: number; cant: number; out: number }>;
export type BayOpening = Readonly<{ wide: number; bottom: number; top: number; style: WindowStyle }>;
export type CantedBay = CantedBayPlan & Readonly<{ foot: number; top: number; material: FacadeMaterial; front?: BayOpening; sides?: BayOpening }>;
type Corners = readonly [PlanPoint, PlanPoint, PlanPoint, PlanPoint];

export function cantedBayOutline({ face: { side, at }, from, to, cant, out }: CantedBayPlan): Corners {
  const isAlongX = side === "north" || side === "south";
  const front = at + (side === "south" || side === "east" ? out : -out);
  const spot = (along: number, across: number): PlanPoint => (isAlongX ? { x: along, z: across } : { x: across, z: along });
  const [first, second, third, fourth] = [spot(from, at), spot(from + cant, front), spot(to - cant, front), spot(to, at)];
  return side === "north" || side === "east" ? [first, second, third, fourth] : [fourth, third, second, first];
}

export function addCantedBay(kit: Kit, { foot, top, material, front, sides, ...plan }: CantedBay): void {
  const [start, left, right, end] = cantedBayOutline(plan);
  for (const [from, to, opening] of [[start, left, sides], [left, right, front], [right, end, sides]] as const) {
    const frame = facadeFrame(from, to);
    const hole = opening === undefined ? undefined : { x: frame.width / 2, bottom: opening.bottom, width: opening.wide, height: opening.top - opening.bottom };
    kit.add(material, wallGeometry({ width: frame.width, bottom: foot, top, openings: hole === undefined ? [] : [hole], reveal: HOUSE_REVEAL }), placedIn(frame, 0, 0, 0));
    if (hole !== undefined && opening !== undefined) addStyledOpening(kit, frame, hole, opening.style);
  }
}

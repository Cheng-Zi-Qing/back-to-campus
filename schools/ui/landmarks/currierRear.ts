import { ExtrudeGeometry, Shape } from "three";
import { frameOf } from "../../../src/architecture/facade";
import type { Kit, Plot, Side } from "../../../src/architecture/facade";
import { placedIn } from "../../../src/architecture/parts";
import { addWindowedWall, gridOf } from "../../../src/architecture/windowedBlock";
import { MATERIAL, RAISED_REARS, REAR_STOREY, RIDGE, WALL_TOP } from "./currierPlan";

const { brick, stone, roof } = MATERIAL;
const ROOF_THICK = 0.15;
const EAVE = 0.3;
type Rear = Readonly<{ plot: Plot; end: Side; court: Side; isCourtFirst: boolean }>;
const REARS: readonly Rear[] = [
  { plot: RAISED_REARS.north, end: "west", court: "south", isCourtFirst: false },
  { plot: RAISED_REARS.south, end: "west", court: "north", isCourtFirst: true },
  { plot: RAISED_REARS.east, end: "south", court: "west", isCourtFirst: true },
];

const lengthOf = ({ x, z }: Plot, end: Side): number => (end === "west" ? x[1] - x[0] : z[1] - z[0]);

function setBack({ x, z }: Plot, court: Side): Plot {
  const { setBack: by } = REAR_STOREY;
  return { x: [court === "west" ? x[0] + by : x[0], x[1]], z: [court === "north" ? z[0] + by : z[0], court === "south" ? z[1] - by : z[1]] };
}

export function addRaisedRears(kit: Kit): void {
  for (const { plot, end, court, isCourtFirst } of REARS) {
    const frame = frameOf(plot, end);
    const placeAt = (out: number): number => (isCourtFirst ? out : frame.width - out);
    const { top, setBack: back, row } = REAR_STOREY;
    const [rear, ridge, height] = [placeAt(back + 0.3), placeAt(frame.width / 2), RIDGE];
    const depth = lengthOf(plot, end);
    const body = new Shape().moveTo(rear, WALL_TOP).lineTo(ridge, WALL_TOP).lineTo(ridge, height - ROOF_THICK).lineTo(rear, top - ROOF_THICK).lineTo(rear, WALL_TOP);
    const eave = placeAt(back - EAVE);
    const slab = new Shape().moveTo(eave, top - ROOF_THICK).lineTo(ridge, height - ROOF_THICK).lineTo(ridge, height).lineTo(eave, top).lineTo(eave, top - ROOF_THICK);
    kit.add(brick, new ExtrudeGeometry(body, { depth, bevelEnabled: false }), placedIn(frame, 0, 0, -depth));
    kit.add(roof, new ExtrudeGeometry(slab, { depth, bevelEnabled: false }), placedIn(frame, 0, 0, -depth));
    const wall = frameOf(setBack(plot, court), court);
    addWindowedWall(kit, wall, { foot: WALL_TOP - 0.2, top: top - ROOF_THICK, wall: brick, trim: stone, windows: gridOf({ rows: [row], bay: 3.1, width: 1.3, panes: [1, 2] }, wall.width) });
  }
}

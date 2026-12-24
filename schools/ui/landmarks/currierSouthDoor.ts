import { addSlopedBar } from "../../../src/architecture/balustrade";
import type { AddStone } from "../../../src/architecture/balustrade";
import { addBox, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { Kit, Plot } from "../../../src/architecture/facade";
import { addParapetBlock } from "../../../src/architecture/parapetBlock";
import { BAY, FOOT, GROUND_ROW, LIGHT_WELL, MATERIAL } from "./currierPlan";
import { addDressedWall, archAt, spreadBays } from "./currierWall";

const { brick, stone } = MATERIAL;
const DOOR = { width: 2.3, floor: 4.75, inset: 1.6 } as const;
const LANDING = { x: [62, 74.4], z: [BAY.z[1], -511.2], level: 4.74 } as const;
const STAIRS = { x: [63.9, 66.3], count: 4, rise: 0.17, tread: 0.32 } as const;
const PLANTER: Plot = { x: [60.2, 63.6], z: [-509.7, -508.4] };
const RAIL = { high: 0.95, middle: 0.5, thick: 0.05, post: 0.06, pitch: 1.4 } as const;
type Spot = Readonly<{ x: number; y: number; z: number }>;

export function addSouthDoorBay(kit: Kit): void {
  const front = frameOf(BAY, "south");
  const bays = spreadBays({ from: 0, to: front.width, count: 3, pitch: 4.05, widths: [1.45] });
  const middle = front.width / 2;
  const arches = bays.map(({ x }, index) => (index === 1 ? { ...archAt(x, DOOR.width), sill: DOOR.floor, springing: GROUND_ROW.sill + 1.4, isOpen: true } : archAt(x, 1.6)));
  addDressedWall(kit, front, { bays, arches, corners: ["start", "end"] });
  const { inset, floor, width } = DOOR;
  const jamb = { bottom: floor - 0.3, top: 8.6, back: -inset, front: -0.35 };
  for (const side of [-1, 1]) addBox(kit, front, brick, { ...jamb, x: middle + side * (width / 2 + 0.1), width: 0.2 });
  addBox(kit, front, brick, { ...jamb, x: middle, width: width + 0.4, back: -inset - 0.2, front: -inset });
  addBox(kit, front, "concrete", { x: middle, bottom: floor - 0.4, top: floor, width: width + 0.2, back: -inset, front: 0 });
  addBox(kit, front, brick, { ...jamb, x: middle, bottom: 8.4, width: width + 0.4 });
  const door = frameOf({ x: BAY.x, z: [BAY.z[0], BAY.z[1] - inset] }, "south");
  addGlassDoors(kit, door, { x: middle, floor, frameMaterial: "awning" });
}

export function addSouthTerrace(kit: Kit): void {
  addParapetBlock(kit, { plot: LIGHT_WELL, foot: FOOT, top: 5.45, drop: 0.2, wall: brick, coping: stone });
  addParapetBlock(kit, { plot: PLANTER, foot: 2, top: 4.95, drop: 0.15, wall: brick, coping: stone });
  const { x: [west, east], z: [north, south], level } = LANDING;
  const front = frameOf({ x: [west, east], z: [north, south] }, "south");
  addBox(kit, front, "concrete", { x: front.width / 2, bottom: 2, top: level, width: front.width, back: north - south, front: 0 });
  const { x: [left, right], count, rise, tread } = STAIRS;
  for (let step = 1; step <= count; step++) addBox(kit, front, "concrete", { x: (left + right) / 2 - west, bottom: 2, top: level - step * rise, width: right - left, back: 0, front: step * tread });
  const foot = { y: level - count * rise, z: south + count * tread };
  for (const x of [left, right]) addRail(kit, { x, y: level, z: south - 0.1 }, { x, ...foot });
  addRail(kit, { x: right, y: level, z: south - 0.1 }, { x: east, y: level, z: south - 0.1 });
  addRail(kit, { x: west + 0.1, y: level, z: south - 0.1 }, { x: left, y: level, z: south - 0.1 });
}

const PICNIC = { x: [93.5, 97.2, 100.9], z: -514.4, ground: 4.35 } as const;

export function addPicnicTables(kit: Kit): void {
  for (const x of PICNIC.x) {
    const frame = frameOf({ x: [x - 0.9, x + 0.9], z: [PICNIC.z - 0.4, PICNIC.z + 0.4] }, "south");
    const middle = { x: frame.width / 2, width: frame.width };
    addBox(kit, frame, "bronze", { ...middle, bottom: PICNIC.ground + 0.7, top: PICNIC.ground + 0.76, back: -0.8, front: 0 });
    for (const back of [-1.35, 0.25]) addBox(kit, frame, "bronze", { ...middle, bottom: PICNIC.ground + 0.42, top: PICNIC.ground + 0.47, back, front: back + 0.3 });
    addBox(kit, frame, "bronze", { x: middle.x, width: 0.12, bottom: PICNIC.ground - 0.2, top: PICNIC.ground + 0.7, back: -0.46, front: -0.34 });
    addBox(kit, frame, "bronze", { x: middle.x, width: 0.06, bottom: PICNIC.ground + 0.36, top: PICNIC.ground + 0.42, back: -1.3, front: 0.5 });
  }
}

function addRail(kit: Kit, from: Spot, to: Spot): void {
  const add: AddStone = (geometry, placement) => kit.add("bronze", geometry, placement);
  for (const height of [RAIL.middle, RAIL.high]) addSlopedBar(add, { from, to, bottom: height - RAIL.thick, top: height, thickness: RAIL.thick });
  const count = Math.max(1, Math.round(Math.hypot(to.x - from.x, to.z - from.z) / RAIL.pitch));
  for (let index = 0; index <= count; index++) {
    const share = index / count;
    const [x, y, z] = [from.x + share * (to.x - from.x), from.y + share * (to.y - from.y), from.z + share * (to.z - from.z)];
    addBox(kit, frameOf({ x: [x - RAIL.post / 2, x + RAIL.post / 2], z: [z - RAIL.post, z] }, "south"), "bronze", { x: RAIL.post / 2, bottom: y - 0.1, top: y + RAIL.high, width: RAIL.post, back: -RAIL.post, front: 0 });
  }
}

import type { BufferGeometry } from "three";
import { addBox, addCurtain, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { cornersOf } from "../../../src/architecture/parapetBlock";
import { facadeFrame, wallGeometry } from "../../../src/architecture/parts";
import type { Opening } from "../../../src/architecture/parts";
import type { Deck } from "../../../src/world/bridges";
import type { Ring } from "../../../src/world/rings";
import { addRienowYard } from "./rienowYard";
import { acrossOf, addLowTop, addSteps, addStripTower, BRICK, LEVEL, PORCH, porchDecks, northStrips, ringFrom, SOUTH, SOUTH_STRIPS, spot, STONE, towerWalls } from "./stripTower";
import type { StripTower } from "./stripTower";

export const RIENOW_ID = 117021879;

const LOW_SOUTH: Plot = { x: [-742, -723.8], z: [SOUTH, 285.2] };
const TOWER: StripTower = {
  northCoolers: ["right", "both", "both", "none", "both", "both", "both"],
  slot: { z: [267, 270], strips: [] },
  steps: { x: -730.9, half: 4.1, top: PORCH.floor, front: 257, rise: 0.17, tread: 0.33, count: 5, rails: [-1, -0.33, 0.33, 1] },
};
export const RIENOW_STRIPS = { north: northStrips(TOWER.northCoolers), south: SOUTH_STRIPS } as const;
const SOUTH_STEPS = { x: -729.2, half: 2.6, top: 4, front: 288.6, rise: 0.17, tread: 0.34, count: 7, rails: [-1, -0.33, 0.33, 1] } as const;

export const rienowWalls: readonly Ring[] = [...towerWalls(TOWER), ringFrom(cornersOf(LOW_SOUTH))];
export const rienowDecks: readonly Deck[] = [
  { points: [{ x: SOUTH_STEPS.x, y: SOUTH_STEPS.top - SOUTH_STEPS.count * SOUTH_STEPS.rise, z: SOUTH_STEPS.front + SOUTH_STEPS.count * SOUTH_STEPS.tread }, { x: SOUTH_STEPS.x, y: SOUTH_STEPS.top, z: SOUTH_STEPS.front }, { x: SOUTH_STEPS.x, y: SOUTH_STEPS.top, z: LOW_SOUTH.z[1] + 0.1 }], width: 2 * SOUTH_STEPS.half, kind: "path" },
  ...porchDecks(TOWER),
];

export function buildRienow(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addStripTower(kit, TOWER);
  addLowSouth(kit);
  addSouthSteps(kit);
  addRienowYard(kit);
  return kit.build();
}

const SOUTH_WINDOW = { x: -737.8, width: 3.9, bottom: 5.2, top: 7.6 } as const;
const SOUTH_DOOR = { x: -728.8, width: 3.7, top: 7.7 } as const;
const YARD = { floor: 1.35, head: 4.4 } as const;

function addLowSouth(kit: Kit): void {
  const [west, east] = LOW_SOUTH.x;
  const frame = frameOf(LOW_SOUTH, "south");
  const door: Opening = { x: SOUTH_DOOR.x - west, bottom: SOUTH_STEPS.top, width: SOUTH_DOOR.width, height: SOUTH_DOOR.top - SOUTH_STEPS.top };
  kit.add(BRICK, wallGeometry({ width: frame.width, bottom: LEVEL.foot, top: LEVEL.low, openings: [door], reveal: 0.35 }), frame.matrix);
  for (const side of ["east", "west"] as const) kit.add(BRICK, wallGeometry({ width: frameOf(LOW_SOUTH, side).width, bottom: LEVEL.foot, top: LEVEL.low, openings: [], reveal: 0 }), frameOf(LOW_SOUTH, side).matrix);
  addLowTop(kit, LOW_SOUTH, ["south", "west", "east"]);

  const inside = facadeFrame(spot(east, LOW_SOUTH.z[1] - 0.35), spot(west, LOW_SOUTH.z[1] - 0.35));
  addCurtain(kit, inside, { left: door.x - door.width / 2, right: door.x + door.width / 2, bottom: door.bottom, top: SOUTH_DOOR.top, columns: 4, rows: 2, frameMaterial: "steel" });
  addGlassDoors(kit, inside, { x: door.x + 0.05, floor: door.bottom, frameMaterial: "steel" });

  const { x, width, bottom, top } = SOUTH_WINDOW;
  addBox(kit, frame, STONE, { x: x - west, bottom: bottom - 0.15, top: top + 0.15, width: width + 0.3, back: 0, front: 0.32 });
  addCurtain(kit, facadeFrame(spot(east, LOW_SOUTH.z[1] + 0.3), spot(west, LOW_SOUTH.z[1] + 0.3)), { left: x - west - width / 2, right: x - west + width / 2, bottom, top, columns: 4, rows: 1, glass: "glass", frameMaterial: "bronze" });

  const shutter = { x: 1.5, width: 2.5 };
  addBox(kit, frame, "door", { x: 3.6, bottom: YARD.floor, top: YARD.head, width: 7, back: 0, front: 0.05 });
  for (let slat = 0; slat < 9; slat++) addBox(kit, frame, "darkRoof", { ...shutter, bottom: YARD.floor + slat * 0.32, top: YARD.floor + slat * 0.32 + 0.29, back: 0.05, front: 0.1 });
  addBox(kit, frame, "glass", { x: 3.7, bottom: YARD.floor + 0.9, top: YARD.head - 0.15, width: 0.9, back: 0.05, front: 0.08 });
}

function addSouthSteps(kit: Kit): void {
  const landing: Plot = { x: [SOUTH_STEPS.x - SOUTH_STEPS.half, SOUTH_STEPS.x + SOUTH_STEPS.half + 0.9], z: [LOW_SOUTH.z[1], SOUTH_STEPS.front] };
  const front = frameOf(landing, "south");
  addBox(kit, front, "concrete", { ...acrossOf(front), bottom: SOUTH_STEPS.top - 0.2, top: SOUTH_STEPS.top, back: landing.z[0] - landing.z[1], front: 0 });
  addBox(kit, front, BRICK, { ...acrossOf(front), bottom: LEVEL.foot, top: SOUTH_STEPS.top - 0.2, back: landing.z[0] - landing.z[1], front: -0.05 });
  addSteps(kit, front, { ...SOUTH_STEPS, x: SOUTH_STEPS.half, front: 0 });
  for (const [from, to, top] of [[-3.4, 0, 5.9], [0, 1.3, 5.4], [1.3, 3, 4.5]] as const) {
    addBox(kit, front, BRICK, { x: -0.2, bottom: LEVEL.foot, top: top - 0.16, width: 0.36, back: from, front: to });
    addBox(kit, front, STONE, { x: -0.2, bottom: top - 0.16, top, width: 0.44, back: from, front: to + 0.04 });
  }
}

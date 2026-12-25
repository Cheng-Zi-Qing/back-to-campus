import type { Kit } from "../../../src/architecture/facade";
import { addBench, addLitterBin, addRaisedBed } from "../../../src/architecture/yardFurniture";
import type { PavedQuad } from "../../../src/world/brickPaving";

const NORTH_ROW = { columns: [[-722.8, -719.2], [-718.4, -714.4], [-713.6, -709.5], [-708.7, -704.8]], z: [256, 259.5] } as const;
const northRow = NORTH_ROW.columns.map(([west, east]): PavedQuad => [[west, NORTH_ROW.z[0]], [east, NORTH_ROW.z[0]], [east, NORTH_ROW.z[1]], [west, NORTH_ROW.z[1]]]);
const streetStrip: readonly PavedQuad[] = [
  [[-729.6, 301.4], [-727, 301.7], [-727, 305.3], [-729.6, 305]],
  [[-723.7, 302.2], [-692.6, 306.2], [-694.5, 309.3], [-723.7, 305.7]],
];
export const rienowBrick: readonly PavedQuad[] = [
  ...streetStrip,
  ...northRow,
  [[-727.8, 296.1], [-721.2, 297.7], [-725, 301.8], [-728.1, 300.8]],
];

const PLANTER = [{ x: -724.1, z: 296.9 }, { x: -723.4, z: 291.4 }, { x: -720.2, z: 291.4 }, { x: -721.4, z: 297.2 }] as const;
const shrub = (x: number, z: number, height: number) => ({ x, z, height, crownRadius: height * 0.55, species: "shrub" as const });
export const rienowPlants = [shrub(-722.9, 293, 1.6), shrub(-722, 295, 1.5)];

export function addRienowYard(kit: Kit): void {
  addLitterBin(kit, { x: -727, z: 296.6, ground: 2.36 });
  addBench(kit, { x: -725.6, z: 296.1, ground: 2.34, turn: 0.3 });
  addBench(kit, { x: -724.9, z: 293.9, ground: 2.4, turn: 0.3 });
  addRaisedBed(kit, { outline: PLANTER, ground: 2, top: 2.95, wall: "rubbleStone" });
}

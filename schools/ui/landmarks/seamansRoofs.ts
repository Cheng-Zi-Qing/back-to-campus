import { addHippedRoof } from "../../../src/architecture/pitchedRoof";
import type { Kit, Plot } from "../../../src/architecture/facade";
import { quadsGeometry } from "../../../src/architecture/parts";

const SLATE = { eaves: 10.95, top: 13.2, material: "darkRoof" } as const;
const SHED = { high: 15.1, low: 13.2 } as const;

export function addOldRoofs(kit: Kit): void {
  addHippedRoof(kit, {
    ...SLATE,
    base: [{ x: -77.3, z: 148.1 }, { x: -15.8, z: 148.1 }, { x: -15.8, z: 163.3 }, { x: -77.3, z: 163.3 }],
    crown: [{ x: -71, z: 155.2 }, { x: -24.5, z: 155.2 }, { x: -24.5, z: 155.2 }, { x: -71, z: 155.2 }],
  });
  addHippedRoof(kit, {
    ...SLATE,
    base: [{ x: -15.8, z: 155.2 }, { x: -15.8, z: 181 }, { x: -26.6, z: 181 }, { x: -26.6, z: 155.2 }],
    crown: [{ x: -24.5, z: 155.2 }, { x: -24.5, z: 180.8 }, { x: -24.5, z: 180.8 }, { x: -24.5, z: 155.2 }],
  });
}

export function addShedRoof(kit: Kit, { x: [west, east], z: [north, south] }: Plot): void {
  const { high, low } = SHED;
  kit.add("lightMetal", quadsGeometry([[[west, high, north], [west, high, south], [east, low, south], [east, low, north]]]));
  for (const z of [north, south]) kit.add("zincPanel", quadsGeometry([
    [[west, low, z], [east, low, z], [east, low, z], [west, high, z]],
    [[west, high, z], [east, low, z], [east, low, z], [west, low, z]],
  ]));
}

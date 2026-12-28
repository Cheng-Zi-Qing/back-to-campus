import type { Surroundings } from "../architecture/glassMirror";
import type { HeightGrid } from "./heightGrid";
import type { Building, MapSummary } from "./mapPackage";
import { measureSkyline } from "./sunOnWater";

const CROWN = 0x46582c;
const UNKNOWN_WALL = 0x9c9082;
const STANDS = 255;

const wallColor = ({ look }: Building): number => (look ? Number.parseInt(look.tint.slice(1), 16) : UNKNOWN_WALL);

export function surveySurroundings(standing: Pick<MapSummary, "buildings" | "trees">, ground: HeightGrid): Surroundings {
  const claimed = new Map<number, number>();
  const { area, columns, rows, tops } = measureSkyline(standing, ground, (cell, thing) => claimed.set(cell, "ring" in thing ? wallColor(thing) : CROWN));
  const colors = new Uint8Array(tops.length * 4);
  for (const [cell, color] of claimed) colors.set([color >> 16, (color >> 8) & 255, color & 255, STANDS], cell * 4);
  return { area, columns, rows, tops, colors };
}

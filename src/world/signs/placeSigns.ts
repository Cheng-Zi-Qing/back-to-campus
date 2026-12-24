import { requirePresent } from "../../invariant";
import type { MapSummary } from "../mapPackage";

export type Sign = Readonly<{ building: number; x: number; z: number; facing: readonly [number, number]; title: string; address: string | null; scale: number }>;

export function placeSigns(map: Pick<MapSummary, "buildings" | "signs">): Sign[] {
  return map.signs.map(({ building, x, z, facing, title, address: ownAddress, scale = 1 }) => {
    const { name, address } = requirePresent(map.buildings.find(({ id }) => id === building), `building ${building} of a sign`);
    return { building, x, z, facing, title: title ?? titleOf(requirePresent(name, `name of building ${building}`)), address: ownAddress ?? address, scale };
  });
}

export const titleOf = (name: string): string => name.replace(/\s*\(.*?\)\s*/g, " ").trim();

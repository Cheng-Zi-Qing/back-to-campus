import { InvariantError } from "../invariant";
import type { FacadeMaterial, Kit, Plot } from "./facade";
import { quadsGeometry } from "./parts";

export type RampSlab = Readonly<{ plot: Plot; from: number; to: number; thick: number; material: FacadeMaterial; toward?: "east" | "south" }>;

export function addRampSlab(kit: Kit, { plot: { x: [west, east], z: [north, south] }, from, to, thick, material, toward = "east" }: RampSlab): void {
  if (!(thick > 0)) throw new InvariantError(`a deck is ${thick} m thick`);
  const [northEast, southWest] = toward === "east" ? [to, from] : [from, to];
  const under = (height: number): number => height - thick;
  kit.add(material, quadsGeometry([
    [[west, from, north], [west, southWest, south], [east, to, south], [east, northEast, north]],
    [[west, under(southWest), south], [west, under(from), north], [east, under(northEast), north], [east, under(to), south]],
    [[west, under(southWest), south], [east, under(to), south], [east, to, south], [west, southWest, south]],
    [[east, under(northEast), north], [west, under(from), north], [west, from, north], [east, northEast, north]],
    [[west, under(from), north], [west, under(southWest), south], [west, southWest, south], [west, from, north]],
    [[east, under(to), south], [east, under(northEast), north], [east, northEast, north], [east, to, south]],
  ]));
}

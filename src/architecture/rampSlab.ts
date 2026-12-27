import { InvariantError } from "../invariant";
import type { FacadeMaterial, Kit, Plot } from "./facade";
import { quadsGeometry } from "./parts";

export type RampSlab = Readonly<{ plot: Plot; from: number; to: number; thick: number; material: FacadeMaterial }>;

export function addRampSlab(kit: Kit, { plot: { x: [west, east], z: [north, south] }, from, to, thick, material }: RampSlab): void {
  if (!(thick > 0)) throw new InvariantError(`a deck is ${thick} m thick`);
  const [lowFrom, lowTo] = [from - thick, to - thick];
  kit.add(material, quadsGeometry([
    [[west, from, north], [west, from, south], [east, to, south], [east, to, north]],
    [[west, lowFrom, south], [west, lowFrom, north], [east, lowTo, north], [east, lowTo, south]],
    [[west, lowFrom, south], [east, lowTo, south], [east, to, south], [west, from, south]],
    [[east, lowTo, north], [west, lowFrom, north], [west, from, north], [east, to, north]],
    [[west, lowFrom, north], [west, lowFrom, south], [west, from, south], [west, from, north]],
    [[east, lowTo, south], [east, lowTo, north], [east, to, north], [east, to, south]],
  ]));
}

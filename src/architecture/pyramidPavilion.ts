import { Vector3 } from "three";
import { addPlane } from "./curvedBands";
import { addBox, frameOf } from "./facade";
import type { FacadeMaterial, Kit, Plot } from "./facade";
import { addBar } from "./leaningWall";
import { addPlainWall, cornersOf } from "./parapetBlock";
import { quadsGeometry } from "./parts";

const SIDES = ["north", "east", "south", "west"] as const;
export type Cover = Readonly<{ plot: Plot; top: number; fascia: number; wall: FacadeMaterial; trim: FacadeMaterial }>;
export type GlassPyramid = Readonly<{ plot: Plot; base: number; peak: number; trim: FacadeMaterial; bars: number }>;

export const cornerPiers = ({ x: [west, east], z: [north, south] }: Plot, size: number): readonly Plot[] =>
  [west, east - size].flatMap((x) => [north, south - size].map((z): Plot => ({ x: [x, x + size], z: [z, z + size] })));

export function addPiers(kit: Kit, piers: readonly Plot[], { bottom, top, material }: Readonly<{ bottom: number; top: number; material: FacadeMaterial }>): void {
  for (const plot of piers) for (const side of SIDES) addPlainWall(kit, frameOf(plot, side), { bottom, top, material });
}

export function addCover(kit: Kit, { plot, top, fascia, wall, trim }: Cover): void {
  for (const side of SIDES) {
    const frame = frameOf(plot, side);
    addPlainWall(kit, frame, { bottom: top - fascia, top, material: wall });
    addBox(kit, frame, trim, { x: frame.width / 2, bottom: top - 0.15, top: top + 0.05, width: frame.width + 0.16, back: -0.3, front: 0.08 });
  }
  addPlane(kit, { outline: cornersOf(plot), height: top - fascia, material: "precast", facing: "down" });
  addPlane(kit, { outline: cornersOf(plot), height: top - 0.02, material: "roof", facing: "up" });
}

export function addGlassTriangle(kit: Kit, [left, right, peak]: readonly [Vector3, Vector3, Vector3], { trim, bars }: Pick<GlassPyramid, "trim" | "bars">): void {
  const corner = ({ x, y, z }: Vector3) => [x, y, z] as const;
  kit.add("curtainGlass", quadsGeometry([[corner(left), corner(right), corner(peak), corner(peak)]]));
  addBar(kit, trim, [left, right]);
  addBar(kit, trim, [left, peak]);
  addBar(kit, trim, [right, peak]);
  for (let row = 1; row < bars; row++) addBar(kit, trim, [left.clone().lerp(peak, row / bars), right.clone().lerp(peak, row / bars)]);
}

export function addGlassPyramid(kit: Kit, { plot, base, peak, trim, bars }: GlassPyramid): void {
  const corners = cornersOf(plot).map(({ x, z }) => new Vector3(x, base, z));
  const tip = new Vector3((plot.x[0] + plot.x[1]) / 2, peak, (plot.z[0] + plot.z[1]) / 2);
  corners.forEach((from, index) => addGlassTriangle(kit, [corners[(index + 1) % corners.length] ?? from, from, tip], { trim, bars }));
}

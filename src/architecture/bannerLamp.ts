import { BoxGeometry, CylinderGeometry, LatheGeometry, Matrix4, Vector2 } from "three";
import type { BufferGeometry } from "three";
import type { FacadeMaterial, Kit } from "./facade";
import type { YardSpot } from "./yardFurniture";

export const BANNER_LAMP = { high: 6.1, block: { side: 1.4, high: 0.6 }, arm: { at: 5.55, reach: 0.7 }, banner: { wide: 0.55, bottom: 3.1, top: 4.6, off: 0.12 } } as const;
const SUNK = 0.3;
const PIPE = 0.035;
const RODS_PAST = 0.04;
const BANNER_THICK = 0.02;
const POST = [[0.2, 0], [0.2, 0.15], [0.13, 0.35], [0.1, 0.9], [0.07, 1.1]] as const;
const POST_TOP = 0.055;
const BELL = [[0.05, 0], [0.09, -0.12], [0.1, -0.3], [0.2, -0.42], [0.27, -0.58]] as const;
const BELL_FOOT = 0.56;

const lathe = (profile: readonly (readonly [number, number])[]): BufferGeometry => new LatheGeometry(profile.map(([radius, y]) => new Vector2(radius, y)), 14);

export function addBannerLamp(kit: Kit, { x, z, ground, turn = 0 }: YardSpot): void {
  const { high, block, arm, banner } = BANNER_LAMP;
  const place = new Matrix4().makeRotationY(-turn).setPosition(x, ground, z);
  const add = (material: FacadeMaterial, geometry: BufferGeometry, [right, up]: readonly [number, number]): void => kit.add(material, geometry.translate(right, up, 0), place);
  const post: readonly (readonly [number, number])[] = [...POST, [POST_TOP, high - block.high], [0, high - block.high]];
  add("concrete", new BoxGeometry(block.side, block.high + SUNK, block.side), [0, (block.high - SUNK) / 2]);
  add("steelSheet", lathe(post), [0, block.high]);
  add("steelSheet", new CylinderGeometry(PIPE, PIPE, 2 * arm.reach, 8).rotateZ(Math.PI / 2), [0, arm.at]);
  for (const side of [-1, 1]) {
    add("steelSheet", lathe(BELL), [side * arm.reach, arm.at]);
    add("downlight", new CylinderGeometry(0.2, 0.2, 0.02, 14), [side * arm.reach, arm.at - BELL_FOOT]);
    const middle = side * (banner.off + banner.wide / 2);
    add(side > 0 ? "goldPanel" : "darkRoof", new BoxGeometry(banner.wide, banner.top - banner.bottom, BANNER_THICK), [middle, (banner.top + banner.bottom) / 2]);
    for (const level of [banner.bottom - RODS_PAST, banner.top + RODS_PAST]) add("steelSheet", new CylinderGeometry(0.015, 0.015, banner.off + banner.wide, 6).rotateZ(Math.PI / 2), [(side * (banner.off + banner.wide)) / 2, level]);
  }
}

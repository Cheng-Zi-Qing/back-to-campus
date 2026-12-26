import type { Ring } from "../world/rings";
import type { Outline } from "./curvedBands";
import type { FacadeMaterial, Kit } from "./facade";
import { quadsGeometry, sweepGeometry } from "./parts";
import type { PlanPoint } from "./parts";

export type PanelEnd = PlanPoint & Readonly<{ bottom: number; top: number }>;
export type SlantPanel = Readonly<{ from: PanelEnd; to: PanelEnd; thick: number; material: FacadeMaterial }>;
type Corner = readonly [number, number, number];
type Quad = readonly [Corner, Corner, Corner, Corner];

const acrossOf = ({ from, to, thick }: Omit<SlantPanel, "material">): PlanPoint => {
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  return { x: ((to.z - from.z) / length) * (thick / 2), z: (-(to.x - from.x) / length) * (thick / 2) };
};

export function addSlantPanel(kit: Kit, { from, to, thick, material }: SlantPanel): void {
  const across = acrossOf({ from, to, thick });
  const corner = (end: PanelEnd, side: number, y: number): Corner => [end.x + across.x * side, y, end.z + across.z * side];
  const quads: readonly Quad[] = [
    [corner(to, 1, to.bottom), corner(from, 1, from.bottom), corner(from, 1, from.top), corner(to, 1, to.top)],
    [corner(from, -1, from.bottom), corner(to, -1, to.bottom), corner(to, -1, to.top), corner(from, -1, from.top)],
    [corner(from, -1, from.top), corner(to, -1, to.top), corner(to, 1, to.top), corner(from, 1, from.top)],
    [corner(from, 1, from.bottom), corner(to, 1, to.bottom), corner(to, -1, to.bottom), corner(from, -1, from.bottom)],
    [corner(from, 1, from.bottom), corner(from, -1, from.bottom), corner(from, -1, from.top), corner(from, 1, from.top)],
    [corner(to, -1, to.bottom), corner(to, 1, to.bottom), corner(to, 1, to.top), corner(to, -1, to.top)],
  ];
  kit.add(material, quadsGeometry(quads));
}

export function slantPanelRing(panel: Omit<SlantPanel, "material">): Ring {
  const { from, to } = panel;
  const across = acrossOf(panel);
  return [[from.x + across.x, from.z + across.z], [to.x + across.x, to.z + across.z], [to.x - across.x, to.z - across.z], [from.x - across.x, from.z - across.z]];
}

export type HeightAt = (spot: PlanPoint) => number;
export type SlantWall = Readonly<{ path: Outline; bottom: HeightAt; top: HeightAt; material: FacadeMaterial }>;

export function addSlantWall(kit: Kit, { path, bottom, top, material }: SlantWall): void {
  const geometry = sweepGeometry({ path, closed: false, profile: [{ out: 0, y: 0 }, { out: 0, y: 1 }] });
  const [position, uv] = [geometry.getAttribute("position"), geometry.getAttribute("uv")];
  for (let vertex = 0; vertex < position.count; vertex++) {
    const heightAt = position.getY(vertex) < 0.5 ? bottom : top;
    const height = heightAt({ x: position.getX(vertex), z: position.getZ(vertex) });
    position.setY(vertex, height);
    if (uv !== undefined) uv.setY(vertex, height);
  }
  kit.add(material, geometry);
}

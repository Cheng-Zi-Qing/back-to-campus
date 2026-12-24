import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, Matrix4, Shape } from "three";
import type { Ring } from "../world/rings";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { facadeFrame, placedIn, quadsGeometry } from "./parts";
import type { FacadeFrame, PlanPoint } from "./parts";

export type FoldedPavilion = Readonly<{
  center: PlanPoint;
  corners: number;
  hub: Readonly<{ radius: number; top: number }>;
  ridge: Readonly<{ inner: number; outer: number }>;
  valley: number;
  reach: Readonly<{ ridge: number; valley: number; column: number }>;
  sill: number;
  foot: number;
  baseWindows: readonly number[];
}>;
type Corner = readonly [number, number, number];
type Quad = readonly [Corner, Corner, Corner, Corner];
type Spot = readonly [along: number, height: number];

const SLAB = 0.3;
const COLUMN = { width: 0.42, depth: 0.5 } as const;
const BAR = { thin: 0.08, thick: 0.16, front: 0.12 } as const;
const BASE_WINDOW = { shares: [0.22, 0.45, 0.68], width: 0.55, height: 1.15, belowSill: 1.9 } as const;

const stepOf = ({ corners }: FoldedPavilion): number => (2 * Math.PI) / corners;

export function roofEdgeAt(pavilion: FoldedPavilion, angle: number): number {
  const turns = angle / stepOf(pavilion);
  const fromRidge = 2 * Math.abs(turns - Math.round(turns));
  return pavilion.ridge.outer + (pavilion.valley - pavilion.ridge.outer) * fromRidge;
}

function pointAt({ center }: FoldedPavilion, angle: number, reach: number): PlanPoint {
  return { x: center.x + Math.sin(angle) * reach, z: center.z + Math.cos(angle) * reach };
}

const facetsOf = (pavilion: FoldedPavilion): number[] => Array.from({ length: pavilion.corners }, (_, index) => index * stepOf(pavilion));

export function pavilionRing(pavilion: FoldedPavilion): Ring {
  return facetsOf(pavilion).map((angle) => {
    const { x, z } = pointAt(pavilion, angle + stepOf(pavilion) / 2, pavilion.reach.column);
    return [x, z] as const;
  });
}

export function addFoldedPavilion(kit: Kit, pavilion: FoldedPavilion): void {
  addFoldedRoof(kit, pavilion);
  facetsOf(pavilion).forEach((angle, index) => {
    addColumn(kit, pavilion, angle + stepOf(pavilion) / 2);
    addFacet(kit, pavilion, { angle, hasBaseWindows: pavilion.baseWindows.includes(index) });
  });
}

function addFoldedRoof(kit: Kit, pavilion: FoldedPavilion): void {
  const { center, hub, ridge, valley, reach } = pavilion;
  const half = stepOf(pavilion) / 2;
  const at = (angle: number, distance: number, height: number): Corner => {
    const { x, z } = pointAt(pavilion, angle, distance);
    return [x, height, z];
  };
  const folds = facetsOf(pavilion).flatMap((angle) => [-half, half].map((side): Quad => [
    at(angle, hub.radius, ridge.inner), at(angle, reach.ridge, ridge.outer), at(angle + side, reach.valley, valley), at(angle + side, hub.radius, valley),
  ]));
  const lowered = ([x, y, z]: Corner): Corner => [x, y - SLAB, z];
  kit.add("lightMetal", quadsGeometry(folds));
  kit.add("concrete", quadsGeometry(folds.map(([a, b, c, d]): Quad => [lowered(a), lowered(b), lowered(c), lowered(d)])));
  kit.add("lightMetal", quadsGeometry(folds.map(([, tip, dip]): Quad => [tip, dip, lowered(dip), lowered(tip)])));
  const height = hub.top - valley + SLAB;
  kit.add("lightMetal", new CylinderGeometry(hub.radius, hub.radius, height, 40), new Matrix4().makeTranslation(center.x, hub.top - height / 2, center.z));
}

function addColumn(kit: Kit, pavilion: FoldedPavilion, angle: number): void {
  const { x, z } = pointAt(pavilion, angle, pavilion.reach.column);
  const top = pavilion.valley - SLAB / 2;
  const placement = new Matrix4().makeRotationY(angle).setPosition(x, (pavilion.foot + top) / 2, z);
  kit.add("precast", new BoxGeometry(COLUMN.width, top - pavilion.foot, COLUMN.depth), placement);
}

type Facet = Readonly<{ angle: number; hasBaseWindows: boolean }>;

function addFacet(kit: Kit, pavilion: FoldedPavilion, { angle, hasBaseWindows }: Facet): void {
  const { reach, ridge, hub, sill, foot, valley } = pavilion;
  const half = stepOf(pavilion) / 2;
  const frame = facadeFrame(pointAt(pavilion, angle + half, reach.column), pointAt(pavilion, angle - half, reach.column));
  const inset = reach.column * Math.cos(half);
  const peak = ridge.inner + ((ridge.outer - ridge.inner) * (inset - hub.radius)) / (reach.ridge - hub.radius) - SLAB;
  const eave = valley - SLAB;
  const { width } = frame;
  const middle = width / 2;
  const topAt = (along: number): number => peak + ((eave - peak) * Math.abs(along - middle)) / middle;
  addPlate(kit, frame, { material: "glass", outline: [[0, sill], [width, sill], [width, eave], [middle, peak], [0, eave]], depth: 0.05 });
  for (const share of [0.25, 0.5, 0.75]) {
    addBox(kit, frame, "steel", { x: width * share, bottom: sill, top: topAt(width * share), width: share === 0.5 ? BAR.thick : BAR.thin, back: 0, front: BAR.front });
  }
  for (const level of [sill + BAR.thin / 2, eave - BAR.thin]) addBox(kit, frame, "steel", { x: middle, bottom: level - BAR.thin / 2, top: level + BAR.thin / 2, width, back: 0, front: BAR.front });
  for (const end of [0, width]) addPlate(kit, frame, { material: "steel", outline: [[end, eave - BAR.thick], [middle, peak - BAR.thick], [middle, peak], [end, eave]], depth: BAR.front });
  addBox(kit, frame, "redBrick", { x: middle, bottom: foot, top: sill, width, back: -0.3, front: 0.02 });
  addBox(kit, frame, "lightMetal", { x: middle, bottom: sill - 0.1, top: sill, width, back: 0, front: 0.12 });
  if (!hasBaseWindows) return;
  for (const share of BASE_WINDOW.shares) {
    const bottom = sill - BASE_WINDOW.belowSill - BASE_WINDOW.height / 2;
    addBox(kit, frame, "curtainGlass", { x: width * share, bottom, top: bottom + BASE_WINDOW.height, width: BASE_WINDOW.width, back: 0, front: 0.04 });
  }
}

type Plate = Readonly<{ material: FacadeMaterial; outline: readonly Spot[]; depth: number }>;

export function addPlate(kit: Kit, frame: FacadeFrame, { material, outline, depth }: Plate): void {
  const [first = [0, 0], ...rest] = outline;
  const shape = rest.reduce((drawn, [along, height]) => drawn.lineTo(along, height), new Shape().moveTo(first[0], first[1]));
  kit.add(material, new ExtrudeGeometry(shape, { depth, bevelEnabled: false }), placedIn(frame, 0, 0, 0));
}

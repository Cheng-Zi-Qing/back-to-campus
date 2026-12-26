import { BoxGeometry, Matrix4, Vector3 } from "three";
import { requirePresent } from "../invariant";
import { addWall } from "./curvedBands";
import type { FacadeMaterial, Kit } from "./facade";
import { addBox } from "./facade";
import { addPlate } from "./foldedPavilion";
import { facadeFrame, quadsGeometry } from "./parts";
import type { FacadeFrame, PlanPoint } from "./parts";

export type GabledShed = Readonly<{
  corner: PlanPoint;
  along: PlanPoint;
  length: number;
  width: number;
  heights: Readonly<{ foot: number; base: number; band: number; eaves: number; ridge: number }>;
  vents: number;
  skin?: Readonly<{ base: FacadeMaterial; middle: FacadeMaterial; band: FacadeMaterial }>;
  columnSpacing?: number;
  seamSpacing?: number;
}>;
type Corner = readonly [number, number, number];

const PLAIN_SKIN = { base: "brownBrick", middle: "lightMetal", band: "panel" } as const;
const USUAL_COLUMN_SPACING = 6.2;
const EAVE_OUT = 0.3;
const ROOF_THICK = 0.25;
const COLUMN = { wide: 0.3, front: 0.12 } as const;
const SEAM = { wide: 0.03, front: 0.012 } as const;
const VENT = { length: 9, width: 6, rise: 0.9, depth: 3 } as const;

function planOf({ corner, along }: GabledShed, alongBy: number, acrossBy: number): PlanPoint {
  return { x: corner.x + along.x * alongBy - along.z * acrossBy, z: corner.z + along.z * alongBy + along.x * acrossBy };
}

export function shedCorners(shed: GabledShed): readonly PlanPoint[] {
  const { length, width } = shed;
  return [planOf(shed, 0, 0), planOf(shed, length, 0), planOf(shed, length, width), planOf(shed, 0, width)];
}

export function addGabledShed(kit: Kit, shed: GabledShed): void {
  const { heights: { foot, base, band, eaves }, skin = PLAIN_SKIN } = shed;
  const corners = shedCorners(shed);
  for (const [material, bottom, top] of [[skin.base, foot, base], [skin.middle, base, band], [skin.band, band, eaves]] as const) addWall(kit, { path: corners, closed: true, bottom, top, material });
  corners.forEach((from, index) => addColumns(kit, shed, { from, to: requirePresent(corners[(index + 1) % corners.length], "shed corner") }));
  corners.forEach((from, index) => addSeams(kit, shed, { from, to: requirePresent(corners[(index + 1) % corners.length], "shed corner") }));
  addRoof(kit, shed);
  addGableEnds(kit, shed, corners);
  addVents(kit, shed);
}

function addColumns(kit: Kit, { heights: { base, eaves }, columnSpacing = USUAL_COLUMN_SPACING }: GabledShed, { from, to }: Readonly<{ from: PlanPoint; to: PlanPoint }>): void {
  const frame = facadeFrame(from, to);
  const count = Math.round(frame.width / columnSpacing);
  for (let index = 0; index <= count; index++) addBox(kit, frame, "lightMetal", { x: (index * frame.width) / count, bottom: base, top: eaves, width: COLUMN.wide, back: 0, front: COLUMN.front });
}

function addSeams(kit: Kit, { heights: { base, band }, seamSpacing }: GabledShed, { from, to }: Readonly<{ from: PlanPoint; to: PlanPoint }>): void {
  if (seamSpacing === undefined) return;
  addPanelSeams(kit, facadeFrame(from, to), { bottom: base, top: band, spacing: seamSpacing });
}

export function addPanelSeams(kit: Kit, frame: FacadeFrame, { bottom, top, spacing }: Readonly<{ bottom: number; top: number; spacing: number }>): void {
  const count = Math.ceil(frame.width / spacing);
  for (let index = 1; index < count; index++) addBox(kit, frame, "fin", { x: index * spacing, bottom, top, width: SEAM.wide, back: 0, front: SEAM.front });
}

function addRoof(kit: Kit, shed: GabledShed): void {
  const { length, width, heights: { eaves, ridge } } = shed;
  const at = (along: number, across: number, y: number): Corner => {
    const { x, z } = planOf(shed, along, across);
    return [x, y, z];
  };
  const drop = eaves - ((ridge - eaves) * EAVE_OUT) / (width / 2);
  const [start, end] = [-EAVE_OUT, length + EAVE_OUT];
  const middle = width / 2;
  const slopes = [
    [at(start, -EAVE_OUT, drop), at(start, middle, ridge), at(end, middle, ridge), at(end, -EAVE_OUT, drop)],
    [at(end, width + EAVE_OUT, drop), at(end, middle, ridge), at(start, middle, ridge), at(start, width + EAVE_OUT, drop)],
  ] as const;
  kit.add("paleMetal", quadsGeometry(slopes.flatMap(thickSlope)));
}

const lowered = ([x, y, z]: Corner): Corner => [x, y - ROOF_THICK, z];

function thickSlope([a, b, c, d]: readonly [Corner, Corner, Corner, Corner]): readonly (readonly [Corner, Corner, Corner, Corner])[] {
  const edges = [[a, b], [c, d], [d, a]] as const;
  return [[a, b, c, d], [lowered(d), lowered(c), lowered(b), lowered(a)], ...edges.map(([from, to]) => [lowered(from), lowered(to), to, from] as const)];
}

function addGableEnds(kit: Kit, { width, heights: { eaves, ridge } }: GabledShed, corners: readonly PlanPoint[]): void {
  for (const [start, end] of [[1, 2], [3, 0]] as const) {
    const frame = facadeFrame(requirePresent(corners[start], "gable start"), requirePresent(corners[end], "gable end"));
    addPlate(kit, frame, { material: "lightMetal", outline: [[0, eaves], [width, eaves], [width / 2, ridge - 0.02]], depth: 0.04 });
  }
}

function addVents(kit: Kit, shed: GabledShed): void {
  const { length, width, along, vents, heights: { ridge } } = shed;
  const turn = new Matrix4().makeBasis(new Vector3(along.x, 0, along.z), new Vector3(0, 1, 0), new Vector3(-along.z, 0, along.x));
  for (let index = 0; index < vents; index++) {
    const { x, z } = planOf(shed, ((index + 0.5) * length) / vents, width / 2);
    kit.add("lightMetal", new BoxGeometry(VENT.length, VENT.depth, VENT.width), turn.clone().setPosition(x, ridge + VENT.rise - VENT.depth / 2, z));
  }
}

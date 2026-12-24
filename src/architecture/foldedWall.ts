import { ExtrudeGeometry, Shape } from "three";
import { requirePresent } from "../invariant";
import { addPlane } from "./curvedBands";
import { addBox } from "./facade";
import type { FacadeMaterial, Kit } from "./facade";
import { facadeFrame, placedIn } from "./parts";
import type { FacadeFrame, PlanPoint } from "./parts";

export type Rake = readonly (readonly [share: number, height: number])[];
export type RakedWall = Readonly<{ from: PlanPoint; to: PlanPoint; foot: number; tops: Rake; material: FacadeMaterial }>;
export type Fold = Readonly<{
  from: PlanPoint;
  to: PlanPoint;
  inner: PlanPoint;
  foot: number;
  roof: number;
  peak: number;
  valley: number;
  wall: FacadeMaterial;
  cover: FacadeMaterial;
  sill: number | null;
}>;
type Spot = readonly [along: number, height: number];

const THICK = 0.35;
const GLASS = { behind: 0.24, thick: 0.04 } as const;
const COPING = 0.55;
const POST = 0.28;
const MULLION = { spacing: 1.35, wide: 0.07, behind: 0.2, front: -0.08 } as const;
const CROSSBAR_SPACING = 2.1;

export function topAt(tops: Rake, share: number): number {
  const next = tops.findIndex(([at]) => at >= share);
  if (next <= 0) return requirePresent(tops.at(next === 0 ? 0 : -1), "rake end")[1];
  const [[before, low], [after, high]] = [requirePresent(tops[next - 1], "rake start"), requirePresent(tops[next], "rake end")];
  return low + ((high - low) * (share - before)) / (after - before);
}

type Slab = Readonly<{ outline: readonly Spot[]; back: number; front: number; material: FacadeMaterial }>;

function addSlab(kit: Kit, frame: FacadeFrame, { outline, back, front, material }: Slab): void {
  const [first = [0, 0], ...rest] = outline;
  const shape = rest.reduce((drawn, [along, height]) => drawn.lineTo(along, height), new Shape().moveTo(first[0], first[1]));
  kit.add(material, new ExtrudeGeometry(shape, { depth: front - back, bevelEnabled: false }), placedIn(frame, 0, 0, back));
}

const rakeSpots = (tops: Rake, width: number, lowered = 0): Spot[] => tops.map(([share, height]) => [width * (1 - share), height - lowered] as const);

export function addRakedWall(kit: Kit, { from, to, foot, tops, material }: RakedWall): void {
  const frame = facadeFrame(from, to);
  const { width } = frame;
  addSlab(kit, frame, { outline: [[0, foot], [width, foot], ...rakeSpots(tops, width)], back: -THICK, front: 0, material });
}

export function addGlazedRake(kit: Kit, { from, to, foot, tops, material, sill }: RakedWall & Readonly<{ sill: number }>): void {
  const frame = facadeFrame(from, to);
  const { width } = frame;
  const under = rakeSpots(tops, width, COPING);
  addSlab(kit, frame, { outline: [[0, foot], [width, foot], [width, sill], [0, sill]], back: -THICK, front: 0, material });
  addSlab(kit, frame, { outline: [...rakeSpots(tops, width), ...[...under].reverse()], back: -THICK, front: 0, material });
  addSlab(kit, frame, { outline: [[0, sill], [width, sill], ...under], back: -GLASS.behind - GLASS.thick, front: -GLASS.behind, material: "glass" });
  for (const x of [POST / 2, width - POST / 2]) addBox(kit, frame, material, { x, bottom: sill, top: topAt(tops, 1 - x / width) - COPING, width: POST, back: -THICK, front: 0 });
  addMullions(kit, frame, { tops, sill });
}

function addMullions(kit: Kit, frame: FacadeFrame, { tops, sill }: Readonly<{ tops: Rake; sill: number }>): void {
  const { width } = frame;
  const bays = Math.max(2, 2 * Math.round(width / MULLION.spacing / 2));
  for (let bay = 1; bay < bays; bay++) {
    addBox(kit, frame, "bronze", { x: (width * bay) / bays, bottom: sill, top: topAt(tops, 1 - bay / bays) - COPING, width: MULLION.wide, back: -MULLION.behind - 0.05, front: MULLION.front });
  }
  const lowest = Math.min(...tops.map(([, height]) => height)) - COPING;
  for (let level = sill + CROSSBAR_SPACING; level < lowest; level += CROSSBAR_SPACING) {
    addBox(kit, frame, "bronze", { x: width / 2, bottom: level - MULLION.wide / 2, top: level + MULLION.wide / 2, width, back: -MULLION.behind - 0.05, front: MULLION.front });
  }
}

export function addFold(kit: Kit, { from, to, inner, foot, roof, peak, valley, wall, cover, sill }: Fold): void {
  const tops: Rake = [[0, peak], [0.5, valley], [1, peak]];
  if (sill === null) addRakedWall(kit, { from, to, foot, tops, material: wall });
  else addGlazedRake(kit, { from, to, foot, tops, material: wall, sill });
  addFoldCover(kit, { ends: [from, to], dip: { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 }, inner, peak, valley, material: cover });
  if (peak - roof < THICK) return;
  for (const [start, end] of [[to, inner], [inner, from]] as const) addRakedWall(kit, { from: start, to: end, foot: roof, tops: [[0, peak], [1, peak]], material: wall });
}

export type FoldCover = Readonly<{ ends: readonly [PlanPoint, PlanPoint]; dip: PlanPoint; inner: PlanPoint; peak: number; valley: number; material: FacadeMaterial }>;

export function addFoldCover(kit: Kit, { ends: [from, to], dip, inner, peak, valley, material }: FoldCover): void {
  for (const end of [from, to]) {
    addPlane(kit, { outline: [end, dip, inner], height: (spot) => (spot === dip ? valley : peak), material, facing: "up" });
  }
}

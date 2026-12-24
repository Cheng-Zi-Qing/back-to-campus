import type { BufferGeometry } from "three";
import { addPlane, addRoundColumns } from "../../../src/architecture/curvedBands";
import { addBox, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { setBack } from "../../../src/architecture/glazedWall";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, cornersOf } from "../../../src/architecture/parapetBlock";
import { facadeFrame } from "../../../src/architecture/parts";
import type { PlanPoint, ProfilePoint } from "../../../src/architecture/parts";
import { addProjectingBox } from "../../../src/architecture/projectingBox";
import { addStripedRibbonWalls } from "../../../src/architecture/stripedRibbonWalls";
import { addFlatTop } from "../../../src/architecture/windowedBlock";
import { requirePresent } from "../../../src/invariant";
import type { Ring } from "../../../src/world/rings";
import { addEntrances, entranceWalls } from "./ecksteinEntrances";
import { END_BAY, END_VAULT_TOP, ENDS, FOOT, LOW_TIER, LOW_TIER_TOP, MAIN, MAIN_TOP, PENTHOUSE, PENTHOUSE_TOP, SITE, STACKS, TOWER, TOWER_TOP, UPPER_TIER, UPPER_TIER_TOP, VAULT } from "./ecksteinPlan";

export const ECKSTEIN_IDS = [155058658, 968278397] as const;
const BLOCK = "scoredBlock";
const BRICK = "brick";
const RED = "rosePanel";
const FRAME = "lightMetal";

const ringThrough = (outline: readonly PlanPoint[]): Ring => outline.map(({ x, z }) => [x, z] as const);
export const ecksteinWalls: readonly Ring[] = [ringOf(MAIN), ringThrough(LOW_TIER), ...entranceWalls].map(SITE.ringAt);

export function buildEckstein(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  const everySide = [0, 1, 2, 3];
  addStripedWalls(kit, { outline: cornersOf(MAIN), edges: everySide, sills: UPPER_SILLS, top: MAIN_TOP });
  addStripedWalls(kit, { outline: LOW_TIER, edges: LOW_TIER.map((_, edge) => edge), sills: LOWER_SILLS, top: LOW_TIER_TOP });
  addRoof(kit);
  for (const end of ENDS) {
    const bay = end.plot(END_BAY);
    addStripedWalls(kit, { outline: cornersOf(bay), edges: everySide, sills: UPPER_SILLS, top: MAIN_TOP });
    addVault(kit, { plot: bay, side: end.outward, top: END_VAULT_TOP });
    addTier(kit, end.ring(UPPER_TIER));
    addParapetBlock(kit, { plot: end.plot(TOWER), foot: MAIN_TOP - 1, top: TOWER_TOP, drop: 0.7, wall: BLOCK, coping: FRAME });
  }
  addEntrances(kit);
  return SITE.place(kit.build());
}

const UPPER_SILLS = [7.4, 11.85, 16.3, 20.75, 25.2] as const;
const LOWER_SILLS = [7.4, 11.85] as const;
type StripedWalls = Readonly<{ outline: readonly PlanPoint[]; edges: readonly number[]; sills: readonly number[]; top: number }>;
const addStripedWalls = (kit: Kit, walls: StripedWalls): void =>
  addStripedRibbonWalls(kit, { ...walls, windowHeight: 1.35, bottom: FOOT, wall: BLOCK, stripe: BRICK, trim: FRAME, hasCrown: walls.top === LOW_TIER_TOP });

function addTier(kit: Kit, outline: readonly PlanPoint[]): void {
  outline.forEach((from, index) => {
    const frame = facadeFrame(from, requirePresent(outline[(index + 1) % outline.length], "next corner"));
    addBox(kit, frame, BLOCK, { x: frame.width / 2, bottom: LOW_TIER_TOP - 1, top: UPPER_TIER_TOP, width: frame.width, back: -0.3, front: 0 });
  });
  addPlane(kit, { outline, height: UPPER_TIER_TOP - 0.6, material: "roof", facing: "up" });
  addFlatTop(kit, { outline, top: UPPER_TIER_TOP + 0.02, drop: 0.6, wall: BLOCK, trim: FRAME });
}

const VAULT_STEPS = 10;
const quarterArc = (depth: number, top: number): readonly ProfilePoint[] => [
  { out: 0, y: MAIN_TOP },
  ...Array.from({ length: VAULT_STEPS + 1 }, (_, step) => {
    const angle = (step / VAULT_STEPS) * (Math.PI / 2);
    return { out: depth * Math.cos(angle), y: MAIN_TOP + (top - MAIN_TOP) * Math.sin(angle) };
  }),
];

function addVault(kit: Kit, { plot, side, top }: Readonly<{ plot: Plot; side: Side; top: number }>): void {
  const frame = frameOf(plot, side);
  const depth = side === "north" ? plot.z[1] - plot.z[0] : plot.x[1] - plot.x[0];
  addProjectingBox(kit, setBack(frame, depth), { x: frame.width / 2, width: frame.width - 0.6, profile: quarterArc(depth - 0.4, top), material: RED });
}

function addRoof(kit: Kit): void {
  addParapetBlock(kit, { plot: PENTHOUSE, foot: MAIN_TOP - 1, top: PENTHOUSE_TOP, drop: 0.15, wall: BLOCK, coping: FRAME });
  addVault(kit, { plot: VAULT, side: "north", top: PENTHOUSE_TOP });
  addRoundColumns(kit, { spots: STACKS, radius: 0.85, bottom: PENTHOUSE_TOP - 0.4, top: 38.7, material: RED });
}

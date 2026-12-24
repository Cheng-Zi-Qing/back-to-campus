import { BoxGeometry, Matrix4 } from "three";
import type { BufferGeometry } from "three";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import type { PlanPoint } from "../../../src/architecture/parts";
import { addHippedQuad, addPointedRoof } from "../../../src/architecture/pitchedRoof";
import { requirePresent } from "../../../src/invariant";
import type { Ring } from "../../../src/world/rings";

type Corners = readonly [PlanPoint, PlanPoint, PlanPoint, PlanPoint];
type Lantern = Readonly<{ x: number; z: number; size: readonly [number, number]; top: number }>;
type Apse = Readonly<{ x: number; z: number; radius: number; peak: number }>;
type HallRoof = Readonly<{ wings: readonly Corners[]; pitch: number; material: FacadeMaterial; apse?: Apse; lanterns: readonly Lantern[] }>;

export const MACLEAN_ID = 102239314;
export const JESSUP_ID = 102239316;
export const MACBRIDE_ID = 102239322;
export const SCHAEFFER_ID = 180648307;

const GUTTER = 16.1;
const LANTERN_FOOT = 15.8;
const LANTERN_CAP = 0.7;
const APSE_SIDES = 28;

const wing = (northWest: readonly [number, number], northEast: readonly [number, number], southEast: readonly [number, number], southWest: readonly [number, number]): Corners => {
  const [a, b, c, d] = [northWest, northEast, southEast, southWest].map(([x, z]) => ({ x, z })) as [PlanPoint, PlanPoint, PlanPoint, PlanPoint];
  return [a, b, c, d];
};

const JESSUP_WALLS = wing([-39.25, -98.9], [-18.6, -98.75], [-19.24, -31], [-39.9, -31.15]);
export const JESSUP_RING: Ring = JESSUP_WALLS.map(({ x, z }) => [x, z] as const);

export const HALL_ROOFS: ReadonlyMap<number, HallRoof> = new Map<number, HallRoof>([
  [JESSUP_ID, {
    pitch: 0.23, material: "lightMetal",
    wings: [wing([-38.75, -98.4], [-19.1, -98.25], [-19.74, -31.5], [-39.4, -31.65])],
    lanterns: [{ x: -30.7, z: -82.6, size: [4.6, 4], top: 19.5 }, { x: -24.4, z: -52, size: [4.2, 4], top: 19.8 }, { x: -30.2, z: -47.6, size: [4.2, 3.2], top: 19.6 }],
  }],
  [MACLEAN_ID, {
    pitch: 0.22, material: "paleMetal",
    wings: [wing([-42.8, 31.21], [-22.55, 31.39], [-23.13, 98.5], [-43.38, 98.32])],
    lanterns: [{ x: -32.9, z: 45, size: [4.6, 8.6], top: 18.5 }, { x: -33.7, z: 79.8, size: [3, 5], top: 20.2 }],
  }],
  [MACBRIDE_ID, {
    pitch: 0.42, material: "darkRoof",
    wings: [
      wing([22.49, -98.78], [58.8, -98.35], [58.61, -83.42], [22.31, -83.54]),
      wing([21.74, -48.64], [58.22, -48.27], [58.03, -33.02], [21.56, -33.45]),
      wing([31.1, -98.7], [49.9, -98.45], [49.52, -33.1], [30, -33.35]),
    ],
    apse: { x: 30.4, z: -66, radius: 8.3, peak: 18.7 },
    lanterns: [{ x: 40.5, z: -87.6, size: [3.6, 4], top: 20.9 }, { x: 40.4, z: -45.6, size: [4, 5], top: 20.9 }, { x: 31.6, z: -66.4, size: [2.6, 2.6], top: 20.2 }],
  }],
  [SCHAEFFER_ID, {
    pitch: 0.17, material: "paleMetal",
    wings: [
      wing([20.97, 33.39], [57.25, 33.76], [57.08, 50.17], [20.79, 50.13]),
      wing([20.83, 81.11], [57.27, 81.44], [57.1, 97.74], [20.66, 97.37]),
      wing([30.4, 33.5], [47.7, 33.65], [47.4, 97.65], [29.8, 97.5]),
    ],
    apse: { x: 29.6, z: 65.7, radius: 8, peak: 16.95 },
    lanterns: [{ x: 34.2, z: 46.4, size: [4.6, 5.4], top: 19 }, { x: 39.6, z: 41.2, size: [2.8, 2.6], top: 18.3 }, { x: 38.6, z: 64.8, size: [2.8, 2.8], top: 18.3 }, { x: 34, z: 83.6, size: [4.2, 5], top: 19 }, { x: 43.6, z: 84, size: [4.2, 4.6], top: 19 }],
  }],
]);

export function buildHallRoofs(buildingId: number): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const { wings, pitch, material, apse, lanterns } = requirePresent(HALL_ROOFS.get(buildingId), "hall roof");
  const kit = createMeshKit<FacadeMaterial>();
  for (const corners of wings) addHippedQuad(kit, { corners, eaves: GUTTER, pitch, material });
  if (apse !== undefined) addPointedRoof(kit, { corners: circleOf(apse), eaves: GUTTER, peak: apse.peak, material });
  for (const lantern of lanterns) addLantern(kit, lantern);
  return kit.build();
}

const circleOf = ({ x, z, radius }: Apse): PlanPoint[] =>
  Array.from({ length: APSE_SIDES }, (_, index) => {
    const angle = (index / APSE_SIDES) * Math.PI * 2;
    return { x: x + Math.cos(angle) * radius, z: z + Math.sin(angle) * radius };
  });

function addLantern(kit: Kit, { x, z, size: [width, depth], top }: Lantern): void {
  const eaves = top - LANTERN_CAP;
  kit.add("copper", new BoxGeometry(width, eaves - LANTERN_FOOT, depth), new Matrix4().makeTranslation(x, (eaves + LANTERN_FOOT) / 2, z));
  const [halfWidth, halfDepth] = [width / 2 + 0.15, depth / 2 + 0.15];
  addPointedRoof(kit, { corners: [{ x: x - halfWidth, z: z - halfDepth }, { x: x + halfWidth, z: z - halfDepth }, { x: x + halfWidth, z: z + halfDepth }, { x: x - halfWidth, z: z + halfDepth }], eaves, peak: top, material: "copper" });
}

import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import type { PlanPoint } from "./parts";

export type Parts = ReadonlyMap<string, BufferGeometry>;
export type OpeningSpot = PlanPoint & Readonly<{ inward: readonly [number, number]; floor: number }>;
export type Probe = Readonly<{ depth: number; width: number; headroom: number; material: string | null; dock?: number }>;

const START_OUTSIDE = 1.2;
const CHEST_HEIGHT = 1.2;
const FARTHEST = 16;
const SAME_PLACE = 3;
const AROUND = FARTHEST + SAME_PLACE;
const INSIDE = 0.4;
const WALL_LINE_MISSES = 1.5;
const TRUCK_BED = { lowest: 0.6, highest: 1.9, above: 2.2 } as const;
const SURFACE = new MeshBasicMaterial({ side: DoubleSide });

export function createOpeningProbe(parts: Parts): (spot: OpeningSpot) => Probe {
  let near: Readonly<{ center: PlanPoint; meshes: readonly Mesh[] }> | undefined;
  const meshesAround = ({ x, z }: PlanPoint): readonly Mesh[] => {
    if (near === undefined || Math.hypot(near.center.x - x, near.center.z - z) > SAME_PLACE) near = { center: { x, z }, meshes: [...parts].flatMap(([material, geometry]) => meshAround({ x, z }, material, geometry) ?? []) };
    return near.meshes;
  };
  return ({ x, z, inward: [inX, inZ], floor }) => {
    const meshes = meshesAround({ x, z });
    const firstHit = (from: Vector3, direction: Vector3): Readonly<{ distance: number; material: string | null }> => {
      const [hit] = new Raycaster(from, direction.clone().normalize(), 0, FARTHEST).intersectObjects([...meshes], false);
      return { distance: hit?.distance ?? Number.POSITIVE_INFINITY, material: hit?.object.name ?? null };
    };
    const into = new Vector3(inX, 0, inZ);
    const roomOverDock = (): number => {
      const over = new Vector3(x + inX * INSIDE, floor + TRUCK_BED.above, z + inZ * INSIDE);
      const edge = TRUCK_BED.above - firstHit(over, new Vector3(0, -1, 0)).distance;
      const isCovered = Number.isFinite(firstHit(over, new Vector3(0, 1, 0)).distance);
      if (!isCovered || edge < TRUCK_BED.lowest || edge > TRUCK_BED.highest) return 0;
      const outside = new Vector3(x - inX * START_OUTSIDE, floor + TRUCK_BED.above, z - inZ * START_OUTSIDE);
      return Math.max(0, firstHit(outside, into).distance - START_OUTSIDE);
    };
    const middle = firstHit(new Vector3(x - inX * START_OUTSIDE, floor + CHEST_HEIGHT, z - inZ * START_OUTSIDE), into);
    const depth = middle.distance - START_OUTSIDE;
    if (depth <= INSIDE) return { depth, width: 0, headroom: 0, material: middle.material, dock: roomOverDock() };
    const roomAt = (behind: number): Pick<Probe, "width" | "headroom"> => {
      const inside = new Vector3(x + inX * behind, floor + CHEST_HEIGHT, z + inZ * behind);
      const width = [new Vector3(inZ, 0, -inX), new Vector3(-inZ, 0, inX)].reduce((total, side) => total + firstHit(inside, side).distance, 0);
      return { width, headroom: CHEST_HEIGHT + firstHit(inside, new Vector3(0, 1, 0)).distance };
    };
    const atLine = roomAt(INSIDE);
    const isOpenSky = [depth, atLine.width, atLine.headroom].every((size) => !Number.isFinite(size));
    return { depth, ...(isOpenSky ? roomAt(INSIDE + WALL_LINE_MISSES) : atLine), material: middle.material };
  };
}

function meshAround({ x, z }: PlanPoint, material: string, geometry: BufferGeometry): Mesh | undefined {
  const position = geometry.getAttribute("position");
  const index = geometry.getIndex();
  const count = index?.count ?? position.count;
  const kept: number[] = [];
  for (let corner = 0; corner + 2 < count; corner += 3) {
    const triangle = [0, 1, 2].map((step) => index?.getX(corner + step) ?? corner + step);
    if (isAway(triangle.map((vertex) => position.getX(vertex) - x)) || isAway(triangle.map((vertex) => position.getZ(vertex) - z))) continue;
    for (const vertex of triangle) kept.push(position.getX(vertex), position.getY(vertex), position.getZ(vertex));
  }
  if (kept.length === 0) return undefined;
  return Object.assign(new Mesh(new BufferGeometry().setAttribute("position", new Float32BufferAttribute(kept, 3)), SURFACE), { name: material });
}

const isAway = (offsets: readonly number[]): boolean => Math.min(...offsets) > AROUND || Math.max(...offsets) < -AROUND;

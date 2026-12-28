import { Ray, Vector3 } from "three";
import type { BufferGeometry } from "three";

export type SidedPart = Readonly<{ material: string; geometry: BufferGeometry; isOneSided: boolean }>;
export type Spot = Readonly<{ x: number; y: number; z: number }>;
export type OpenRoof = Spot & Readonly<{ material: string; from: Spot; looks: number }>;
type Face = Readonly<{ corners: readonly [Vector3, Vector3, Vector3]; low: Vector3; high: Vector3; material: string; isOneSided: boolean }>;

const EYES = 1.6;
const STEP = 2;
const SLANTS = [90, 65, 45, 30] as const;
const TURNS = 12;
const REACH = 70;
const SAME_ROOF = 1;
const FLATTEST_ROOF = 0.3;

const directions: readonly Vector3[] = SLANTS.flatMap((slant) => Array.from({ length: slant === 90 ? 1 : TURNS }, (_, turn) => {
  const [up, around] = [(slant * Math.PI) / 180, (turn / TURNS) * 2 * Math.PI];
  return new Vector3(Math.cos(up) * Math.cos(around), Math.sin(up), Math.cos(up) * Math.sin(around));
}));

export function spotsAlong(path: readonly Spot[]): readonly Spot[] {
  return path.flatMap((to, index) => {
    const from = path[index - 1];
    if (from === undefined) return [{ ...to, y: to.y + EYES }];
    const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / STEP));
    return Array.from({ length: steps }, (_, step) => (step + 1) / steps).map((share) => ({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share + EYES, z: from.z + (to.z - from.z) * share }));
  });
}

export function openRoofs(parts: readonly SidedPart[], spots: readonly Spot[]): readonly OpenRoof[] {
  const faces = parts.flatMap(facesOf);
  const roofs = faces.filter(({ corners, isOneSided }) => isOneSided && upwardOf(corners) > FLATTEST_ROOF);
  const found = new Map<string, OpenRoof>();
  for (const from of spots) {
    const eye = new Vector3(from.x, from.y, from.z);
    const near = faces.filter((face) => isWithinReach(face, eye));
    const above = roofs.filter((face) => isWithinReach(face, eye));
    for (const direction of directions) {
      const ray = new Ray(eye, direction);
      const seenThrough = nearestBehind(ray, above);
      if (seenThrough === undefined || near.some((face) => shows(face, ray))) continue;
      const { material, at } = seenThrough;
      const key = `${material} ${Math.round(at.y / SAME_ROOF)}`;
      const known = found.get(key);
      found.set(key, { ...(known ?? { material, x: at.x, y: at.y, z: at.z, from }), looks: (known?.looks ?? 0) + 1 });
    }
  }
  return [...found.values()].toSorted((one, other) => other.looks - one.looks);
}

function facesOf({ material, geometry, isOneSided }: SidedPart): readonly Face[] {
  const position = geometry.getAttribute("position");
  const { index } = geometry;
  const vertexAt = (order: number): Vector3 => new Vector3().fromBufferAttribute(position, index === null ? order : index.getX(order));
  return Array.from({ length: Math.floor((index?.count ?? position.count) / 3) }, (_, face) => {
    const corners = [vertexAt(face * 3), vertexAt(face * 3 + 1), vertexAt(face * 3 + 2)] as const;
    return { corners, low: corners[0].clone().min(corners[1]).min(corners[2]), high: corners[0].clone().max(corners[1]).max(corners[2]), material, isOneSided };
  });
}

function upwardOf([a, b, c]: Face["corners"]): number {
  return b.clone().sub(a).cross(c.clone().sub(a)).normalize().y;
}

function isWithinReach({ low, high }: Face, eye: Vector3): boolean {
  return high.y > eye.y && low.x < eye.x + REACH && high.x > eye.x - REACH && low.z < eye.z + REACH && high.z > eye.z - REACH;
}

function nearestBehind(ray: Ray, roofs: readonly Face[]): Readonly<{ material: string; at: Vector3 }> | undefined {
  const hits = roofs.flatMap(({ corners: [a, b, c], material }) => {
    const at = ray.intersectTriangle(a, c, b, true, new Vector3());
    return at === null ? [] : [{ material, at }];
  });
  return hits.toSorted((one, other) => one.at.distanceTo(ray.origin) - other.at.distanceTo(ray.origin))[0];
}

const shows = ({ corners: [a, b, c], isOneSided }: Face, ray: Ray): boolean => ray.intersectTriangle(a, b, c, isOneSided, new Vector3()) !== null;

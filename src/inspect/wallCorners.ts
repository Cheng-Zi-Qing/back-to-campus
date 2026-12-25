import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Triangle, Vector3 } from "three";
import type { BufferGeometry } from "three";
import type { GroundHeight } from "../world/buildings/massing";

type Piece = Readonly<{ name: string; geometry: BufferGeometry }>;
type WallEnd = Readonly<{ middle: Vector3; outward: Vector3; half: number; top: number; bottom: number }>;
export type OpenCorner = Readonly<{ x: number; z: number; piece: string }>;

const MASONRY = /brick|stone|concrete|precast/i;
const THICK = { least: 0.2, most: 1 } as const;
const LEAST_HEIGHT = 0.4;
const TALLEST_WALL = 2.6;
const SAME_SPOT = 0.06;
const TURNED = Math.cos(Math.PI / 12);
const OPPOSITE = -Math.cos(Math.PI / 12);
const UPRIGHT = 0.02;
const PROBE = { above: 0.5, inside: 0.6 } as const;

export function openCorners(pieces: readonly Piece[], groundAt: GroundHeight): OpenCorner[] {
  const masonry = pieces.filter(({ name }) => MASONRY.test(name.split("#")[0] ?? name));
  const meshes = masonry.map(({ geometry }) => new Mesh(geometry, new MeshBasicMaterial({ side: DoubleSide })));
  return masonry.flatMap(({ name, geometry }) => {
    const ends = wallEnds(geometry).filter(({ middle, top }) => top > groundAt(middle.x, middle.z) + LEAST_HEIGHT / 2 && top < groundAt(middle.x, middle.z) + TALLEST_WALL);
    return ends.flatMap((end, index) => ends.slice(index + 1).filter((other) => isTurn(end, other)).flatMap((other) => {
      const corner = outerCorner(end, other);
      return isCovered(corner, meshes) ? [] : [{ x: corner.x, z: corner.z, piece: name }];
    }));
  });
}

function isTurn(end: WallEnd, other: WallEnd): boolean {
  const facing = end.outward.dot(other.outward);
  return Math.hypot(end.middle.x - other.middle.x, end.middle.z - other.middle.z) < SAME_SPOT && facing < TURNED && facing > OPPOSITE && Math.min(end.top, other.top) > Math.max(end.bottom, other.bottom);
}

function outerCorner(end: WallEnd, other: WallEnd): Vector3 {
  const bisector = end.outward.clone().add(other.outward).normalize();
  const reach = Math.min(end.half, other.half) * PROBE.inside;
  return end.middle.clone().addScaledVector(bisector, reach).setY(Math.min(end.top, other.top) + PROBE.above);
}

function isCovered(corner: Vector3, meshes: readonly Mesh[]): boolean {
  return new Raycaster(corner, new Vector3(0, -1, 0), 0, PROBE.above + LEAST_HEIGHT / 2).intersectObjects([...meshes], false).length > 0;
}

function wallEnds(geometry: BufferGeometry): WallEnd[] {
  const position = geometry.getAttribute("position");
  const faces = new Map<string, readonly Vector3[]>();
  for (let start = 0; start + 2 < position.count; start += 3) {
    const corners = [0, 1, 2].map((step) => new Vector3().fromBufferAttribute(position, start + step)) as [Vector3, Vector3, Vector3];
    const normal = new Triangle(...corners).getNormal(new Vector3());
    if (Math.abs(normal.y) > UPRIGHT) continue;
    const plan = [...new Set(corners.map(({ x, z }) => `${x.toFixed(2)},${z.toFixed(2)}`))].sort();
    if (plan.length !== 2) continue;
    const key = `${plan.join("|")}|${normal.x.toFixed(1)},${normal.z.toFixed(1)}`;
    faces.set(key, [...(faces.get(key) ?? []), ...corners]);
  }
  return [...faces.values()].flatMap((corners) => endOf(corners));
}

function endOf(corners: readonly Vector3[]): WallEnd[] {
  const [first, second, third] = corners;
  if (first === undefined || second === undefined || third === undefined) return [];
  const far = corners.reduce((most, corner) => (Math.hypot(corner.x - first.x, corner.z - first.z) > Math.hypot(most.x - first.x, most.z - first.z) ? corner : most), first);
  const thick = Math.hypot(far.x - first.x, far.z - first.z);
  const [bottom, top] = [Math.min(...corners.map(({ y }) => y)), Math.max(...corners.map(({ y }) => y))];
  if (thick < THICK.least || thick > THICK.most || top - bottom < LEAST_HEIGHT) return [];
  return [{ middle: first.clone().add(far).multiplyScalar(0.5), outward: new Triangle(first, second, third).getNormal(new Vector3()), half: thick / 2, bottom, top }];
}

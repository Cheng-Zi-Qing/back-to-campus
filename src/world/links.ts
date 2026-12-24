import type { Building, MapSummary } from "./mapPackage";
import { isInsideRing, reachOf, touches } from "./rings";
import type { Ring } from "./rings";

export type LinkSpot = Readonly<{ x: number; z: number }>;
export type LinkBuilding = Pick<Building, "id" | "name"> & Readonly<{ ring: Ring }>;
export type LinkLine = Pick<MapSummary["lines"][number], "kind" | "bridge" | "tunnel" | "width"> & Readonly<{ surface: string | null; points: Ring }>;
type Vertex = Ring[number];
type WallEnd = LinkSpot & Readonly<{ building: LinkBuilding }>;
type Crossed = Readonly<{ building: LinkBuilding; meters: number; line: LinkLine }>;

const WALKED: ReadonlySet<string> = new Set(["footway", "path", "steps", "pedestrian", "cycleway"]);
const AT_WALL = 1.5;
const SAME_DOOR = 5;
const NEAR_PATH = 9;
const SAME_SPOT = 0.6;
const STEP_ON = 6;
const DEEP_INSIDE = 3;
const SAMPLE = 0.5;
const BESIDE = 12;

const isGrounded = ({ bridge, tunnel }: LinkLine): boolean => !bridge && !tunnel;
const apart = (a: LinkSpot, b: LinkSpot): number => Math.hypot(a.x - b.x, a.z - b.z);
const spotOf = ([x, z]: Vertex): LinkSpot => ({ x, z });

function distanceTo([ax, az]: Vertex, [bx, bz]: Vertex, { x, z }: LinkSpot): number {
  const [alongX, alongZ] = [bx - ax, bz - az];
  const share = Math.min(1, Math.max(0, ((x - ax) * alongX + (z - az) * alongZ) / (alongX ** 2 + alongZ ** 2 || 1)));
  return Math.hypot(x - ax - alongX * share, z - az - alongZ * share);
}

const toWall = (ring: Ring, spot: LinkSpot): number => Math.min(...ring.map((to, index) => distanceTo(ring.at(index - 1) ?? to, to, spot)));
const toLine = ({ points }: LinkLine, spot: LinkSpot): number => Math.min(...points.map((to, index) => distanceTo(points[index - 1] ?? to, to, spot)));

export function pathsIntoWalls(lines: readonly LinkLine[], buildings: readonly LinkBuilding[], doors: readonly LinkSpot[]): WallEnd[] {
  const walked = lines.filter((line) => isGrounded(line) && WALKED.has(line.kind));
  const goesOn = (end: LinkSpot, own: LinkLine): boolean => lines.some((other) => other !== own && touches(reachOf(other.points), reachOf([[end.x, end.z]], SAME_SPOT)) && toLine(other, end) < SAME_SPOT);
  return walked.flatMap((line) => [line.points[0], line.points.at(-1)].flatMap((vertex) => {
    if (vertex === undefined) return [];
    const end = spotOf(vertex);
    const building = buildings.find(({ ring }) => touches(reachOf(ring), reachOf([vertex], AT_WALL)) && toWall(ring, end) < AT_WALL);
    return building === undefined || goesOn(end, line) || doors.some((door) => apart(door, end) < SAME_DOOR) ? [] : [{ ...end, building }];
  }));
}

export function pathsThroughBuildings(lines: readonly LinkLine[], buildings: readonly LinkBuilding[]): Crossed[] {
  return lines.filter(isGrounded).flatMap((line) => buildings
    .filter(({ ring }) => touches(reachOf(ring), reachOf(line.points)))
    .map((building) => ({ building, line, meters: lengthInside(line.points, building.ring) }))
    .filter(({ meters }) => meters > DEEP_INSIDE));
}

function lengthInside(points: Ring, ring: Ring): number {
  return points.slice(1).reduce((total, [toX, toZ], index) => {
    const [fromX, fromZ] = points[index] ?? [toX, toZ];
    const count = Math.max(1, Math.ceil(Math.hypot(toX - fromX, toZ - fromZ) / SAMPLE));
    const inside = Array.from({ length: count }, (_, step) => (step + 0.5) / count).filter((share) => isInsideRing(ring, fromX + (toX - fromX) * share, fromZ + (toZ - fromZ) * share));
    return total + (inside.length / count) * Math.hypot(toX - fromX, toZ - fromZ);
  }, 0);
}

export const doorsOffThePaths = (doors: readonly LinkSpot[], lines: readonly LinkLine[]): LinkSpot[] =>
  doors.filter((door) => !lines.some((line) => isGrounded(line) && toLine(line, door) < NEAR_PATH));

export const entrancesWithoutDoor = <Entrance extends LinkSpot>(entrances: readonly Entrance[], doors: readonly LinkSpot[]): Entrance[] =>
  entrances.filter((entrance) => !doors.some((door) => apart(door, entrance) < SAME_DOOR));

export function linesBetween([first, second]: readonly [LinkBuilding, LinkBuilding], lines: readonly LinkLine[]): (LinkLine & Readonly<{ isSurfaceKnown: boolean }>)[] {
  const gap = Math.min(...first.ring.map((vertex) => toWall(second.ring, spotOf(vertex))), ...second.ring.map((vertex) => toWall(first.ring, spotOf(vertex))));
  const isBetween = (spot: LinkSpot): boolean => toWall(first.ring, spot) + toWall(second.ring, spot) < gap + BESIDE;
  return lines.filter(({ points }) => sampled(points).some(isBetween)).map((line) => ({ ...line, isSurfaceKnown: line.surface !== null }));
}

const sampled = (points: Ring): LinkSpot[] => points.slice(1).flatMap(([toX, toZ], index) => {
  const [fromX, fromZ] = points[index] ?? [toX, toZ];
  const count = Math.max(1, Math.ceil(Math.hypot(toX - fromX, toZ - fromZ)));
  return Array.from({ length: count + 1 }, (_, step) => ({ x: fromX + ((toX - fromX) * step) / count, z: fromZ + ((toZ - fromZ) * step) / count }));
});

type Node = LinkSpot & Readonly<{ key: string }>;
const nodeOf = ([x, z]: Vertex): Node => ({ x, z, key: `${x},${z}` });

export function routeBetween(from: LinkSpot, to: LinkSpot, lines: readonly LinkLine[]): number | null {
  const roads = new Map<string, Node[]>();
  const nodes = new Map<string, Node>();
  for (const { points } of lines) {
    points.forEach((vertex, index) => {
      const node = nodeOf(vertex);
      nodes.set(node.key, node);
      const next = points[index + 1];
      if (next === undefined) return;
      const other = nodeOf(next);
      roads.set(node.key, [...(roads.get(node.key) ?? []), other]);
      roads.set(other.key, [...(roads.get(other.key) ?? []), node]);
    });
  }
  const best = new Map([...nodes.values()].map((node) => [node.key, apart(node, from) < STEP_ON ? apart(node, from) : Number.POSITIVE_INFINITY]));
  const open = new Set([...best].filter(([, meters]) => Number.isFinite(meters)).map(([key]) => key));
  while (open.size > 0) {
    const key = [...open].reduce((nearest, other) => ((best.get(other) ?? 0) < (best.get(nearest) ?? 0) ? other : nearest));
    open.delete(key);
    const here = nodes.get(key);
    for (const next of roads.get(key) ?? []) {
      const meters = (best.get(key) ?? 0) + (here === undefined ? 0 : apart(here, next));
      if (meters >= (best.get(next.key) ?? Number.POSITIVE_INFINITY)) continue;
      best.set(next.key, meters);
      open.add(next.key);
    }
  }
  const arrivals = [...nodes.values()].filter((node) => apart(node, to) < STEP_ON).map((node) => (best.get(node.key) ?? Number.POSITIVE_INFINITY) + apart(node, to));
  const shortest = Math.min(...arrivals, Number.POSITIVE_INFINITY);
  return Number.isFinite(shortest) ? shortest : null;
}

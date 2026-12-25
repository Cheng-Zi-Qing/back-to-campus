import { Raycaster, Vector3 } from "three";
import type { Material, Object3D } from "three";
import type { Deck, DeckPoint } from "../world/bridges";
import type { WalkWorld } from "../walk/walker";

type Walk = Readonly<{ kind: string; points: readonly (readonly [number, number])[] }>;
export type WalkFault = Readonly<{ x: number; z: number; kind: "a tree grows through a bridge" | "a walk under water" | "a wall across the walk" | "a sudden drop" | "something stands through the bridge"; detail: string }>;
type Pace = Readonly<{ x: number; z: number; along: number; aside: readonly [number, number] }>;

const PACE = 0.5;
const AT_A_DOOR = 2;
const SIDESTEPS = [-1.5, -1, -0.5, 0, 0.5, 1, 1.5];
const HIGHEST_STEP = 0.75;
const EYE = 1.3;
const ACROSS = [-0.3, 0, 0.3] as const;

export function walkFaults(walks: readonly Walk[], world: WalkWorld, waterLevel = Number.NEGATIVE_INFINITY): WalkFault[] {
  return walks.flatMap((walk) => {
    const paces = pacesOf(walk.points);
    const length = paces.at(-1)?.along ?? 0;
    const isInside = ({ along }: Pace): boolean => along > AT_A_DOOR && along < length - AT_A_DOOR;
    const heights = paces.reduce<readonly number[]>((known, { x, z }) => [...known, world.surfaceAt(x, z, known.at(-1) ?? world.surfaceAt(x, z, 0))], []);
    const stops = stopsOn(paces.map((pace, index) => SIDESTEPS.map((side) => !isInside(pace) || !world.isBlocked(pace.x + pace.aside[0] * side, pace.z + pace.aside[1] * side, heights[index] ?? 0))));
    const walls = paces.flatMap(({ x, z }, index) => (stops.has(index) ? [{ x, z, kind: heights[index] === waterLevel ? "a walk under water" as const : "a wall across the walk" as const, detail: walk.kind }] : []));
    const drops = paces.flatMap((pace, index) => {
      const step = (heights[index] ?? 0) - (heights[index - 1] ?? heights[index] ?? 0);
      return isInside(pace) && Math.abs(step) > HIGHEST_STEP ? [{ x: pace.x, z: pace.z, kind: "a sudden drop" as const, detail: `${Math.abs(step).toFixed(1)} m on a ${walk.kind}` }] : [];
    });
    return [...walls, ...drops];
  });
}

function stopsOn(free: readonly (readonly boolean[])[]): ReadonlySet<number> {
  return free.reduce<Readonly<{ reached: readonly boolean[]; stops: ReadonlySet<number> }>>(({ reached, stops }, open, index) => {
    if (!reached.includes(true)) return { reached: open, stops };
    const next = open.map((isOpen, side) => isOpen && runAround(open, side).some((near) => reached[near] === true));
    return { reached: next, stops: next.includes(true) ? stops : new Set([...stops, index]) };
  }, { reached: SIDESTEPS.map(() => true), stops: new Set() }).stops;
}

function runAround(open: readonly boolean[], side: number): number[] {
  const [before, after] = [open.lastIndexOf(false, side), open.indexOf(false, side)];
  return open.map((_, near) => near).filter((near) => near > before && near < (after === -1 ? open.length : after));
}

function pacesOf(points: Walk["points"]): Pace[] {
  const legs = points.slice(1).map((to, index) => ({ from: points[index] ?? to, to }));
  const lengths = legs.map(({ from, to }) => Math.hypot(to[0] - from[0], to[1] - from[1]));
  return legs.flatMap(({ from, to }, index) => {
    const [length, before] = [lengths[index] ?? 0, lengths.slice(0, index).reduce((sum, one) => sum + one, 0)];
    const count = Math.max(1, Math.ceil(length / PACE));
    const aside = [-(to[1] - from[1]) / (length || 1), (to[0] - from[0]) / (length || 1)] as const;
    return Array.from({ length: count + 1 }, (_, step) => ({ x: from[0] + ((to[0] - from[0]) * step) / count, z: from[1] + ((to[1] - from[1]) * step) / count, along: before + (length * step) / count, aside }));
  });
}

export function piercedDecks(decks: readonly Deck[], solids: Iterable<Object3D>): WalkFault[] {
  const seen = [...solids];
  return decks.flatMap((deck) => ACROSS.flatMap((share) => firstHit(deck, deck.width * share, seen)).slice(0, 1));
}

function firstHit({ points }: Deck, side: number, solids: Object3D[]): WalkFault[] {
  const lengths = points.slice(1).map((to, index) => apart(points[index] ?? to, to));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  return points.slice(1).flatMap((to, index) => {
    const from = points[index] ?? to;
    const [length, before] = [lengths[index] ?? 0, lengths.slice(0, index).reduce((sum, one) => sum + one, 0)];
    const [near, far] = [Math.max(0, AT_A_DOOR - before), Math.min(length, total - AT_A_DOOR - before)];
    if (far <= near) return [];
    const [outX, outZ] = [-(to.z - from.z) / length, (to.x - from.x) / length];
    const start = new Vector3(from.x + outX * side, from.y + EYE, from.z + outZ * side);
    const ahead = new Vector3(to.x - from.x, to.y - from.y, to.z - from.z).normalize();
    const [hit] = new Raycaster(start, ahead, near, far).intersectObjects(solids, true);
    if (hit === undefined) return [];
    return [{ x: hit.point.x, z: hit.point.z, kind: "something stands through the bridge" as const, detail: `${nameOf(hit.object)}, ${EYE} m above the floor` }];
  }).slice(0, 1);
}

const apart = (a: DeckPoint, b: DeckPoint): number => Math.hypot(a.x - b.x, a.z - b.z);

function nameOf(part: Object3D & { material?: Material | readonly Material[] }): string {
  const material = [part.material].flat()[0] as Material | undefined;
  return material?.name || part.name || part.parent?.name || "a part without a name";
}

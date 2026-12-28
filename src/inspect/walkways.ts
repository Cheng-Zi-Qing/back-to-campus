import { Color, LOD, Raycaster, Vector3 } from "three";
import type { Material, Object3D } from "three";
import type { Deck, DeckPoint } from "../world/bridges";
import type { WalkWorld } from "../walk/walker";
import { cellsUnder, trianglesBeside } from "./besideDecks";

type Walk = Readonly<{ kind: string; points: readonly (readonly [number, number])[] }>;
export type WalkFault = Readonly<{ x: number; z: number; kind: "a tree grows through a bridge" | "a walk under water" | "a wall across the walk" | "a sudden drop" | "something stands through the bridge"; detail: string }>;
type Pace = Readonly<{ x: number; z: number; along: number; aside: readonly [number, number] }>;

type Hit = Readonly<{ along: number; fault: WalkFault }>;

const PACE = 0.5;
const ONE_OBSTACLE = 1.5;
const AT_A_DOOR = 2;
const ONE_WALL = 6;
const SIDESTEPS = [-1.5, -1, -0.5, 0, 0.5, 1, 1.5];
const HIGHEST_STEP = 0.75;
const EYE = 1.3;
const ACROSS = [-0.3, 0, 0.3] as const;

export function walkFaults(walks: readonly Walk[], world: WalkWorld, waterLevel = Number.NEGATIVE_INFINITY): WalkFault[] {
  return walks.filter((walk) => !isSquare(walk)).flatMap((walk) => {
    const paces = pacesOf(walk.points);
    const [below, above] = [0, Number.POSITIVE_INFINITY].map((fromY) => faultsAlong({ walk, paces, fromY }, world, waterLevel)) as [WalkFault[], WalkFault[]];
    return above.length < below.length ? above : below;
  });
}

function faultsAlong({ walk, paces, fromY }: Readonly<{ walk: Walk; paces: readonly Pace[]; fromY: number }>, world: WalkWorld, waterLevel: number): WalkFault[] {
  const length = paces.at(-1)?.along ?? 0;
  const isInside = ({ along }: Pick<Pace, "along">): boolean => along > AT_A_DOOR && along < length - AT_A_DOOR;
  const heights = paces.reduce<readonly number[]>((known, { x, z }) => [...known, world.surfaceAt(x, z, known.at(-1) ?? world.surfaceAt(x, z, fromY))], []);
  const free = paces.map((pace, index) => SIDESTEPS.map((side) => !world.isBlocked(pace.x + pace.aside[0] * side, pace.z + pace.aside[1] * side, heights[index] ?? 0)));
  const entries = stopsOn(free);
  const exits = stopsOn(free.toReversed()).map((index) => paces.length - 1 - index).filter((exit) => !entries.some((entry) => Math.abs((paces[entry]?.along ?? 0) - (paces[exit]?.along ?? 0)) < ONE_WALL));
  const stops = new Set([...entries, ...exits].filter((index) => isInside(paces[index] ?? { along: 0 })));
  const isFlooded = (index: number): boolean => heights[index] === waterLevel;
  const walls = paces.flatMap(({ x, z }, index) => (stops.has(index) && !isFlooded(index) ? [{ x, z, kind: "a wall across the walk" as const, detail: walk.kind }] : []));
  const firstInside = paces.findIndex(isInside);
  const floods = paces.flatMap((pace, index) => (isInside(pace) && isFlooded(index) && (index === firstInside || !isFlooded(index - 1)) ? [{ x: pace.x, z: pace.z, kind: "a walk under water" as const, detail: walk.kind }] : []));
  const drops = paces.flatMap((pace, index) => {
    const step = (heights[index] ?? 0) - (heights[index - 1] ?? heights[index] ?? 0);
    return isInside(pace) && Math.abs(step) > HIGHEST_STEP ? [{ x: pace.x, z: pace.z, kind: "a sudden drop" as const, detail: `${Math.abs(step).toFixed(1)} m on a ${walk.kind}` }] : [];
  });
  return [...walls, ...floods, ...drops];
}

function isSquare({ kind, points }: Walk): boolean {
  const [first, last] = [points[0], points.at(-1)];
  return kind === "pedestrian" && points.length > 3 && first?.[0] === last?.[0] && first?.[1] === last?.[1];
}

function stopsOn(free: readonly (readonly boolean[])[]): readonly number[] {
  return free.reduce<Readonly<{ reached: readonly boolean[]; stops: readonly number[] }>>(({ reached, stops }, open, index) => {
    if (!reached.includes(true)) return { reached: open, stops };
    const next = open.map((isOpen, side) => isOpen && runAround(open, side).some((near) => reached[near] === true));
    return { reached: next, stops: next.includes(true) ? stops : [...stops, index] };
  }, { reached: [], stops: [] }).stops;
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

export function piercedDecks(all: readonly Deck[], solids: Iterable<Object3D>): WalkFault[] {
  const decks = all.filter(({ isFloor }) => isFloor !== true);
  const cells = cellsUnder(decks);
  const wholeOf = new Map([...solids].flatMap(seenFromNear).flatMap((whole) => {
    const near = trianglesBeside(decks, whole, cells);
    return near === undefined ? [] : [[near, whole] as const];
  }));
  return decks.flatMap((deck) => {
    const lanes = ACROSS.map((share) => hitsAlong(deck, deck.width * share, wholeOf));
    const isBridge = deck.street !== undefined || deck.kind === "rail";
    const hits = isBridge ? lanes.flat() : (lanes[0] ?? []).filter(({ along }) => lanes.every((lane) => lane.some((other) => Math.abs(other.along - along) < ONE_OBSTACLE)));
    return hits.slice(0, 1).map(({ fault }) => fault);
  });
}

function seenFromNear(part: Object3D): Object3D[] {
  const inside = part instanceof LOD ? part.levels.slice(0, 1).map(({ object }) => object) : part.children;
  return [...(part instanceof LOD ? [] : [part]), ...inside.flatMap(seenFromNear)];
}

function hitsAlong({ points }: Deck, side: number, wholeOf: ReadonlyMap<Object3D, Object3D>): Hit[] {
  const solids = [...wholeOf.keys()];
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
    return new Raycaster(start, ahead, near, far).intersectObjects(solids, false)
      .map(({ object, point, distance }) => ({ along: before + distance, fault: { x: point.x, z: point.z, kind: "something stands through the bridge" as const, detail: `${nameOf(wholeOf.get(object) ?? object)}, ${EYE} m above the floor` } }));
  });
}

const apart = (a: DeckPoint, b: DeckPoint): number => Math.hypot(a.x - b.x, a.z - b.z);

function nameOf(part: Object3D & { material?: Material | readonly Material[] }): string {
  const material = [part.material].flat()[0] as Material | undefined;
  return part.name || material?.name || part.parent?.name || `a part without a name (${part.type}${colorOf(material)})`;
}

const colorOf = (material: Material | undefined): string => (material !== undefined && "color" in material && material.color instanceof Color ? `, #${material.color.getHexString()}` : "");

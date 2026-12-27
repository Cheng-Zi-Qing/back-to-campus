import type { Deck, DeckPoint } from "../world/bridges";
import { isInsideRing } from "../world/rings";
import type { Ring } from "../world/rings";

type Spot = Readonly<{ x: number; z: number }>;
export type Fault = Spot & Readonly<{ kind: "ends in the air" | "ground pokes through" | "stands inside a wall" | "buried under a floor"; detail: string }>;
type Surfaces = Readonly<{ groundAt: (x: number, z: number) => number; surfaceAt: (x: number, z: number, fromY: number) => number; isBlocked: (x: number, z: number, fromY: number) => boolean }>;

const BEYOND_END = 0.6;
const HIGHEST_STEP = 0.45;
const POKES = 0.08;
const EVERY_METERS = 1;
const STRIDE = 0.2;
const PASSABLE_KINDS: ReadonlySet<Deck["kind"]> = new Set(["path"]);

export function deckFaults(decks: readonly Deck[], surfaces: Surfaces): Fault[] {
  return decks.flatMap((deck) => [...(PASSABLE_KINDS.has(deck.kind) ? looseEnds(deck, surfaces) : []), ...buriedPart(deck, surfaces)]);
}

function looseEnds({ points, width, isFloor }: Deck, { surfaceAt, isBlocked }: Surfaces): Fault[] {
  const [first, second, last, beforeLast] = [points[0], points[1], points.at(-1), points.at(-2)];
  if (first === undefined || second === undefined || last === undefined || beforeLast === undefined) return [];
  return ([[first, second], [last, beforeLast]] as const).flatMap(([end, inner]) => {
    const length = Math.hypot(end.x - inner.x, end.z - inner.z) || 1;
    const reach = (isFloor === true ? 0 : width / 2) + BEYOND_END;
    const onward = (meters: number): Spot => ({ x: end.x + ((end.x - inner.x) / length) * meters, z: end.z + ((end.z - inner.z) / length) * meters });
    const beyond = onward(reach);
    const isClosed = Array.from({ length: Math.ceil(reach / STRIDE) + 1 }, (_, step) => onward(Math.min(reach, step * STRIDE))).some(({ x, z }) => isBlocked(x, z, end.y));
    if (isClosed) return [];
    const drop = end.y - surfaceAt(beyond.x, beyond.z, end.y);
    return drop > HIGHEST_STEP ? [{ x: end.x, z: end.z, kind: "ends in the air" as const, detail: `${drop.toFixed(1)} m above what comes next` }] : [];
  });
}

const between = (from: DeckPoint, to: DeckPoint): DeckPoint[] => {
  const count = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / EVERY_METERS));
  return Array.from({ length: count }, (_, index) => ({ x: from.x + ((to.x - from.x) * (index + 0.5)) / count, y: from.y + ((to.y - from.y) * (index + 0.5)) / count, z: from.z + ((to.z - from.z) * (index + 0.5)) / count }));
};

function buriedPart({ points }: Deck, { groundAt }: Surfaces): Fault[] {
  const under = points.slice(1).flatMap((to, index) => between(points[index] ?? to, to)).map(({ x, y, z }) => ({ x, z, above: groundAt(x, z) - y })).filter(({ above }) => above > POKES);
  const worst = under.reduce<(typeof under)[number] | null>((most, spot) => (most === null || spot.above > most.above ? spot : most), null);
  return worst === null ? [] : [{ x: worst.x, z: worst.z, kind: "ground pokes through", detail: `${worst.above.toFixed(1)} m over the walking surface, along about ${under.length} m` }];
}

const TALLEST_BURIED = 4;
const FLOOR_ABOVE = 0.3;

type Ground = Readonly<{ heightAt: (x: number, z: number) => number }>;
export const footOf = (filled: Ground, underfoot: Ground): Surfaces["groundAt"] => (x, z) => Math.max(filled.heightAt(x, z), underfoot.heightAt(x, z));

export const isUnderFloor = ({ x, z }: Spot, { groundAt, surfaceAt }: Pick<Surfaces, "groundAt" | "surfaceAt">): boolean => surfaceAt(x, z, groundAt(x, z) + TALLEST_BURIED) > groundAt(x, z) + FLOOR_ABOVE;

export const buried = (what: string, spots: readonly Spot[], surfaces: Pick<Surfaces, "groundAt" | "surfaceAt">): Fault[] =>
  spots.filter((spot) => isUnderFloor(spot, surfaces)).map(({ x, z }) => ({ x, z, kind: "buried under a floor", detail: what }));

export const swallowed = (what: string, spots: readonly Spot[], walls: readonly Ring[]): Fault[] =>
  spots.filter(({ x, z }) => walls.some((ring) => isInsideRing(ring, x, z))).map(({ x, z }) => ({ x, z, kind: "stands inside a wall", detail: what }));

const SHRUB = "shrub";
type Plant = Spot & Readonly<{ species: string }>;

export const swallowedPlants = (plants: readonly Plant[], { walls, buildings }: Readonly<{ walls: readonly Ring[]; buildings: readonly Ring[] }>): Fault[] => [
  ...swallowed("shrub", plants.filter(({ species, x, z }) => species === SHRUB && buildings.some((ring) => isInsideRing(ring, x, z))), walls),
  ...swallowed("tree", plants.filter(({ species }) => species !== SHRUB), walls),
];

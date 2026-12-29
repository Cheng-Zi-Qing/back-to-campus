import { reachBothBanks } from "./bridgeBanks";
import { joinNeighbours } from "./bridgeNeighbours";
import type { HeightGrid } from "./heightGrid";
import type { BridgeLook, MapSummary } from "./mapPackage";
import { isInsideRing } from "./rings";
import type { Ring } from "./rings";
import { nearestOnSegment } from "./segments";

export type DeckPoint = Readonly<{ x: number; y: number; z: number }>;
export type DeckEdge = "railing" | "barrier" | "none";
export type Deck = Readonly<{
  points: readonly DeckPoint[];
  width: number;
  kind: "road" | "path" | "rail";
  isFloor?: true;
  isBed?: true;
  edges?: Readonly<{ left: DeckEdge; right: DeckEdge }>;
  look?: BridgeLook;
  street?: MapSummary["lines"][number];
}>;

const RAIL_BED_METERS = 3.2;
const STEEPEST_RAMP = 0.16;
const SMOOTHING_REACH = 3;
const SCAN_REACH = 2.5;
const SAME_HEIGHT = 0.8;
const CROSSING_SINE = 0.4;
const MAJOR_ROADS: ReadonlySet<string> = new Set(["primary", "secondary", "tertiary"]);

export const outsideOwned = <Line extends Readonly<{ points: Ring }>>(lines: readonly Line[], owned: readonly Ring[]): Line[] =>
  lines.filter(({ points }) => !owned.some((ring) => points.every(([x, z]) => isInsideRing(ring, x, z))));

export function readDecks({ lines, rails }: MapSummary, terrain: HeightGrid): Deck[] {
  const crossed = [...lines, ...rails].filter(({ bridge }) => bridge);
  const pointsOf = (line: Bridged): DeckPoint[] => completeDeck(smoothed(withoutBridgeAbove(line, crossed)), terrain);
  const roads = lines
    .filter(({ bridge }) => bridge)
    .map((street): Deck => ({ points: pointsOf(street), width: street.width, kind: MAJOR_ROADS.has(street.kind) ? "road" : "path", street, ...(street.bridgeLook === undefined ? {} : { look: street.bridgeLook }) }));
  const railways = rails
    .filter(({ bridge }) => bridge)
    .map((rail): Deck => ({ points: pointsOf(rail), width: RAIL_BED_METERS, kind: "rail", ...(rail.bridgeLook === undefined ? {} : { look: rail.bridgeLook }) }));
  return joinNeighbours([...roads, ...railways].filter(({ points }) => points.length > 1))
    .map((deck) => ({ ...deck, points: reachBothBanks(deck.points, { width: deck.width, heightAt: terrain.heightAt }) }));
}

type Bridged = Readonly<{ deck?: DeckRow | undefined; width?: number }>;

function withoutBridgeAbove({ deck = [], ...line }: Bridged, bridges: readonly Bridged[]): DeckRow {
  if (deck.every(([, y]) => y !== null)) return deck;
  const above = bridges.flatMap(({ deck: other = [], width = RAIL_BED_METERS }) => (other === deck || !isCrossing(deck, other) ? [] : [{ other, reach: width / 2 + (line.width ?? RAIL_BED_METERS) / 2 + SCAN_REACH }]));
  const isOfAnother = ([x, y, z]: DeckRow[number]): boolean => above.some(({ other, reach }) => other.some(([otherX, otherY, otherZ]) => y !== null && otherY !== null && Math.abs(y - otherY) < SAME_HEIGHT && Math.hypot(x - otherX, z - otherZ) < reach));
  return deck.map((spot, index) => (index > 0 && index < deck.length - 1 && isOfAnother(spot) ? [spot[0], null, spot[2]] : spot));
}

function isCrossing(deck: DeckRow, other: DeckRow): boolean {
  const heading = (row: DeckRow): readonly [number, number] => {
    const [from, to] = [row[0] ?? [0, 0, 0], row.at(-1) ?? [0, 0, 0]];
    const length = Math.hypot(to[0] - from[0], to[2] - from[2]) || 1;
    return [(to[0] - from[0]) / length, (to[2] - from[2]) / length];
  };
  const [[ax, az], [bx, bz]] = [heading(deck), heading(other)];
  return Math.abs(ax * bz - az * bx) > CROSSING_SINE;
}

function smoothed(deck: DeckRow): DeckRow {
  const isKnown = (index: number): boolean => typeof deck[index]?.[1] === "number";
  return deck.map(([x, y, z], index) => {
    if (y === null) return [x, y, z];
    const reach = Array.from({ length: SMOOTHING_REACH }, (_, step) => step + 1).findLast((step) => Array.from({ length: step }, (_, near) => near + 1).every((near) => isKnown(index - near) && isKnown(index + near))) ?? 0;
    const near = deck.slice(index - reach, index + reach + 1).map(([, height]) => height ?? y);
    return [x, near.reduce((sum, height) => sum + height, 0) / near.length, z];
  });
}

const isBetweenEnds = (from: DeckPoint, to: DeckPoint, { x, z }: Readonly<{ x: number; z: number }>): boolean => {
  const [runX, runZ] = [to.x - from.x, to.z - from.z];
  const along = (x - from.x) * runX + (z - from.z) * runZ;
  return along >= 0 && along <= runX * runX + runZ * runZ;
};

export function heightOnDeck({ points, width, isFloor }: Deck, x: number, z: number): number | null {
  const underfoot = points.slice(1).flatMap((to, index) => {
    const from = points[index];
    if (from === undefined || (isFloor === true && !isBetweenEnds(from, to, { x, z }))) return [];
    const { share, distance } = nearestOnSegment([from.x, from.z], [to.x, to.z], [x, z]);
    return distance < width / 2 ? [{ y: from.y + (to.y - from.y) * share, distance }] : [];
  });
  return underfoot.reduce<(typeof underfoot)[number] | null>((nearest, spot) => (nearest === null || spot.distance < nearest.distance ? spot : nearest), null)?.y ?? null;
}

function completeDeck(deck: DeckRow, terrain: HeightGrid): DeckPoint[] {
  const known = deck.flatMap(([, y], index) => (y === null ? [] : [{ index, y }]));
  const measured = [...landing(deck, { terrain, end: 0, nearest: known[0] }), ...known, ...landing(deck, { terrain, end: deck.length - 1, nearest: known.at(-1) })];
  const travelled = deck.map((_, index) => lengthBetween(deck, 0, index));
  return deck.map(([x, , z], index) => {
    const here = measured.find((point) => point.index === index);
    if (here !== undefined) return { x, y: here.y, z };
    const before = measured.findLast((point) => point.index < index);
    const after = measured.find((point) => point.index > index);
    if (before !== undefined && after !== undefined) {
      const [start = 0, reached = 0, end = 1] = [travelled[before.index], travelled[index], travelled[after.index]];
      return { x, y: before.y + ((after.y - before.y) * (reached - start)) / (end - start), z };
    }
    return { x, y: before?.y ?? after?.y ?? terrain.heightAt(x, z), z };
  });
}

type DeckRow = readonly (readonly [number, number | null, number])[];
type Known = Readonly<{ index: number; y: number }>;

function lengthBetween(deck: DeckRow, from: number, to: number): number {
  const part = deck.slice(from, to + 1);
  return part.slice(1).reduce((sum, [x, , z], index) => sum + Math.hypot(x - (part[index]?.[0] ?? x), z - (part[index]?.[2] ?? z)), 0);
}

function landing(deck: DeckRow, { terrain, end, nearest }: Readonly<{ terrain: HeightGrid; end: number; nearest: Known | undefined }>): Known[] {
  const spot = deck[end];
  if (nearest === undefined || spot === undefined || nearest.index === end) return [];
  const ground = terrain.heightAt(spot[0], spot[2]);
  const run = lengthBetween(deck, Math.min(end, nearest.index), Math.max(end, nearest.index));
  return Math.abs(nearest.y - ground) <= run * STEEPEST_RAMP ? [{ index: end, y: ground }] : [];
}

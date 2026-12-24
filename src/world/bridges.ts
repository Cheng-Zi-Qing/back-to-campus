import { BoxGeometry, BufferGeometry, Group, Matrix4, Mesh, MeshStandardMaterial } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { quadsGeometry } from "../architecture/parts";
import { requirePresent } from "../invariant";
import type { HeightGrid } from "./heightGrid";
import type { MapSummary } from "./mapPackage";
import { isInsideRing } from "./rings";
import type { Ring } from "./rings";

export type DeckPoint = Readonly<{ x: number; y: number; z: number }>;
export type Deck = Readonly<{ points: readonly DeckPoint[]; width: number; kind: "road" | "path" | "rail" }>;
const THICKNESS = 0.9;
const RAILING_HEIGHT = 1.1;
const RAIL_BED_METERS = 3.2;
const STEEPEST_RAMP = 0.16;
const MAJOR_ROADS: ReadonlySet<string> = new Set(["primary", "secondary", "tertiary"]);

export const outsideOwned = <Line extends Readonly<{ points: Ring }>>(lines: readonly Line[], owned: readonly Ring[]): Line[] =>
  lines.filter(({ points }) => !owned.some((ring) => points.every(([x, z]) => isInsideRing(ring, x, z))));

export function readDecks({ lines, rails }: MapSummary, terrain: HeightGrid): Deck[] {
  const roads = lines
    .filter(({ bridge }) => bridge)
    .map(({ deck = [], width, kind }) => ({ points: completeDeck(deck, terrain), width, kind: MAJOR_ROADS.has(kind) ? ("road" as const) : ("path" as const) }));
  const railways = rails
    .filter(({ bridge }) => bridge)
    .map(({ deck = [] }) => ({ points: completeDeck(deck, terrain), width: RAIL_BED_METERS, kind: "rail" as const }));
  return [...roads, ...railways].filter(({ points }) => points.length > 1);
}

function completeDeck(deck: readonly (readonly [number, number | null, number])[], terrain: HeightGrid): DeckPoint[] {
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

export function createBridges(decks: readonly Deck[]): Group {
  const concrete = new MeshStandardMaterial({ color: 0xa8a092, roughness: 0.9 });
  const asphalt = new MeshStandardMaterial({ color: 0x55565a, roughness: 0.95 });
  const steel = new MeshStandardMaterial({ color: 0x3b2f2a, roughness: 0.8, metalness: 0.3 });
  const group = new Group();
  for (const deck of decks) {
    const top = deck.kind === "road" ? asphalt : deck.kind === "rail" ? steel : concrete;
    group.add(new Mesh(ribbon(deck, 0.02), top), new Mesh(skirt(deck), deck.kind === "rail" ? steel : concrete));
    const railings = railingOf(deck);
    if (railings !== null) group.add(new Mesh(railings, deck.kind === "road" ? concrete : steel));
  }
  for (const mesh of group.children) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
  }
  return group;
}

type Side = readonly [number, number, number];

function sides({ points, width }: Deck, lift: number): { left: Side; right: Side }[] {
  return points.map(({ x, y, z }, index) => {
    const from = points[Math.max(0, index - 1)] ?? { x, z };
    const to = points[Math.min(points.length - 1, index + 1)] ?? { x, z };
    const length = Math.hypot(to.x - from.x, to.z - from.z) || 1;
    const [acrossX, acrossZ] = [(-(to.z - from.z) / length) * (width / 2), ((to.x - from.x) / length) * (width / 2)];
    return { left: [x - acrossX, y + lift, z - acrossZ], right: [x + acrossX, y + lift, z + acrossZ] };
  });
}

function ribbon(deck: Deck, lift: number): BufferGeometry {
  const rows = sides(deck, lift);
  return quadsGeometry(rows.slice(1).map((next, index) => {
    const row = requirePresent(rows[index], "deck row");
    return [row.right, next.right, next.left, row.left] as const;
  }));
}

function skirt(deck: Deck): BufferGeometry {
  const [upper, lower] = [sides(deck, 0.02), sides(deck, -THICKNESS)];
  return quadsGeometry(upper.slice(1).flatMap((next, index) => {
    const [row, below, nextBelow] = [requirePresent(upper[index], "deck row"), requirePresent(lower[index], "deck row"), requirePresent(lower[index + 1], "deck row")];
    return [
      [below.right, nextBelow.right, next.right, row.right],
      [row.left, next.left, nextBelow.left, below.left],
      [below.left, nextBelow.left, nextBelow.right, below.right],
    ] as const;
  }));
}

function railingOf(deck: Deck): BufferGeometry | null {
  if (deck.kind === "rail") return null;
  const rows = sides(deck, 0);
  const bars = (["left", "right"] as const).flatMap((side) =>
    rows.slice(1).flatMap((next, index) => {
      const [from, to] = [requirePresent(rows[index], "deck row")[side], next[side]];
      const length = Math.hypot(to[0] - from[0], to[2] - from[2]);
      const turn = Math.atan2(-(to[2] - from[2]), to[0] - from[0]);
      const place = new Matrix4().makeRotationY(turn).setPosition((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2);
      const rail = (height: number): BufferGeometry => new BoxGeometry(length, 0.09, 0.09).translate(0, height, 0).applyMatrix4(place);
      const post = new BoxGeometry(0.1, RAILING_HEIGHT, 0.1).translate(0, RAILING_HEIGHT / 2, 0).applyMatrix4(place);
      return [rail(RAILING_HEIGHT), rail(0.62), rail(0.2), post];
    }),
  );
  return mergeGeometries(bars);
}

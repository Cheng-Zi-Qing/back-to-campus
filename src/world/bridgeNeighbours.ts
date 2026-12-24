import type { Deck, DeckEdge, DeckPoint } from "./bridges";
import { nearestOnSegment } from "./segments";

const WIDEST_GAP = 2.6;
const DEEPEST_OVERLAP = 1.6;
const MOST_DRIFT = 1.6;
const SAME_LEVEL = 1.2;
const SHORTEST_SHARE = 0.6;
const KERB = 0.15;

type Beside = Readonly<{ lateral: number; y: number; axisX: number; axisZ: number; rightX: number; rightZ: number }>;
type Neighbour = Readonly<{ other: Deck; beside: readonly Beside[]; lateral: number }>;

export function joinNeighbours(decks: readonly Deck[]): Deck[] {
  return decks.map((deck) => {
    if (deck.kind === "rail") return deck;
    const neighbours = decks.flatMap((other) => (other === deck || other.kind === "rail" ? [] : neighbourOf(deck, other)));
    return deck.kind === "path" ? besideRoad(deck, neighbours) : besideAll(deck, neighbours);
  });
}

function besideRoad(deck: Deck, neighbours: readonly Neighbour[]): Deck {
  const road = neighbours.find(({ other }) => other.kind === "road");
  if (road === undefined) return deck;
  const side = Math.sign(road.lateral);
  const outer = Math.abs(road.lateral) + deck.width / 2;
  const inner = road.other.width / 2;
  const points = road.beside.map(({ axisX, axisZ, rightX, rightZ, y }): DeckPoint => {
    const out = (side * (inner + outer)) / 2;
    return { x: axisX + rightX * out, y: y + KERB, z: axisZ + rightZ * out };
  });
  return { ...deck, points, width: outer - inner, edges: edgesWith(deck, sideFacing({ ...deck, points }, road.other), "none") };
}

function besideAll(deck: Deck, neighbours: readonly Neighbour[]): Deck {
  const joined = neighbours.filter(({ other }) => other.kind === "path").reduce<Deck>((road, { other }) => ({ ...road, edges: edgesWith(road, sideFacing(road, other), "barrier") }), deck);
  const twin = neighbours.find(({ other }) => other.kind === "road");
  if (twin === undefined) return joined;
  const gap = Math.abs(twin.lateral) - deck.width / 2 - twin.other.width / 2;
  const facing = sideFacing(deck, twin.other) === "right" ? 1 : -1;
  return { ...joined, width: deck.width + gap / 2, points: shifted(deck.points, (facing * gap) / 4), edges: edgesWith(joined, facing === 1 ? "right" : "left", "barrier") };
}

function edgesWith({ edges = { left: "railing", right: "railing" } }: Deck, side: "left" | "right", edge: DeckEdge): NonNullable<Deck["edges"]> {
  return { ...edges, [side]: edge };
}

function neighbourOf(deck: Deck, other: Deck): Neighbour[] {
  const beside = deck.points.map((point) => besideLine(point, other.points));
  const lateral = beside.reduce((sum, spot) => sum + spot.lateral, 0) / beside.length;
  const gap = Math.abs(lateral) - deck.width / 2 - other.width / 2;
  const isParallel = beside.every((spot) => Math.abs(spot.lateral - lateral) < MOST_DRIFT);
  const isLevel = beside.every(({ y }, index) => Math.abs(y - (deck.points[index]?.y ?? y)) < SAME_LEVEL);
  const isAlongside = lengthOf(deck.points) > lengthOf(other.points) * SHORTEST_SHARE;
  return isParallel && isLevel && isAlongside && gap < WIDEST_GAP && gap > -DEEPEST_OVERLAP ? [{ other, beside, lateral }] : [];
}

const lengthOf = (points: readonly DeckPoint[]): number => points.slice(1).reduce((sum, { x, z }, index) => sum + Math.hypot(x - (points[index]?.x ?? x), z - (points[index]?.z ?? z)), 0);

function besideLine({ x, z }: DeckPoint, line: readonly DeckPoint[]): Beside {
  const spots = line.slice(1).flatMap((to, index) => {
    const from = line[index];
    if (from === undefined) return [];
    const length = Math.hypot(to.x - from.x, to.z - from.z) || 1;
    const [alongX, alongZ] = [(to.x - from.x) / length, (to.z - from.z) / length];
    const { share, distance } = nearestOnSegment([from.x, from.z], [to.x, to.z], [x, z]);
    const reach = (x - from.x) * alongX + (z - from.z) * alongZ;
    return [{ distance, lateral: (z - from.z) * alongX - (x - from.x) * alongZ, y: from.y + (to.y - from.y) * share, axisX: from.x + alongX * reach, axisZ: from.z + alongZ * reach, rightX: -alongZ, rightZ: alongX }];
  });
  return spots.reduce((nearest, spot) => (spot.distance < nearest.distance ? spot : nearest));
}

function sideFacing(deck: Deck, other: Deck): "left" | "right" {
  const middle = other.points[Math.floor(other.points.length / 2)] ?? { x: 0, y: 0, z: 0 };
  return besideLine(middle, deck.points).lateral > 0 ? "right" : "left";
}

function shifted(points: readonly DeckPoint[], toRight: number): DeckPoint[] {
  return points.map((point) => {
    const { rightX, rightZ } = besideLine(point, points);
    return { ...point, x: point.x + rightX * toRight, z: point.z + rightZ * toRight };
  });
}

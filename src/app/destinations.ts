import type { Building, Place } from "../world/mapPackage";
import { isInsideRing } from "../world/rings";

export type Spot = Readonly<{ x: number; z: number }>;
type NamedBuilding = Readonly<Pick<Building, "id" | "name" | "ring" | "street">>;
export type Destination = Readonly<{ id: string; name: string; note: string; isPlace: boolean; middle: Spot; buildingId?: number; place?: Place; ring?: Building["ring"]; street?: Spot }>;

const NEARBY_METERS = 60;
const FREE_STEP_METERS = 2;
const FREE_REACH_METERS = 60;
const DIRECTIONS = 16;
const VIEW_REACHES = [5, 3.8, 6.5, 3] as const;
const FARTHEST_VIEW = 7;
const VIEW_TURNS = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05] as const;

export function destinationsOf(places: readonly Place[], buildings: readonly NamedBuilding[]): Destination[] {
  const named = new Map(buildings.flatMap((building) => (building.name === null ? [] : [[building.name, building] as const])));
  const chosen = places.map((place) => {
    const { ring, id: buildingId } = named.get(place.name) ?? {};
    return { id: place.id, name: place.name, note: place.note, isPlace: true, place, middle: ring === undefined ? { x: place.x, z: place.z } : middleOf(ring), ...(ring && { ring }), ...(buildingId !== undefined && { buildingId }) };
  });
  const taken = new Set(places.map(({ name }) => name));
  const others = [...new Map(buildings.flatMap((building) => (building.name === null || taken.has(building.name) ? [] : [[building.name, building] as const]))).values()]
    .map(({ id, name, ring, street }) => ({ id: String(id), buildingId: id, name: name ?? "", note: "", isPlace: false, ring, middle: middleOf(ring), ...(street && { street: { x: street[0], z: street[1] } }) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return [...chosen, ...others];
}

export function findDestinations(destinations: readonly Destination[], typed: string): Destination[] {
  const words = typed.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return destinations.filter(({ isPlace }) => isPlace);
  return destinations.filter(({ name }) => words.every((word) => name.toLowerCase().includes(word)));
}

export function nearestNamed(destinations: readonly Destination[], spot: Spot): Destination | undefined {
  return destinations
    .map((destination) => ({ destination, meters: metersTo(destination, spot) }))
    .filter(({ meters }) => meters < NEARBY_METERS)
    .sort((a, b) => a.meters - b.meters)[0]?.destination;
}

export function nearestFree(spot: Spot, isBlocked: (x: number, z: number) => boolean): Spot | undefined {
  if (!isBlocked(spot.x, spot.z)) return spot;
  for (let reach = FREE_STEP_METERS; reach <= FREE_REACH_METERS; reach += FREE_STEP_METERS) {
    const free = Array.from({ length: DIRECTIONS }, (_, index) => (index * Math.PI * 2) / DIRECTIONS)
      .map((angle) => ({ x: spot.x + Math.cos(angle) * reach, z: spot.z + Math.sin(angle) * reach }))
      .find(({ x, z }) => !isBlocked(x, z));
    if (free !== undefined) return free;
  }
  return undefined;
}

export type NamePlate = Spot & Readonly<{ building: number; facing: readonly [number, number]; scale: number }>;

type Crown = Spot & Readonly<{ crownRadius: number }>;
type Arrival = Readonly<{ stand: Spot; sign: Spot }>;
type Surroundings = Readonly<{ trees: readonly Crown[]; isBlocked: (x: number, z: number) => boolean }>;

export function spotBeforeSign(signs: readonly NamePlate[], { buildingId }: Pick<Destination, "buildingId">, { trees, isBlocked }: Surroundings): Arrival | undefined {
  const found = signs.find(({ building }) => building === buildingId);
  if (found === undefined) return undefined;
  const { x, z, facing: [outX, outZ], scale } = found;
  const sign = { x, z };
  const straight = Math.atan2(outZ, outX);
  const stands = VIEW_TURNS.flatMap((turn) => VIEW_REACHES.map((reach) => ({ x: x + Math.cos(straight + turn) * reach * scale, z: z + Math.sin(straight + turn) * reach * scale })));
  const near = trees.filter((tree) => Math.hypot(tree.x - x, tree.z - z) < tree.crownRadius + FARTHEST_VIEW);
  const isClear = (stand: Spot): boolean => !isBlocked(stand.x, stand.z) && near.every((tree) => distanceToLine(stand, sign, tree) > tree.crownRadius);
  const [front = sign] = stands;
  return { stand: stands.find(isClear) ?? stands.find((stand) => !isBlocked(stand.x, stand.z)) ?? front, sign };
}

function distanceToLine(from: Spot, to: Spot, { x, z }: Spot): number {
  const [alongX, alongZ] = [to.x - from.x, to.z - from.z];
  const share = Math.min(1, Math.max(0, ((x - from.x) * alongX + (z - from.z) * alongZ) / (alongX ** 2 + alongZ ** 2 || 1)));
  return Math.hypot(x - from.x - alongX * share, z - from.z - alongZ * share);
}

export const facing = (from: Spot, to: Spot): number => Math.atan2(from.x - to.x, from.z - to.z);

function metersTo({ ring, middle }: Destination, { x, z }: Spot): number {
  if (ring === undefined) return Math.hypot(middle.x - x, middle.z - z);
  if (isInsideRing(ring, x, z)) return 0;
  return Math.min(...ring.map(([fromX, fromZ], index) => {
    const [toX, toZ] = ring[(index + 1) % ring.length] ?? [fromX, fromZ];
    return distanceToLine({ x: fromX, z: fromZ }, { x: toX, z: toZ }, { x, z });
  }));
}

function middleOf(ring: Building["ring"]): Spot {
  const [xs, zs] = [ring.map(([x]) => x), ring.map(([, z]) => z)];
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
}

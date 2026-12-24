import type { Building, Place } from "../world/mapPackage";
import { isInsideRing } from "../world/rings";

export type Spot = Readonly<{ x: number; z: number }>;
type NamedBuilding = Readonly<Pick<Building, "id" | "name" | "ring" | "street">>;
export type Destination = Readonly<{ id: string; name: string; note: string; isPlace: boolean; middle: Spot; place?: Place; ring?: Building["ring"]; street?: Spot }>;

const NEARBY_METERS = 60;
const FREE_STEP_METERS = 2;
const FREE_REACH_METERS = 60;
const DIRECTIONS = 16;

export function destinationsOf(places: readonly Place[], buildings: readonly NamedBuilding[]): Destination[] {
  const ringNamed = new Map(buildings.flatMap(({ name, ring }) => (name === null ? [] : [[name, ring] as const])));
  const chosen = places.map((place) => {
    const ring = ringNamed.get(place.name);
    return { id: place.id, name: place.name, note: place.note, isPlace: true, place, middle: ring === undefined ? { x: place.x, z: place.z } : middleOf(ring), ...(ring && { ring }) };
  });
  const taken = new Set(places.map(({ name }) => name));
  const others = [...new Map(buildings.flatMap((building) => (building.name === null || taken.has(building.name) ? [] : [[building.name, building] as const]))).values()]
    .map(({ id, name, ring, street }) => ({ id: String(id), name: name ?? "", note: "", isPlace: false, ring, middle: middleOf(ring), ...(street && { street: { x: street[0], z: street[1] } }) }))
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

export const facing = (from: Spot, to: Spot): number => Math.atan2(from.x - to.x, from.z - to.z);

function metersTo({ ring, middle }: Destination, { x, z }: Spot): number {
  if (ring === undefined) return Math.hypot(middle.x - x, middle.z - z);
  if (isInsideRing(ring, x, z)) return 0;
  return Math.min(...ring.map(([fromX, fromZ], index) => {
    const [toX, toZ] = ring[(index + 1) % ring.length] ?? [fromX, fromZ];
    const [alongX, alongZ] = [toX - fromX, toZ - fromZ];
    const share = Math.min(1, Math.max(0, ((x - fromX) * alongX + (z - fromZ) * alongZ) / (alongX ** 2 + alongZ ** 2 || 1)));
    return Math.hypot(x - fromX - alongX * share, z - fromZ - alongZ * share);
  }));
}

function middleOf(ring: Building["ring"]): Spot {
  const [xs, zs] = [ring.map(([x]) => x), ring.map(([, z]) => z)];
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 };
}

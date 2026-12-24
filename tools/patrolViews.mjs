const DISTANCE = { near: 18, far: 45, perHeight: 1.6 };
const TURNS = 24;

export const seededRandom = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
  return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
};

export const isInside = ([x, z], ring) =>
  ring.reduce((inside, [ax, az], index) => {
    const [bx, bz] = ring[(index + 1) % ring.length];
    return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax ? !inside : inside;
  }, false);

const middleOf = (ring) => {
  const [xs, zs] = [ring.map(([x]) => x), ring.map(([, z]) => z)];
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2];
};

const isClear = (from, to, buildings) =>
  Array.from({ length: 30 }, (_, step) => [from[0] + ((to[0] - from[0]) * step) / 30, from[1] + ((to[1] - from[1]) * step) / 30]).every((spot) => !buildings.some(({ ring }) => isInside(spot, ring)));

export function viewOf(building, buildings) {
  const middle = middleOf(building.ring);
  const others = buildings.filter(({ id, ring }) => id !== building.id && Math.hypot(ring[0][0] - middle[0], ring[0][1] - middle[1]) < 250);
  const [streetX, streetZ] = building.street ?? [middle[0], middle[1] + 1];
  const facing = Math.atan2(streetZ - middle[1], streetX - middle[0]);
  const height = building.roof - building.ground;
  const gap = Math.min(DISTANCE.far, Math.max(DISTANCE.near, height * DISTANCE.perHeight));
  for (let turn = 0; turn < TURNS; turn++) {
    const angle = facing + (Math.ceil(turn / 2) * (turn % 2 === 0 ? 1 : -1) * Math.PI * 2) / TURNS;
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)];
    const edge = Array.from({ length: 400 }, (_, step) => step / 2).findLast((reach) => isInside([middle[0] + dx * reach, middle[1] + dz * reach], building.ring)) ?? 0;
    const [x, z] = [middle[0] + dx * (edge + gap), middle[1] + dz * (edge + gap)];
    const wall = [middle[0] + dx * (edge + 0.5), middle[1] + dz * (edge + 0.5)];
    if (!isClear([x, z], wall, others)) continue;
    const pitch = Math.min(0.35, Math.atan2(height / 2 - 1.7, gap));
    return [x, z, Math.atan2(dx, dz), pitch].map((value) => value.toFixed(3)).join(",");
  }
  return null;
}

export function pickViews(buildings, { seed, count }) {
  const random = seededRandom(seed);
  const campus = buildings.filter(({ name, type, isUniversity }) => name && (type === "campus" || isUniversity));
  return campus
    .map((building) => ({ building, order: random() }))
    .sort((a, b) => a.order - b.order)
    .map(({ building }) => ({ name: building.name, pose: viewOf(building, buildings) }))
    .filter(({ pose }) => pose !== null)
    .slice(0, count);
}

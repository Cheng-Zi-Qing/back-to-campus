export const DARKEST_WALL = 0.022;
export const MOST_DARK_WALLS = 0.05;
const LONG_ENOUGH = 6;
const STAND_OFF = 7;
const EYE_SHARE = 0.5;

const signedArea = (ring) => ring.reduce((sum, [x, z], index) => {
  const [nextX, nextZ] = ring[(index + 1) % ring.length];
  return sum + x * nextZ - nextX * z;
}, 0);

const sideOf = ([x, z]) => (Math.abs(x) > Math.abs(z) ? (x > 0 ? "east" : "west") : z > 0 ? "south" : "north");

export function wallViews({ ring, ground, eaves }) {
  const turn = Math.sign(signedArea(ring));
  const walls = ring.map(([x, z], index) => {
    const [nextX, nextZ] = ring[(index + 1) % ring.length];
    const long = Math.hypot(nextX - x, nextZ - z);
    const outward = [((nextZ - z) / long) * turn, (-(nextX - x) / long) * turn];
    return { long, side: sideOf(outward), outward, middle: [(x + nextX) / 2, (z + nextZ) / 2] };
  }).filter(({ long }) => long >= LONG_ENOUGH);
  const longest = Object.values(Object.groupBy(walls, ({ side }) => side)).map((same) => same.toSorted((a, b) => b.long - a.long)[0]);
  const y = ground + (eaves - ground) * EYE_SHARE;
  return longest.map(({ side, outward: [dx, dz], middle: [x, z] }) => ({ side, eye: [x + dx * STAND_OFF, y, z + dz * STAND_OFF], at: [x, y, z] }));
}

export const darkWalls = (walls) => walls.filter(({ light }) => light < DARKEST_WALL).toSorted((a, b) => a.light - b.light);

export function facadeFault(walls) {
  const share = darkWalls(walls).length / Math.max(1, walls.length);
  return share > MOST_DARK_WALLS ? `${Math.round(share * 100)}% of the walls are nearly black at sunset, at most ${Math.round(MOST_DARK_WALLS * 100)}%` : undefined;
}

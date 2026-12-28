const LOWEST_ROOM = 2.4;
const tenth = (value) => Math.round(value * 10) / 10;
const middle = (ring, axis) => tenth(ring.reduce((sum, point) => sum + point[axis], 0) / ring.length);
const areaOf = (ring) => Math.abs(ring.reduce((sum, [x, z], index) => {
  const [nextX, nextZ] = ring[(index + 1) % ring.length];
  return sum + x * nextZ - nextX * z;
}, 0)) / 2;

export const parkedBoxes = (buildings) =>
  buildings.filter(({ type, isLandmark }) => type === "ramp" && !isLandmark).flatMap(({ id, name, roofBoxes = [] }) =>
    roofBoxes.filter(({ base, top }) => top - base < LOWEST_ROOM)
      .map(({ ring, base, top }) => ({ building: name ?? String(id), x: middle(ring, 0), z: middle(ring, 1), high: tenth(top - base), area: Math.round(areaOf(ring)) })));

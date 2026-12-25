const FLOOR_METERS = 40;
const FLAT_WITHIN = 2;
const RIM_ABOVE = 5;
const STEP_METERS = 2;
const LOOK_UP = 0.04;
const CORNERS = [["northeast", 1, -1], ["southeast", 1, 1], ["southwest", -1, 1], ["northwest", -1, -1]];

export function insideViews({ patch, cellsPerMeter, heights }) {
  const { west, east, north, south } = patch;
  const [x, z] = [(west + east) / 2, (north + south) / 2];
  const columns = Math.round((east - west) * cellsPerMeter);
  const heightAt = (atX, atZ) => heights[Math.floor((atZ - north) * cellsPerMeter) * columns + Math.floor((atX - west) * cellsPerMeter)] ?? -Infinity;
  const steps = (from, to) => Array.from({ length: Math.max(0, Math.ceil((to - from) / STEP_METERS)) }, (_, index) => from + index * STEP_METERS);
  const half = FLOOR_METERS / 2;
  if (Math.min(east - west, south - north) <= FLOOR_METERS) return [];
  const level = heightAt(x, z);
  const isFlat = steps(x - half, x + half).every((atX) => steps(z - half, z + half).every((atZ) => Math.abs(heightAt(atX, atZ) - level) < FLAT_WITHIN));
  const rims = [steps(west, x).map((atX) => heightAt(atX, z)), steps(x, east).map((atX) => heightAt(atX, z)), steps(north, z).map((atZ) => heightAt(x, atZ)), steps(z, south).map((atZ) => heightAt(x, atZ))];
  if (!isFlat || !rims.every((rim) => Math.max(...rim) > level + RIM_ABOVE)) return [];
  const [reachX, reachZ] = [(east - west) / 2, (south - north) / 2];
  return CORNERS.map(([corner, towardEast, towardSouth]) => ({ name: `inside-${corner}`, x, z, heading: Number(Math.atan2(-towardEast * reachX, -towardSouth * reachZ).toFixed(3)), pitch: LOOK_UP }));
}

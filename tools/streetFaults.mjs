import { colorOf, labOf } from "./surfaceFaults.mjs";

const ROAD_KINDS = ["primary", "secondary", "tertiary", "residential", "unclassified"];
const NARROWEST_METERS = 7;
const STEP_METERS = 12;
const FROM_THE_END_METERS = 30;
const CLEAR_OF_CROWN_METERS = 3;
const SPOTS_PER_STREET = 16;
const EDGE_METERS = 10;
const FEWEST_SPOTS = 3;
const SUNLIT_WARMTH = 5;
const SHADOW_BLUENESS = 20;
const LIGHTNESS_STEP = 12;

const middleOf = (values) => values.toSorted((one, other) => one - other)[Math.floor(values.length / 2)];

export const middleColor = (blocks) => colorOf([0, 1, 2].map((channel) => middleOf(blocks.map((block) => block[channel]))));

export function roadLook(blocks) {
  const color = middleColor(blocks);
  const [red, green, blue] = [1, 3, 5].map((start) => Number.parseInt(color.slice(start, start + 2), 16));
  return { color, lightness: labOf(color).lightness, isSunlit: red - blue >= SUNLIT_WARMTH && red >= green, isInSkyShade: blue - red >= SHADOW_BLUENESS };
}

export function roadSpots({ lines, trees, within = [] }) {
  const isOnTheMap = ({ x, z }) => within.every(({ west, east, north, south }) => x > west + EDGE_METERS && x < east - EDGE_METERS && z > north + EDGE_METERS && z < south - EDGE_METERS);
  const isShaded = ({ x, z }) => trees.some((tree) => Math.hypot(tree.x - x, tree.z - z) < tree.crownRadius + CLEAR_OF_CROWN_METERS);
  const byStreet = Map.groupBy(lines.filter(({ kind, name, bridge, tunnel, width }) => ROAD_KINDS.includes(kind) && name && !bridge && !tunnel && width >= NARROWEST_METERS), ({ name }) => name);
  return [...byStreet].flatMap(([name, parts]) => {
    const open = parts.flatMap(({ points, surface }) => alongLine(points).filter((spot) => isOnTheMap(spot) && !isShaded(spot)).map((spot) => ({ name, surface, spot })));
    const every = Math.max(1, Math.floor(open.length / SPOTS_PER_STREET));
    return open.filter((_, index) => index % every === Math.floor(every / 2)).slice(0, SPOTS_PER_STREET);
  });
}

function alongLine(points) {
  const spots = [];
  let walked = 0;
  let next = FROM_THE_END_METERS;
  const whole = points.slice(1).reduce((sum, [x, z], index) => sum + Math.hypot(x - points[index][0], z - points[index][1]), 0);
  points.slice(1).forEach(([x, z], index) => {
    const [fromX, fromZ] = points[index];
    const length = Math.hypot(x - fromX, z - fromZ);
    while (next <= walked + length && next <= whole - FROM_THE_END_METERS) {
      const share = (next - walked) / length;
      spots.push({ x: fromX + (x - fromX) * share, z: fromZ + (z - fromZ) * share });
      next += STEP_METERS;
    }
    walked += length;
  });
  return spots;
}

export function streetFaults(seen) {
  return [...Map.groupBy(seen.filter(({ aerial, ours }) => aerial.isSunlit && !ours.isInSkyShade), ({ name, surface }) => `${name}, ${surface ?? "unknown surface"}`)].flatMap(([, spots]) => {
    const { name } = spots[0];
    if (spots.length < FEWEST_SPOTS) return [];
    const lighter = middleOf(spots.map(({ aerial, ours }) => ours.lightness - aerial.lightness));
    const isAsLightSomewhere = lighter > 0 && spots.some(({ aerial, ours }) => ours.lightness - aerial.lightness <= LIGHTNESS_STEP);
    if (Math.abs(lighter) <= LIGHTNESS_STEP || isAsLightSomewhere) return [];
    const { spot, aerial, ours, surface } = spots.find(({ aerial: photo, ours: drawn }) => drawn.lightness - photo.lightness === lighter);
    return [`${name} is ${Math.abs(lighter).toFixed(0)} ${lighter > 0 ? "lighter" : "darker"} than the aerial at ${spots.length} sunlit spots, for example ${Math.round(spot.x)},${Math.round(spot.z)}: aerial ${aerial.color}, ours ${ours.color}, drawn as ${surface ?? "an unknown surface"}`];
  });
}

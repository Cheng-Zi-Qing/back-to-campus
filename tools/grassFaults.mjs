import { labOf, surfaceFaults, colorOf } from "./surfaceFaults.mjs";

const CLEAR_METERS = 36;
const SEARCH_STEP_METERS = 10;
const SPOTS_APART_METERS = 250;
const RING_POINTS = 16;
const RING_SHARES = [0.35, 0.7, 1];
const WIDER_STEP_METERS = 10;
const WIDEST_METERS = 120;
const MOST_EXTRA_BANDING = 1.2;
const MOST_STEP_UNDER_VIEWER = 4;
const SEASON_HUE_DEGREES = 10;
const SEASON_CHROMA = { least: 0.8, most: 1.35 };
const SEASON_LIGHTNESS_STEP = 14;

const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const spread = (values) => Math.sqrt(mean(values.map((value) => (value - mean(values)) ** 2)));

export function bandingOf(blocks) {
  const size = Math.round(Math.sqrt(blocks.length));
  const lights = blocks.map((block) => labOf(colorOf(block)).lightness);
  const halves = [Array.from({ length: size >> 1 }, (_, line) => line), Array.from({ length: size - (size >> 1) }, (_, line) => line + (size >> 1))];
  const lines = halves.flat();
  const stepsOf = (values) => spread(values.slice(1).map((value, index) => value - values[index]));
  return Math.max(...halves.flatMap((half) => [
    stepsOf(lines.map((row) => mean(half.map((column) => lights[row * size + column])))),
    stepsOf(lines.map((column) => mean(half.map((row) => lights[row * size + column])))),
  ]));
}

function seasonFaults({ color, isOtherLight }, ours) {
  const [seen, drawn] = [labOf(color), labOf(ours)];
  const turned = Math.abs(((drawn.hue - seen.hue + 540) % 360) - 180);
  const lighter = drawn.lightness - seen.lightness;
  return [
    ...(turned > SEASON_HUE_DEGREES ? [`${turned.toFixed(0)} degrees off in hue`] : []),
    ...(drawn.chroma < seen.chroma * SEASON_CHROMA.least ? ["grayer"] : []),
    ...(drawn.chroma > seen.chroma * SEASON_CHROMA.most ? ["more saturated"] : []),
    ...(!isOtherLight && Math.abs(lighter) > SEASON_LIGHTNESS_STEP ? [`${Math.abs(lighter).toFixed(0)} ${lighter > 0 ? "lighter" : "darker"}`] : []),
  ];
}

export function grassFaults({ spot, aerial, down, under, edge, beyond, aerialSteps = [0, 0], inSeason }) {
  const at = `${Math.round(spot.x)},${Math.round(spot.z)}`;
  const steps = [under, edge].map(({ lightness }, index) => lightness - beyond.lightness - aerialSteps[index]);
  const worst = steps.reduce((most, step) => (Math.abs(step) > Math.abs(most) ? step : most));
  return [
    ...(inSeason === undefined
      ? surfaceFaults([{ view: at, name: "lawn", seen: aerial.color, ours: down.color }]).map(({ detail }) => `${at} from above the lawn is not the color of the aerial: aerial ${detail.replace("photo ", "")}`)
      : seasonFaults(inSeason, down.color).map((difference) => `${at} the lawn is not the color it has in ${inSeason.season}: seen ${inSeason.color}, ours ${down.color}: ours is ${difference}`)),
    ...(down.banding > aerial.banding + MOST_EXTRA_BANDING ? [`${at} from above the lawn has mowing stripes the aerial does not show: neighboring strips differ by ${down.banding.toFixed(1)} in lightness, in the aerial by ${aerial.banding.toFixed(1)}`] : []),
    ...(Math.abs(worst) > MOST_STEP_UNDER_VIEWER ? [`${at} the lawn changes under the viewer, where the grass blades end: under ${under.color}, at the edge of the blades ${edge.color}, beyond ${beyond.color}, a step of ${Math.abs(worst).toFixed(1)} in lightness more than the aerial has between the same places`] : []),
  ];
}

export function openLawnSpots({ lawn, columns, rows, cellMeters, area, trees, buildings }, count) {
  const isLawn = (x, z) => {
    const [column, row] = [Math.round((x - area.west) / cellMeters), Math.round((z - area.north) / cellMeters)];
    return column >= 0 && column < columns && row >= 0 && row < rows && lawn[row * columns + column] === 1;
  };
  const turns = Array.from({ length: RING_POINTS }, (_, index) => (index * 2 * Math.PI) / RING_POINTS);
  const isOpen = ({ x, z }, meters) => RING_SHARES.every((share) => turns.every((turn) => isLawn(x + Math.cos(turn) * meters * share, z + Math.sin(turn) * meters * share)));
  const isUnderTree = ({ x, z }) => trees.some((tree) => Math.hypot(tree.x - x, tree.z - z) < CLEAR_METERS + tree.crownRadius);
  const isBesideBuilding = ({ x, z }) => buildings.some(({ ring }) => ring.some(([east, south]) => Math.hypot(east - x, south - z) < CLEAR_METERS));
  const open = [];
  for (let z = area.north; z < area.north + rows * cellMeters; z += SEARCH_STEP_METERS) {
    for (let x = area.west; x < area.west + columns * cellMeters; x += SEARCH_STEP_METERS) {
      const spot = { x, z };
      if (!isLawn(x, z) || !isOpen(spot, CLEAR_METERS) || isUnderTree(spot) || isBesideBuilding(spot)) continue;
      let meters = CLEAR_METERS;
      while (meters < WIDEST_METERS && isOpen(spot, meters + WIDER_STEP_METERS)) meters += WIDER_STEP_METERS;
      open.push({ ...spot, meters });
    }
  }
  const chosen = [];
  for (const spot of open.toSorted((one, other) => other.meters - one.meters)) {
    if (chosen.length < count && chosen.every((other) => Math.hypot(other.x - spot.x, other.z - spot.z) >= SPOTS_APART_METERS)) chosen.push(spot);
  }
  return chosen.map(({ x, z }) => ({ x, z }));
}

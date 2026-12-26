import { colorOf, labOf, surfaceFaults } from "./surfaceFaults.mjs";

const UNDER_WATER_CENTIMETERS = 30;
const CLEAR_OF_BANK_METERS = 30;
const SEARCH_STEP_METERS = 10;
const SPOTS_APART_METERS = 400;
const LOOK_DIRECTIONS = 32;
const LOOK_STEP_METERS = 10;
const FARTHEST_LOOK_METERS = 800;
const MOST_EXTRA_BLOTCH = 2;
const LEAST_SKY_SHARE = 0.4;
const CLEARLY_DARKER = 25;
const MOST_SKY_BEFORE_BANK = 0.5;

const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

export function patchLook(blocks) {
  const color = colorOf([0, 1, 2].map((channel) => mean(blocks.map((block) => block[channel]))));
  const lights = blocks.map((block) => labOf(colorOf(block)).lightness);
  const middle = mean(lights);
  return { color, lightness: middle, blotch: Math.sqrt(mean(lights.map((light) => (light - middle) ** 2))) };
}

export function waterFaults({ spot, aerial, down, far, sky }) {
  const at = `${Math.round(spot.x)},${Math.round(spot.z)}`;
  const skyShare = (far.lightness - down.lightness) / Math.max(1, sky.lightness - down.lightness);
  return [
    ...surfaceFaults([{ view: at, name: "water", seen: aerial.color, ours: down.color }]).map(({ detail }) => `${at} from above the water is not the color of the aerial: aerial ${detail.replace("photo ", "")}`),
    ...(down.blotch > aerial.blotch + MOST_EXTRA_BLOTCH ? [`${at} from above the water has blotches the aerial does not have: lightness varies by ${down.blotch.toFixed(1)}, in the aerial by ${aerial.blotch.toFixed(1)}`] : []),
    ...(skyShare < LEAST_SKY_SHARE ? [`${at} far water seen flat does not mirror the sky: it is only ${Math.round(skyShare * 100)}% of the way from the water body (${down.color}) to the sky (${sky.color}), ours ${far.color}`] : []),
  ];
}

export function bankFaults({ at, bank, water, sky }) {
  const contrast = sky.lightness - bank.lightness;
  if (contrast < CLEARLY_DARKER) return [];
  const skyShare = (water.lightness - bank.lightness) / contrast;
  return skyShare > MOST_SKY_BEFORE_BANK ? [`${at} the far bank is missing in the water: the water before it is ${Math.round(skyShare * 100)}% of the way from the bank (${bank.color}) to the sky (${sky.color}), ours ${water.color}`] : [];
}

export function openWaterSpots({ centimeters, columns, rows, area, waterLevel }, count) {
  const isWater = (x, z) => {
    const [column, row] = [Math.round(x - area.west), Math.round(z - area.north)];
    return column >= 0 && column < columns && row >= 0 && row < rows && centimeters[row * columns + column] < waterLevel * 100 - UNDER_WATER_CENTIMETERS;
  };
  const turns = Array.from({ length: LOOK_DIRECTIONS }, (_, index) => (index * 2 * Math.PI) / LOOK_DIRECTIONS);
  const reach = ({ x, z }, heading, farthest) => {
    let meters = 0;
    while (meters < farthest && isWater(x - Math.sin(heading) * (meters + LOOK_STEP_METERS), z - Math.cos(heading) * (meters + LOOK_STEP_METERS))) meters += LOOK_STEP_METERS;
    return meters;
  };
  const open = [];
  for (let z = area.north; z < area.north + rows; z += SEARCH_STEP_METERS) {
    for (let x = area.west; x < area.west + columns; x += SEARCH_STEP_METERS) {
      const spot = { x, z };
      if (!isWater(x, z) || turns.some((heading) => reach(spot, heading, CLEAR_OF_BANK_METERS) < CLEAR_OF_BANK_METERS)) continue;
      const views = turns.map((heading) => ({ heading, meters: reach(spot, heading, FARTHEST_LOOK_METERS) }));
      open.push({ ...spot, ...views.reduce((best, view) => (view.meters > best.meters ? view : best)) });
    }
  }
  const chosen = [];
  for (const spot of open.toSorted((one, other) => other.meters - one.meters)) {
    if (chosen.length < count && chosen.every((other) => Math.hypot(other.x - spot.x, other.z - spot.z) >= SPOTS_APART_METERS)) chosen.push(spot);
  }
  return chosen.map(({ x, z, heading }) => ({ x, z, heading }));
}

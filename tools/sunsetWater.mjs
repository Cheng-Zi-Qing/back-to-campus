import { colorOf, labOf } from "./surfaceFaults.mjs";

const RADIANS = Math.PI / 180;
const STEP_METERS = 2;
const TALLEST_METERS = 60;
const WHITE_FROM = 200;
const MOST_GLARE_SHARE = 0.002;
const COLORFUL_CHROMA = 25;
const MOST_HUE_TURN = 14;
const LEAST_COMPARED = 12;
const CLEAR_OF_HORIZON = 0.3;

export const headingToward = ({ azimuthDegrees }) => ((360 - azimuthDegrees) % 360) * RADIANS;

function insideRing(ring, x, z) {
  return ring.filter(([ax, az], index) => {
    const [bx, bz] = ring[(index + 1) % ring.length];
    return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax;
  }).length % 2 === 1;
}

export function isSunBlocked({ buildings, trees, waterLevel, groundAt }, { x, z }, { azimuthDegrees, elevationDegrees }) {
  const [east, south, climb] = [Math.sin(azimuthDegrees * RADIANS), -Math.cos(azimuthDegrees * RADIANS), Math.tan(elevationDegrees * RADIANS)];
  const farthest = TALLEST_METERS / climb;
  const isNearRay = (px, pz, reach) => {
    const along = (px - x) * east + (pz - z) * south;
    return along > -reach && along < farthest + reach && Math.abs((px - x) * south - (pz - z) * east) < reach;
  };
  const nearTrees = trees.filter((tree) => isNearRay(tree.x, tree.z, tree.crownRadius));
  const nearBuildings = buildings.filter(({ ring }) => isNearRay(...ring[0], Math.max(...ring.map(([rx, rz]) => Math.hypot(rx - ring[0][0], rz - ring[0][1])))));
  for (let meters = STEP_METERS; meters < farthest; meters += STEP_METERS) {
    const [px, pz, height] = [x + east * meters, z + south * meters, waterLevel + climb * meters];
    if (groundAt(px, pz) > height || nearTrees.some((tree) => Math.hypot(tree.x - px, tree.z - pz) < tree.crownRadius * 0.7 && groundAt(tree.x, tree.z) + tree.height * 0.8 > height) || nearBuildings.some(({ ring, eaves }) => eaves > height && insideRing(ring, px, pz))) return true;
  }
  return false;
}

export const glareShare = (blocks) => blocks.filter((block) => Math.min(...block) >= WHITE_FROM).length / blocks.length;

export function mirroredPairs(blocks, size) {
  const middle = size / 2;
  return Array.from({ length: middle }, (_, down) => down).filter((down) => down >= middle * CLEAR_OF_HORIZON).flatMap((down) =>
    Array.from({ length: size }, (_, column) => ({ water: blocks[(middle + down) * size + column], sky: blocks[(middle - 1 - down) * size + column] })));
}

const lookOf = (block) => labOf(colorOf(block));

export function hueTurn(pairs) {
  const compared = pairs.map(({ water, sky }) => ({ water: lookOf(water), sky: lookOf(sky) })).filter(({ water, sky }) => sky.chroma > COLORFUL_CHROMA && water.chroma > COLORFUL_CHROMA && Math.abs(sky.hue) < 90);
  const turns = compared.map(({ water, sky }) => ((water.hue - sky.hue + 540) % 360) - 180);
  return { count: compared.length, degrees: turns.length === 0 ? 0 : turns.reduce((sum, turn) => sum + Math.abs(turn), 0) / turns.length };
}

export function sunsetFaults({ at, isBlocked, glare, turn }) {
  return [
    ...(isBlocked && glare > MOST_GLARE_SHARE ? [`${at} the sun is behind trees or buildings, yet ${(glare * 100).toFixed(1)}% of the water glares white`] : []),
    ...(turn.count >= LEAST_COMPARED && turn.degrees > MOST_HUE_TURN ? [`${at} the clouds in the water have another color than in the sky: hue differs by ${Math.round(turn.degrees)} degrees`] : []),
  ];
}

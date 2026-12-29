import { isInside } from "./patrolViews.mjs";

const OPEN_BELOW = ["skywalk", "canopy", "shelter"];
const LEVEL = 0;
const USUAL_FOV = 55;
const LEAST_NUMBERS = 4;
const SPOT = /^([\w-]+)=([-\d.,]+)(?:@([-\d.,]+))?$/;
const OVER_GROUND = /([-\d.]+),\+([\d.]+),([-\d.]+)/g;
const COORDINATES = 3;
const FULL_TURN = 360;

const degrees = (radians) => (radians * 180) / Math.PI;
const numbersIn = (listed) => {
  const parts = listed?.split(",") ?? [];
  const numbers = parts.map(Number);
  return parts.includes("") || !numbers.every(Number.isFinite) ? [] : numbers;
};

export const aboveGround = (words, groundAt) => words.replace(OVER_GROUND, (_, x, rise, z) => [x, Number((groundAt(Number(x), Number(z)) + Number(rise)).toFixed(2)), z].join(","));

export function sightOf(words) {
  const [, name, listed, aimed] = SPOT.exec(words) ?? [];
  const [numbers, target] = [numbersIn(listed), numbersIn(aimed)];
  const isReadable = aimed === undefined ? numbers.length >= LEAST_NUMBERS : numbers.length === COORDINATES && target.length >= COORDINATES;
  if (!isReadable) throw new Error(`cannot read "${words}"; write name=x,y,z,compass[,pitch[,width of view]] in meters and degrees, or name=x,y,z@x,y,z[,width of view] to look at a spot`);
  if (aimed !== undefined) return sightAt(name, numbers, target);
  const [x, y, z, compass, pitch = LEVEL, fov = USUAL_FOV] = numbers;
  return { name, eye: [x, y, z], compass, pitch, fov };
}

function sightAt(name, [x, y, z], [toX, toY, toZ, fov = USUAL_FOV]) {
  const [east, north] = [toX - x, z - toZ];
  return { name, eye: [x, y, z], compass: (degrees(Math.atan2(east, north)) + FULL_TURN) % FULL_TURN, pitch: degrees(Math.atan2(toY - y, Math.hypot(east, north))), fov };
}

export const isBuried = ({ eye: [x, y, z] }, groundAt) => y < groundAt(x, z);

export function misplacedSight({ eye: [x, y, z] }, { groundAt, buildings }) {
  if (isBuried({ eye: [x, y, z] }, groundAt)) return `under the ground, which lies at ${groundAt(x, z).toFixed(1)}`;
  const topAt = ({ ring, eaves, tiers }) => Math.max(...[{ ring, top: eaves }, ...tiers].filter((part) => isInside([x, z], part.ring)).map(({ top }) => top));
  const around = buildings.find(({ type, ...house }) => !OPEN_BELOW.includes(type) && y < topAt(house));
  return around && `inside ${around.name ?? around.id}`;
}

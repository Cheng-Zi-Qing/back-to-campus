import { isInside } from "./patrolViews.mjs";

const OPEN_BELOW = ["skywalk", "canopy", "shelter"];
const LEVEL = 0;
const USUAL_FOV = 55;
const LEAST_NUMBERS = 4;
const SPOT = /^([\w-]+)=([-\d.,]+)$/;

export function sightOf(words) {
  const [, name, listed] = SPOT.exec(words) ?? [];
  const parts = listed?.split(",") ?? [];
  const numbers = parts.map(Number);
  if (numbers.length < LEAST_NUMBERS || parts.includes("") || !numbers.every(Number.isFinite)) throw new Error(`cannot read "${words}"; write name=x,y,z,compass[,pitch[,width of view]] in meters and degrees`);
  const [x, y, z, compass, pitch = LEVEL, fov = USUAL_FOV] = numbers;
  return { name, eye: [x, y, z], compass, pitch, fov };
}

export function misplacedSight({ eye: [x, y, z] }, { groundAt, buildings }) {
  const ground = groundAt(x, z);
  if (y < ground) return `under the ground, which lies at ${ground.toFixed(1)}`;
  const topAt = ({ ring, eaves, tiers }) => Math.max(...[{ ring, top: eaves }, ...tiers].filter((part) => isInside([x, z], part.ring)).map(({ top }) => top));
  const around = buildings.find(({ type, ...house }) => !OPEN_BELOW.includes(type) && y < topAt(house));
  return around && `inside ${around.name ?? around.id}`;
}

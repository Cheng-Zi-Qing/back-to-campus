import { Box3, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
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

const PICTURE = { width: 1200, height: 800 };
const SIZE_WORD = /^size=(\d+)x(\d+)$/;

export function pictureSize(words) {
  const [asked, ...others] = words.filter((word) => word.startsWith("size="));
  if (asked === undefined) return PICTURE;
  const [, width, height] = SIZE_WORD.exec(asked) ?? [];
  if (width === undefined || others.length > 0) throw new Error(`cannot read "${[asked, ...others].join(" ")}"; write one size=1310x772, the width and height of the picture in pixels`);
  return { width: Number(width), height: Number(height) };
}
export const spotsOf = (words) => words.filter((word) => !word.startsWith("size="));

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

const UP = new Vector3(0, 1, 0);
const SKIN = new MeshBasicMaterial({ side: DoubleSide });
const inWords = (file) => file.replace(/\.ts .*$/, "").replaceAll(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/^./, (letter) => letter.toUpperCase());
const isOver = (geometry, [x, y, z]) => {
  const { min, max } = new Box3().setFromBufferAttribute(geometry.getAttribute("position"));
  return x >= min.x && x <= max.x && z >= min.z && z <= max.z && y < max.y;
};

export function roofAbove({ eye }, { built, buildings }) {
  const ray = new Raycaster(new Vector3(...eye), UP);
  const nearest = built.flatMap(({ name, parts }) => [...(parts?.values() ?? [])].filter((geometry) => isOver(geometry, eye)).flatMap((geometry) => {
    const [hit] = ray.intersectObject(new Mesh(geometry, SKIN));
    return hit === undefined ? [] : [{ name, distance: hit.distance }];
  })).toSorted((a, b) => a.distance - b.distance)[0];
  if (nearest === undefined) return undefined;
  const mapped = buildings.find(({ name, ring }) => name && isInside([eye[0], eye[2]], ring));
  return `in or under ${mapped?.name ?? inWords(nearest.name)}, which is ${nearest.distance.toFixed(1)} m above it`;
}

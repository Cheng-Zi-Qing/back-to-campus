import { cameraFault, pointOnWall, standFromColumn, standOf } from "./wallFromPhoto.mjs";

const USAGE = [
  "usage, with both ends of the wall in the picture:",
  '  pnpm photo:wall "<heading,pitch,fov[,width,height]>" "<x,z of the left wall end>" "<x,z of the right end>" "<column,row of the left end>" "<column,row of the right end>" "<column,row=height of a point you know>" <column,row> ...',
  "usage, with one upright line of the wall whose top and foot you know:",
  '  pnpm photo:wall "<heading,pitch,fov[,width,height]>" "<x,z of the left wall end>" "<x,z of the right end>" at=<metres from the left end> "<column,row=height of its top>" "<column,row=height of its foot>" <column,row> ...',
  "add road=<height of the road at the camera> to have the height of the camera checked",
].join("\n");
const SCREEN = [1512, 781];
const numbers = (text) => {
  const found = text.split(",").map(Number);
  if (found.length < 2 || !found.every(Number.isFinite)) throw new Error(`cannot read ${text}\n${USAGE}`);
  return found;
};
const spotOf = (text) => {
  const [x, z] = numbers(text);
  return { x, z };
};

const isRoad = (word) => word.startsWith("road=");
const road = process.argv.slice(2).filter(isRoad).map((word) => Number(word.slice("road=".length)))[0];
const words = process.argv.slice(2).filter((word) => !isRoad(word));
if (words.length < 7) throw new Error(USAGE);
const [sight, leftEnd, rightEnd, first, second, third, ...pixels] = words;
const [heading, pitch, fov, width = SCREEN[0], height = SCREEN[1]] = numbers(sight);
const view = { heading, pitch, fov, size: [width, height] };
const ends = [spotOf(leftEnd), spotOf(rightEnd)];
const knownPoint = (text) => {
  const [pixel, level] = text.split("=");
  if (!Number.isFinite(Number(level ?? "none"))) throw new Error(`no height in ${text}\n${USAGE}`);
  return { pixel: numbers(pixel), height: Number(level) };
};
const eye = first.startsWith("at=")
  ? standFromColumn(view, { ends, along: Number(first.slice(3)), top: knownPoint(second), bottom: knownPoint(third) })
  : standOf(view, { ends, pixels: [numbers(first), numbers(second)], known: knownPoint(third) });
const say = (text) => process.stdout.write(`${text}\n`);
say(`camera ${eye.x.toFixed(1)}, ${eye.z.toFixed(1)}, ${eye.y.toFixed(1)} m high; metres along the wall from its left end, and height:`);
for (const pixel of pixels) {
  const { along, height: level, isInFront } = pointOnWall(view, { ends, eye }, numbers(pixel));
  say(`  ${pixel}: ${isInFront ? `${along.toFixed(2)} along, ${level.toFixed(2)} high` : "not on this wall"}`);
}
const fault = road === undefined ? undefined : cameraFault(eye, road);
if (fault !== undefined) {
  say(`FAULT ${fault}`);
  process.exitCode = 1;
}

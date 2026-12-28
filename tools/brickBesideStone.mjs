import { patchIn } from "./stoneFaults.mjs";

const LUMINANCE = [0.2126, 0.7152, 0.0722];
const BRICKS = [0.15, 0.5];
const JOINTS = [0.93, 1];
const REDDER_BY = 1.15;
const JOINTS_OFF_BY = 1.5;

const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
const lightOf = (color) => color.reduce((sum, value, channel) => sum + value * LUMINANCE[channel], 0);
const meanColor = (colors) => [0, 1, 2].map((channel) => mean(colors.map((color) => color[channel])));
const redOf = ([red, green]) => red / green;

export function besideStoneOf(wall, stone) {
  const sorted = wall.colors.toSorted((one, other) => lightOf(one) - lightOf(other));
  const between = ([from, to]) => meanColor(sorted.slice(Math.floor(from * sorted.length), Math.ceil(to * sorted.length)));
  const [brick, joints] = [between(BRICKS), between(JOINTS)];
  return { red: redOf(brick) / redOf(meanColor(stone.colors)), joints: lightOf(joints) / lightOf(brick) };
}

export const measureBesideStone = (pixels, size, { wall, stone }) => besideStoneOf(patchIn(pixels, size, wall), patchIn(pixels, size, stone));

export const besideStoneFaults = (walls) => walls.flatMap(({ place, view, areJointsSeen, photo, ours }) => {
  const [red, joints] = [ours.red / photo.red, ours.joints / photo.joints];
  return [
    ...(red > REDDER_BY ? [`too orange beside the stone, ${red.toFixed(2)} times the photo, at most ${REDDER_BY}`] : []),
    ...(red < 1 / REDDER_BY ? [`too gray beside the stone, ${red.toFixed(2)} times the photo`] : []),
    ...(areJointsSeen && joints < 1 / JOINTS_OFF_BY ? [`joints too dark, ${joints.toFixed(2)} times the photo, at least ${(1 / JOINTS_OFF_BY).toFixed(2)}`] : []),
    ...(areJointsSeen && joints > JOINTS_OFF_BY ? [`joints too light, ${joints.toFixed(2)} times the photo, at most ${JOINTS_OFF_BY}`] : []),
  ].map((fault) => `${place}, ${view}: ${fault}`);
});

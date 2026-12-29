import { shareAt } from "./daylightFaults.mjs";

const LUMINANCE = [0.2126, 0.7152, 0.0722];
const GRAIN_BLUR = 1.5;
const CLEANER_BY = 1.8;
const FEWEST_WALLS = 8;

const toLinear = Float64Array.from({ length: 256 }, (_, byte) => (byte / 255 <= 0.04045 ? byte / 255 / 12.92 : ((byte / 255 + 0.055) / 1.055) ** 2.4));
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

export function patchIn(pixels, size, [left, top, right, bottom]) {
  const [fromX, toX] = [left, right].map((share) => Math.floor((share * size.width) / 100));
  const [fromY, toY] = [top, bottom].map((share) => Math.floor((share * size.height) / 100));
  const [width, height] = [toX - fromX, toY - fromY];
  const colors = Array.from({ length: width * height }, (_, index) => {
    const pixel = ((fromY + Math.floor(index / width)) * size.width + fromX + (index % width)) * 4;
    return [0, 1, 2].map((channel) => toLinear[pixels[pixel + channel]]);
  });
  return { colors, width, height };
}

const yellowOf = ({ colors }) => shareAt(colors.map(([red]) => red), 0.5) / shareAt(colors.map(([, , blue]) => blue), 0.5);

function withoutSlope({ light, width, height }) {
  const [middleX, middleY, middle] = [(width - 1) / 2, (height - 1) / 2, mean(light)];
  const slope = (placeOf) => {
    const [product, square] = light.reduce(([sum, squares], value, index) => [sum + placeOf(index) * (value - middle), squares + placeOf(index) ** 2], [0, 0]);
    return square === 0 ? 0 : product / square;
  };
  const [fromLeft, fromTop] = [(index) => (index % width) - middleX, (index) => Math.floor(index / width) - middleY];
  const [across, down] = [slope(fromLeft), slope(fromTop)];
  return light.map((value, index) => value - middle - across * fromLeft(index) - down * fromTop(index));
}

export function blurred(light, { width, height, blur }) {
  const reach = Math.ceil(blur * 3);
  const weights = Array.from({ length: reach * 2 + 1 }, (_, step) => Math.exp(-((step - reach) ** 2) / (2 * blur ** 2)));
  const total = weights.reduce((sum, weight) => sum + weight, 0);
  const within = (value, count) => Math.min(count - 1, Math.max(0, value));
  const pass = (source, at) => source.map((_, index) => weights.reduce((sum, weight, step) => sum + weight * source[at(index % width, Math.floor(index / width), step - reach)], 0) / total);
  return pass(pass(light, (x, y, near) => y * width + within(x + near, width)), (x, y, near) => within(y + near, height) * width + x);
}

function stainsOf(patch) {
  const light = patch.colors.map((color) => color.reduce((sum, value, channel) => sum + value * LUMINANCE[channel], 0));
  const soft = blurred(withoutSlope({ ...patch, light }), { ...patch, blur: GRAIN_BLUR });
  return Math.sqrt(mean(soft.map((value) => value ** 2))) / mean(light);
}

export const stoneOf = (wall, paving) => ({ yellow: yellowOf(wall) / yellowOf(paving), stains: stainsOf(wall) });

export function stoneFaults(walls) {
  if (walls.length < FEWEST_WALLS) return [`only ${walls.length} walls with photos, at least ${FEWEST_WALLS} are needed`];
  const [low, high] = [0.25, 0.75].map((share) => shareAt(walls.map(({ photo }) => photo.yellow), share));
  const middle = shareAt(walls.map(({ ours }) => ours.yellow), 0.5);
  const color = middle > high ? "yellow" : middle < low ? "blue" : undefined;
  return [
    ...(color ? [`walls are too ${color} beside the paving: ${middle.toFixed(2)}, photos ${low.toFixed(2)} to ${high.toFixed(2)}`] : []),
    ...walls.filter(({ isStained }) => isStained).flatMap(({ place, view, material, photo, ours }) => {
      const share = ours.stains / photo.stains;
      if (share >= 1 / CLEANER_BY && share <= CLEANER_BY) return [];
      return [`${place}, ${view}, ${material}: too ${share < 1 ? "clean" : "dirty"}, ${share.toFixed(2)} times the photo`];
    }),
  ];
}

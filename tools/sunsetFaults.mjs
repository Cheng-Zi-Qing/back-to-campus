const GROUND_SHARE = { real: { darkest: 0.04, brightest: 0.16 }, drawn: { darkest: 0.12, brightest: 0.4 } };
const NEARLY_BLACK = 45;
const MOST_BLACK = { real: 1, drawn: 0.2 };
const EDGE = { reach: 3, step: 1.5, share: 0.8, high: 32 };
const MOST_UPRIGHT = 0.05;
const PALEST_SKY = 0.5;
const HIGHEST_SUN_DEGREES = 3.5;
const HIGH_SKY_DEGREES = 20;
const MOST_WARM_HIGH_SKY = 0.1;
const AWAY_DEGREES = 50;
const BRIGHTEST_CLOUD = 1;
const SAME_COLOR = 0.03;
const CLOUD_APART = 0.15;
const FEWEST_CLOUD_SAMPLES = 60;

const lightOf = ({ red, green, blue }) => 0.2126 * red + 0.7152 * green + 0.0722 * blue;
const linear = (value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
export const middleOf = (values) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)] ?? 0;
const percent = (share) => `${Math.round(share * 100)}%`;

export function patchOf(pixels) {
  return {
    light: middleOf(pixels.map(([red, green, blue]) => lightOf({ red: linear(red / 255), green: linear(green / 255), blue: linear(blue / 255) }))),
    saturation: middleOf(pixels.map((pixel) => (Math.max(...pixel) - Math.min(...pixel)) / Math.max(1, ...pixel))),
  };
}

const apart = (one, other) => ["red", "green", "blue"].reduce((sum, channel) => sum + Math.abs(one[channel] - other[channel]), 0);
const isSame = (one, other) => apart(one, other) < SAME_COLOR * (one.red + one.green + one.blue);
const timesSeen = (sample, seen) => seen.filter((other) => isSame(sample, other)).length;
const blueness = ({ red, blue }) => blue / (red + blue);
const clearest = (seen) => seen.map((sample) => ({ sample, times: timesSeen(sample, seen) })).toSorted((a, b) => b.times - a.times || blueness(b.sample) - blueness(a.sample))[0].sample;
const raysOf = (moments) => moments[0].samples.map((_, ray) => moments.map(({ samples }) => samples[ray]));

export function warmHighShare(moments) {
  const high = raysOf(moments).map(clearest).filter(({ elevation }) => elevation > HIGH_SKY_DEGREES);
  return high.filter(({ red, blue }) => red > blue).length / high.length;
}

export function cloudLight(moments) {
  const shares = raysOf(moments).filter(([{ degreesFromSun }]) => degreesFromSun > AWAY_DEGREES).flatMap((seen) => {
    const clear = clearest(seen);
    return seen.filter((sample) => apart(sample, clear) > CLOUD_APART * (clear.red + clear.green + clear.blue)).map((cloud) => lightOf(cloud) / lightOf(clear));
  });
  return shares.length < FEWEST_CLOUD_SAMPLES ? undefined : middleOf(shares);
}

export const blackShare = (pixels) => pixels.filter(([red, green, blue]) => 0.299 * red + 0.587 * green + 0.114 * blue < NEARLY_BLACK).length / pixels.length;

export function uprightEdges(pixels, width) {
  const lights = pixels.map(([red, green, blue]) => 0.299 * red + 0.587 * green + 0.114 * blue);
  const height = lights.length / width;
  const isEdge = (column, top) => {
    const steps = Array.from({ length: EDGE.high }, (_, row) => lights[(top + row) * width + column + EDGE.reach] - lights[(top + row) * width + column - EDGE.reach]);
    return [1, -1].some((side) => steps.filter((step) => step * side > EDGE.step).length >= EDGE.share * EDGE.high);
  };
  const tops = Array.from({ length: Math.floor(height / EDGE.high) }, (_, index) => index * EDGE.high);
  const columns = Array.from({ length: width - 2 * EDGE.reach }, (_, index) => index + EDGE.reach);
  return columns.filter((column) => tops.some((top) => isEdge(column, top))).length / columns.length;
}

export function sunsetFaults({ sky, ground, sunElevation, warmHigh, clouds, look = "real", black = 0, upright = 0 }) {
  const share = ground.light / sky.light;
  const { darkest, brightest } = GROUND_SHARE[look];
  return [
    share > brightest && `the ground is as bright as by day: ${share.toFixed(2)} of the sky, a sunset leaves at most ${brightest}`,
    share < darkest && `the ground is black: ${share.toFixed(2)} of the sky, walking needs ${darkest}`,
    sky.saturation < PALEST_SKY && `the sky around the sun is pale: saturation ${sky.saturation.toFixed(2)}, in the photos at least ${PALEST_SKY}`,
    sunElevation > HIGHEST_SUN_DEGREES && `the sun is still high: ${sunElevation.toFixed(1)}° up, at sunset under ${HIGHEST_SUN_DEGREES}°`,
    warmHigh > MOST_WARM_HIGH_SKY && `warm color fills the sky: ${percent(warmHigh)} of the clear sky above ${HIGH_SKY_DEGREES}° is redder than blue, it belongs to the horizon`,
    clouds !== undefined && clouds > BRIGHTEST_CLOUD && `clouds away from the sun glow: ${clouds.toFixed(2)} times as bright as the sky behind them`,
    black > MOST_BLACK[look] && `buildings cannot be made out: ${percent(black)} of what stands under the sky is nearly black, at most ${percent(MOST_BLACK[look])}`,
    upright > MOST_UPRIGHT && `the sky over the horizon has upright streaks across ${percent(upright)} of its width: the blocks of the compressed picture show, no cloud looks like that`,
  ].filter(Boolean);
}

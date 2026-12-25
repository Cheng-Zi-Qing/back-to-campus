const GROUND_SHARE = { real: { darkest: 0.09, brightest: 0.4 }, drawn: { darkest: 0.12, brightest: 0.45 } };
const NEARLY_BLACK = 45;
const MOST_BLACK = { real: 0.3, drawn: 0.2 };
const BURNING_SKY = { nearSunDegrees: 55, lowest: 5, highest: 35 };
const BURNING_CLOUDS = { fewest: 0.15, most: 0.5 };
const STREAK = { apart: 24, step: 2 };
const MOST_STREAKED = 0.05;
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

export function burningShare(moments) {
  const { nearSunDegrees, lowest, highest } = BURNING_SKY;
  const nearSun = moments.flatMap(({ samples }) => samples).filter(({ degreesFromSun, elevation }) => degreesFromSun < nearSunDegrees && elevation > lowest && elevation < highest);
  return nearSun.length === 0 ? undefined : nearSun.filter(({ red, blue }) => red > blue).length / nearSun.length;
}

export const blackShare = (pixels) => pixels.filter(([red, green, blue]) => 0.299 * red + 0.587 * green + 0.114 * blue < NEARLY_BLACK).length / pixels.length;

export function streakedShare(pixels, width) {
  const height = pixels.length / width;
  const columns = Array.from({ length: width }, (_, column) => {
    const lights = Array.from({ length: height }, (_, row) => pixels[row * width + column]).map(([red, green, blue]) => 0.299 * red + 0.587 * green + 0.114 * blue);
    return lights.reduce((sum, light) => sum + light, 0) / height;
  });
  const between = columns.slice(STREAK.apart, -STREAK.apart);
  return between.filter((light, index) => Math.abs(light - (columns[index] + columns[index + 2 * STREAK.apart]) / 2) > STREAK.step).length / between.length;
}

export function sunsetFaults({ sky, ground, sunElevation, warmHigh, clouds, burning, look = "real", black = 0, streaked = 0 }) {
  const share = ground.light / sky.light;
  const { darkest, brightest } = GROUND_SHARE[look];
  return [
    share > brightest && `the ground is as bright as by day: ${share.toFixed(2)} of the sky, a sunset leaves at most ${brightest}`,
    share < darkest && `the ground is black: ${share.toFixed(2)} of the sky, walking needs ${darkest}`,
    sky.saturation < PALEST_SKY && `the sky around the sun is pale: saturation ${sky.saturation.toFixed(2)}, in the photos at least ${PALEST_SKY}`,
    sunElevation > HIGHEST_SUN_DEGREES && `the sun is still high: ${sunElevation.toFixed(1)}° up, at sunset under ${HIGHEST_SUN_DEGREES}°`,
    warmHigh > MOST_WARM_HIGH_SKY && `warm color fills the sky: ${percent(warmHigh)} of the clear sky above ${HIGH_SKY_DEGREES}° is redder than blue, it belongs to the horizon`,
    clouds !== undefined && clouds > BRIGHTEST_CLOUD && `clouds away from the sun glow: ${clouds.toFixed(2)} times as bright as the sky behind them`,
    burning < BURNING_CLOUDS.fewest && `no clouds burn over the sunset: ${percent(burning)} of the low sky on that side is redder than blue, in the photos at least ${percent(BURNING_CLOUDS.fewest)}`,
    burning > BURNING_CLOUDS.most && `the whole sky burns over the sunset: ${percent(burning)} of the low sky on that side is redder than blue, in the photos at most ${percent(BURNING_CLOUDS.most)}`,
    black > MOST_BLACK[look] && `buildings cannot be made out: ${percent(black)} of what stands under the sky is nearly black, at most ${percent(MOST_BLACK[look])}`,
    streaked > MOST_STREAKED && `the sky right over the horizon is streaked across ${percent(streaked)} of its width: there the air is thickest and evens everything out`,
  ].filter(Boolean);
}

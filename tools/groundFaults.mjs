export const LEAST_APART = 8;
const LIGHT_OF = [0.2126, 0.7152, 0.0722];
const PAIRS = [["road", "walk"], ["walk", "yard"]];

const linear = (value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const middleOf = (values) => values.toSorted((a, b) => a - b)[Math.floor(values.length / 2)];

export function lightnessOf(pixels) {
  const light = pixels.map((pixel) => LIGHT_OF.reduce((sum, share, channel) => sum + share * linear(pixel[channel] / 255), 0));
  return Math.max(0, 116 * Math.cbrt(light.reduce((sum, value) => sum + value, 0) / light.length) - 16);
}

export const lookOf = (patches) => (patches.length === 0 ? undefined : middleOf(patches.map(lightnessOf)));

export const mixedUp = (looks) =>
  PAIRS.filter(([one, other]) => looks[one] !== undefined && looks[other] !== undefined && Math.abs(looks[one] - looks[other]) < LEAST_APART)
    .map(([one, other]) => `${one} and ${other} look the same from above: lightness ${looks[one].toFixed(0)} and ${looks[other].toFixed(0)}, at least ${LEAST_APART} apart`);

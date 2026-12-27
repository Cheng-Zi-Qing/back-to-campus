const LUMINANCE = [0.2126, 0.7152, 0.0722];
const FEWEST_PAIRS = 8;
const LOW_SUN_DEGREES = { lowest: 3, highest: 5 };
const CLEAR_AIR = { above: 127.5, lostPerAirMass: 0.21, darkestSky: 0.8, sky: 15.5 };
const LOW = 0.25;
const HIGH = 0.75;

const brightness = (color) => color.reduce((sum, channel, index) => sum + channel * LUMINANCE[index], 0);
const warmth = ([red, , blue]) => red / blue;

export const sunShare = ({ sun, shade }) => brightness(sun) / brightness(shade);
export const warmShift = ({ sun, shade }) => warmth(sun) / warmth(shade);

export function shareAt(values, share) {
  const sorted = values.toSorted((a, b) => a - b);
  const place = (sorted.length - 1) * share;
  const [below, above] = [sorted[Math.floor(place)], sorted[Math.ceil(place)]];
  return below + (above - below) * (place - Math.floor(place));
}

const spreadOf = (values) => ({ low: shareAt(values, LOW), middle: shareAt(values, 0.5), high: shareAt(values, HIGH) });
export const daylightOf = (pairs) => ({ share: spreadOf(pairs.map(sunShare)), shift: spreadOf(pairs.map(warmShift)) });

const range = ({ low, high }) => `${low.toFixed(1)} to ${high.toFixed(1)}`;

export function daylightFaults(photos, ours) {
  if (photos.length < FEWEST_PAIRS) return [`only ${photos.length} pairs from photos, at least ${FEWEST_PAIRS} are needed`];
  if (ours.length === 0) return ["no patch of ours was measured"];
  const [seen, made] = [daylightOf(photos), daylightOf(ours)];
  const contrast = made.share.middle;
  const shift = made.shift.middle;
  return [
    ...(contrast < seen.share.low ? [`shade is too bright beside the sun: sunlit is ${contrast.toFixed(1)} times the shade, photos ${range(seen.share)}`] : []),
    ...(contrast > seen.share.high ? [`shade is too dark beside the sun: sunlit is ${contrast.toFixed(1)} times the shade, photos ${range(seen.share)}`] : []),
    ...(shift > seen.shift.high ? [`shade is too blue beside the sun: ${shift.toFixed(1)}, photos ${range(seen.shift)}`] : []),
    ...(shift < seen.shift.low ? [`shade is too warm beside the sun: ${shift.toFixed(1)}, photos ${range(seen.shift)}`] : []),
  ];
}

const sineOf = (degrees) => Math.sin((degrees * Math.PI) / 180);
const airMassAt = (degrees) => 1 / (sineOf(degrees) + 0.50572 * (degrees + 6.07995) ** -1.6364);

export function clearAirAt(degrees) {
  const { above, lostPerAirMass, darkestSky, sky } = CLEAR_AIR;
  return { sun: above * Math.exp(-lostPerAirMass * airMassAt(degrees)), sky: darkestSky + sky * Math.sqrt(sineOf(degrees)) };
}

export function wallShareAt(degrees) {
  const { sun, sky } = clearAirAt(degrees);
  const onWall = sky / 2;
  return (sun * Math.sqrt(1 - sineOf(degrees) ** 2) + onWall) / onWall;
}

export const lowSunRange = () => ({ low: wallShareAt(LOW_SUN_DEGREES.lowest), high: wallShareAt(LOW_SUN_DEGREES.highest) });

export function sunsetLightFaults(ours) {
  if (ours.length === 0) return ["no wall in the evening sun was measured"];
  const range = lowSunRange();
  const share = shareAt(ours.map(sunShare), 0.5);
  if (share >= range.low && share <= range.high) return [];
  const fault = share < range.low ? "the evening sun hardly shows on the walls" : "the evening sun burns out the walls";
  return [`${fault}: ${share.toFixed(1)} times the light without it, computed ${range.low.toFixed(1)} to ${range.high.toFixed(1)}`];
}

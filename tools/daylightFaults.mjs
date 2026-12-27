const LUMINANCE = [0.2126, 0.7152, 0.0722];
const FEWEST_PAIRS = 8;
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

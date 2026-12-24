const LEFT_AT_500_METERS = 0.75;
const FAR_METERS = 500;
const SUN_SHOWN_SHARE = 0.9;
const BRIGHTEST_SHARE = 0.995;
const BESIDE_SUN_DEGREES = 10;
const CLOUD_LIFT = 1.25;
const FEWEST_CLOUD_SAMPLES = 60;
const BAND_DEGREES = 40;
const LEAST_COOLING = 0.5;
const ALLOWED_WARMING = 0.1;

const MOST_SHADOW_DEGREES = 3;

const warmthOf = ({ red, blue }) => Math.log((red + 0.01) / (blue + 0.01));
const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;

export const colorLeft = (density, meters = FAR_METERS) => Math.exp(-((density * meters) ** 2));

export const shadowFault = (degrees) => (degrees <= MOST_SHADOW_DEGREES ? undefined : `shadows do not fall away from the sun: the light comes from ${degrees.toFixed(1)}° beside it`);

export function hazeFault({ density, height }) {
  const left = colorLeft(density);
  return left >= LEFT_AT_500_METERS ? undefined : `gray distance: from ${Math.round(height)} m up only ${Math.round(left * 100)}% of the color is left at ${FAR_METERS} m`;
}

const MOST_OTHER_COLOR = 0.25;
const MIRROR_BAND_DEGREES = 30;

export function mirrorDifference({ seen, mirrored }) {
  const bandOf = ({ degreesFromSun, elevation }) => `${Math.floor(degreesFromSun / MIRROR_BAND_DEGREES)},${Math.floor(elevation / MIRROR_BAND_DEGREES)}`;
  const isAbove = ({ elevation, degreesFromSun }) => elevation > 0 && degreesFromSun > BESIDE_SUN_DEGREES;
  const colorOf = (samples) => warmthOf({ red: mean(samples.map(({ red }) => red)), blue: mean(samples.map(({ blue }) => blue)) });
  const inMirror = Map.groupBy(mirrored.filter(isAbove), bandOf);
  return mean([...Map.groupBy(seen.filter(isAbove), bandOf)].map(([band, samples]) => Math.abs(colorOf(samples) - colorOf(inMirror.get(band) ?? samples))));
}

export function mirrorFault(skies) {
  const difference = mirrorDifference(skies);
  return difference <= MOST_OTHER_COLOR ? undefined : `windows mirror another sky than the one overhead: its colors are ${difference.toFixed(2)} away`;
}

export function sunShownShare(moments) {
  const isShown = ({ sun, samples }) => {
    const others = samples.filter(({ degreesFromSun }) => degreesFromSun > BESIDE_SUN_DEGREES).map(({ red, green, blue }) => (red + green + blue) / 3).toSorted((a, b) => a - b);
    return sun >= others[Math.floor(BRIGHTEST_SHARE * (others.length - 1))];
  };
  return moments.filter(isShown).length / moments.length;
}

export function sunFault(moments) {
  const share = sunShownShare(moments);
  return share >= SUN_SHOWN_SHARE ? undefined : `clouds cover the sun: it is the brightest thing in only ${Math.round(share * 100)}% of the moments looked at`;
}

export function cloudWarmth(moments) {
  const rays = moments[0].samples.map((_, ray) => moments.map(({ samples }) => samples[ray]));
  const clouds = rays.flatMap((seen) => {
    const clear = Math.min(...seen.map(({ red }) => red));
    return seen.filter(({ red }) => red > clear * CLOUD_LIFT + 0.02);
  });
  const bands = Map.groupBy(clouds, ({ degreesFromSun }) => Math.floor(degreesFromSun / BAND_DEGREES));
  return [...bands].toSorted(([a], [b]) => a - b).filter(([, members]) => members.length >= FEWEST_CLOUD_SAMPLES).map(([band, members]) => ({ from: band * BAND_DEGREES, warmth: mean(members.map(warmthOf)) }));
}

export function colorFault(moments) {
  const bands = cloudWarmth(moments);
  if (bands.length < 3) return undefined;
  const cooling = bands[0].warmth - bands.at(-1).warmth;
  const isStepwise = bands.slice(1).every(({ warmth }, index) => warmth <= bands[index].warmth + ALLOWED_WARMING);
  if (cooling >= LEAST_COOLING && isStepwise) return undefined;
  return `sunset clouds do not cool away from the sun: warmth ${bands.map(({ from, warmth }) => `${from}° ${warmth.toFixed(2)}`).join(", ")}`;
}

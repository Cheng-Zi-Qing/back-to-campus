const WHITE = [0.95047, 1, 1.08883];
const HUE_DEGREES = 14;
const HUE_DEGREES_IN_OTHER_LIGHT = 26;
const GRAY_CHROMA = 9;
const CHROMA_RATIO = 1.45;
const CHROMA_RATIO_IN_OTHER_LIGHT = 2.3;
const CHROMA_STEP = 8;
const LIGHTNESS_STEP = 14;

const linear = (channel) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
const curved = (share) => (share > 0.008856 ? Math.cbrt(share) : 7.787 * share + 16 / 116);

export function labOfLight([red, green, blue]) {
  const [x, y, z] = [
    0.4124 * red + 0.3576 * green + 0.1805 * blue,
    0.2126 * red + 0.7152 * green + 0.0722 * blue,
    0.0193 * red + 0.1192 * green + 0.9505 * blue,
  ].map((value, index) => curved(value / WHITE[index]));
  return { lightness: 116 * y - 16, a: 500 * (x - y), b: 200 * (y - z) };
}

export function labOf(color) {
  const { lightness, a, b } = labOfLight([1, 3, 5].map((start) => linear(Number.parseInt(color.slice(start, start + 2), 16) / 255)));
  return { lightness, chroma: Math.hypot(a, b), hue: (Math.atan2(b, a) * 180) / Math.PI };
}

export const colorOf = (channels) => `#${channels.map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`;

export function surfaceFaults(surfaces) {
  return surfaces.flatMap(({ view, name, seen, ours, isOtherLight = false }) => {
    if (seen === undefined || ours === undefined) return [{ view, name, detail: "not measured: the photo of this side is not on this machine, or the surface has no box" }];
    const differences = differencesOf(labOf(seen), labOf(ours), isOtherLight);
    return differences.length === 0 ? [] : [{ view, name, detail: `photo ${seen}, ours ${ours}: ours is ${differences.join(", ")}` }];
  });
}

function differencesOf(photo, ours, isOtherLight) {
  const lighter = ours.lightness - photo.lightness;
  const turned = Math.abs(((ours.hue - photo.hue + 540) % 360) - 180);
  const isColored = Math.min(photo.chroma, ours.chroma) >= GRAY_CHROMA;
  const stronger = ours.chroma - photo.chroma;
  const isFarInChroma = Math.abs(stronger) > CHROMA_STEP && Math.max(ours.chroma, photo.chroma) / Math.max(1, Math.min(ours.chroma, photo.chroma)) > (isOtherLight ? CHROMA_RATIO_IN_OTHER_LIGHT : CHROMA_RATIO);
  return [
    ...(!isOtherLight && Math.abs(lighter) > LIGHTNESS_STEP ? [`${Math.abs(lighter).toFixed(0)} ${lighter > 0 ? "lighter" : "darker"}`] : []),
    ...(isFarInChroma ? [stronger > 0 ? "more saturated" : "grayer"] : []),
    ...(isColored && turned > (isOtherLight ? HUE_DEGREES_IN_OTHER_LIGHT : HUE_DEGREES) ? [`${turned.toFixed(0)} degrees off in hue`] : []),
  ];
}

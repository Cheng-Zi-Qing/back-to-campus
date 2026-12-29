import { shareAt } from "./daylightFaults.mjs";
import { labOfLight } from "./surfaceFaults.mjs";

const TOO_DARK_TO_MAKE_OUT = 18;
const MOST_DARK_IN_A_VIEW = { real: 0.4, drawn: 0.3 };
const FEWEST_VIEWS = 12;
const LISTED = 6;
const linear = (byte) => (byte / 255 <= 0.04045 ? byte / 255 / 12.92 : ((byte / 255 + 0.055) / 1.055) ** 2.4);
const percent = (share) => `${Math.round(share * 100)}%`;

export function seenIn(pixels) {
  const lights = pixels.map((pixel) => labOfLight(pixel.map(linear)).lightness);
  return { dark: lights.filter((light) => light < TOO_DARK_TO_MAKE_OUT).length / lights.length, middle: shareAt(lights, 0.5) };
}

export const middleView = (views) => ({ dark: shareAt(views.map(({ dark }) => dark), 0.5), middle: shareAt(views.map(({ middle }) => middle), 0.5) });

export function visibilityFaults(views, { look, time, leastMiddle }) {
  if (views.length < FEWEST_VIEWS) return [`${look} ${time}: only ${views.length} views, at least ${FEWEST_VIEWS} are needed`];
  const { middle } = middleView(views);
  const hidden = views.filter(({ dark }) => dark > MOST_DARK_IN_A_VIEW[look]).toSorted((one, other) => other.dark - one.dark);
  return [
    ...(middle < leastMiddle ? [`${look} ${time}: the campus is too dark as a whole: lightness ${middle.toFixed(1)}, at least ${leastMiddle}`] : []),
    ...hidden.slice(0, LISTED).map(({ place, facing, dark }) => `${look} ${time}: ${percent(dark)} cannot be made out from ${place}, facing ${facing}`),
    ...(hidden.length > LISTED ? [`${look} ${time}: ${hidden.length - LISTED} more views like these`] : []),
  ];
}

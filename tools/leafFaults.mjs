import { labOf } from "./surfaceFaults.mjs";

const EVERGREENS = ["evergreen", "pine", "spruce", "shrub"];
const WIDE_CROWN_METERS = 3;
const HUE_MARGIN = 8;
const MOST_ODD_SHARE = 0.03;

export function crownSpots(trees, most) {
  const wide = trees.filter(({ species, crownRadius }) => !EVERGREENS.includes(species) && crownRadius >= WIDE_CROWN_METERS);
  const step = Math.max(1, Math.ceil(wide.length / most));
  return wide.filter((_, index) => index % step === 0).map(({ x, z }) => ({ x, z }));
}

export function leafFaults(crowns, { season, hues: [least, most] }) {
  if (crowns.length === 0) return ["no broadleaf crown was seen"];
  const odd = crowns.filter(({ color }) => labOf(color).hue < least - HUE_MARGIN || labOf(color).hue > most + HUE_MARGIN);
  if (odd.length <= crowns.length * MOST_ODD_SHARE) return [];
  const { x, z, color } = odd[0];
  return [`${odd.length} of ${crowns.length} broadleaf crowns are not the green of ${season}, for example ${Math.round(x)},${Math.round(z)}: ${color}, hue ${labOf(color).hue.toFixed(0)}, seen ${least} to ${most}`];
}

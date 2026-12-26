import { Color } from "three";
import { WEATHER, weatherOf } from "../atmosphere/weather";
import type { TimeOfDay } from "../atmosphere/weather";
import type { WaterSurface } from "../world/water";
import type { LeafLight } from "../world/trees";
import type { Look } from "./look";
import type { Skies } from "./skies";

type Glowing = Readonly<{ setGlow: (strength: number) => void }>;
type Lit = Readonly<{ water: WaterSurface; leafLight: LeafLight; bloom: { strength: number }; lamps: Glowing; windowLights: Glowing; floodlights: Glowing }>;
export type Lighting = Readonly<{ time: () => TimeOfDay; change: (next: TimeOfDay) => Promise<void>; other: () => Promise<void>; again: () => Promise<void>; shaftsNow: () => number }>;

export function createLighting(skies: Skies, { water, leafLight, bloom, lamps, windowLights, floodlights }: Lit, look: () => Look): Lighting {
  const { atmosphere } = skies;
  let time: TimeOfDay = "day";

  async function change(next: TimeOfDay): Promise<void> {
    time = next;
    if (next === "sunset") await skies.prepareSunset();
    if (time !== next) return;
    const isDrawn = look() === "drawn";
    atmosphere.setTime(next, look());
    const dimmed = isDrawn ? (WEATHER[next].drawn.light ?? 1) : 1;
    skies.drawn()?.show(isDrawn);
    if (isDrawn) {
      atmosphere.hideSky();
      atmosphere.dimBy(dimmed);
      skies.drawn()?.setTime(next);
    }
    const { water: river, glow } = weatherOf(look())[next];
    water.setSun({ direction: atmosphere.visibleSun, color: atmosphere.sun.color.clone().multiplyScalar(river.sunStrength), bodyLight: new Color(...river.bodyLight), bleach: river.bleach });
    leafLight.color.copy(atmosphere.sun.color).multiplyScalar(glow.leaves * dimmed);
    bloom.strength = glow.bloom;
    lamps.setGlow(glow.lamps);
    windowLights.setGlow(glow.windows);
    floodlights.setGlow(glow.floodlights);
    document.body.dataset["lighting"] = next;
  }

  return { change, time: () => time, other: () => change(time === "day" ? "sunset" : "day"), again: () => change(time), shaftsNow: () => weatherOf(look())[time].glow.shafts };
}

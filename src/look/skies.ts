import { NoColorSpace, SRGBColorSpace } from "three";
import type { Scene, Texture, WebGLRenderer } from "three";
import { createAtmosphere } from "../atmosphere/atmosphere";
import type { Atmosphere } from "../atmosphere/atmosphere";
import { loadSkyPicture } from "../atmosphere/skyPanorama";
import { WEATHER } from "../atmosphere/weather";
import { createDrawnSky, PAINTED_CLOUDS_URL } from "./drawnSky";
import type { DrawnSky } from "./drawnSky";

export type Skies = Readonly<{ atmosphere: Atmosphere; drawn: () => DrawnSky | undefined; prepareDrawn: () => Promise<void>; prepareSunset: () => Promise<void>; blow: (seconds: number) => void }>;

export const loadDaySky = (): Promise<Texture> => loadSkyPicture(WEATHER.day.sky.url, SRGBColorSpace);

export function createSkies(renderer: WebGLRenderer, { scene, day, visitSeed }: Readonly<{ scene: Scene; day: Texture; visitSeed: number }>): Skies {
  const atmosphere = createAtmosphere(scene, renderer);
  atmosphere.addTime("day", day);
  let sunset: Promise<void> | undefined;
  let drawnSky: DrawnSky | undefined;
  return {
    atmosphere,
    drawn: () => drawnSky,
    prepareSunset: () => (sunset ??= loadSkyPicture(WEATHER.sunset.sky.url, SRGBColorSpace).then((picture) => atmosphere.addTime("sunset", picture))),
    prepareDrawn: async () => {
      drawnSky ??= createDrawnSky(scene, { sunDirection: atmosphere.visibleSun, clouds: await loadSkyPicture(PAINTED_CLOUDS_URL, NoColorSpace), visitSeed });
    },
    blow: (seconds) => {
      atmosphere.blow(seconds);
      drawnSky?.blow(seconds);
    },
  };
}

import type { SunAngles } from "../sunset/sunDirection";
import { SUN_ANGLES } from "../sunset/sunsetPalette";

export type TimeOfDay = "day" | "sunset";
type Rgb = readonly [number, number, number];

export type LowSunClouds = Readonly<{ lit: CloudStops; shaded: CloudStops }>;
type CloudStops = readonly [besideSun: number, near: number, across: number, far: number, opposite: number];

export type DrawnPalette = Readonly<{ top: number; low: number; cloud: number; cloudShade: number; glow: number; glowReach: number; sun: number; haze: number; hazeDensity: number; brightness: number; cloudsAcross: number; lowSunClouds?: LowSunClouds }>;

export type Weather = Readonly<{
  sky: Readonly<{ url: string; sunAcross: number }>;
  drawn: DrawnPalette;
  visibleSun: SunAngles;
  sun: Readonly<{ color: number; intensity: number; elevationDegrees: number }>;
  fill: Readonly<{ fromSky: number; fromGround: number; intensity: number }>;
  skyIntensity: number;
  exposure: number;
  haze: Readonly<{ color: number; density: number }>;
  water: Readonly<{ sunStrength: number; bodyLight: Rgb }>;
  glow: Readonly<{ leaves: number; lamps: number; windows: number; bloom: number; shafts: number }>;
}>;

const DAY_SUN = { azimuthDegrees: 144, elevationDegrees: 47 } as const;

export const WEATHER: Readonly<Record<TimeOfDay, Weather>> = {
  day: {
    sky: { url: "/sky/sunny_cumulus.jpg", sunAcross: 0.594 },
    drawn: { top: 0x62a9d8, low: 0xc9ebf0, cloud: 0xffffff, cloudShade: 0x9cc3e0, glow: 0xfff6dc, glowReach: 0.25, sun: 0xfffbe8, haze: 0xc2e6ee, hazeDensity: 0.0009, brightness: 1.5, cloudsAcross: 0.594 },
    visibleSun: DAY_SUN,
    sun: { color: 0xffebcf, intensity: 4.7, elevationDegrees: DAY_SUN.elevationDegrees },
    fill: { fromSky: 0x3f5f8c, fromGround: 0xb9ab90, intensity: 2.2 },
    skyIntensity: 0.5,
    exposure: 0.6,
    haze: { color: 0xb4cde6, density: 0.0004 },
    water: { sunStrength: 1.2, bodyLight: [1, 1, 1] },
    glow: { leaves: 2.4, lamps: 0.15, windows: 0, bloom: 0.03, shafts: 0 },
  },
  sunset: {
    sky: { url: "/sky/evening_scattered.jpg", sunAcross: 0.598 },
    drawn: { top: 0x2a62c0, low: 0x8fa4dc, cloud: 0xec8fa6, cloudShade: 0x7a74c0, glow: 0xff9a5c, glowReach: 1, sun: 0xffe2b8, haze: 0x7f8fc8, hazeDensity: 0.0009, brightness: 0.95, cloudsAcross: 0.2,
      lowSunClouds: { lit: [0xffedc4, 0xffd09a, 0xf9a596, 0xdc9cb6, 0xa49fd6], shaded: [0xeba27a, 0xd08a8c, 0xa283b0, 0x7f80bc, 0x6a7cba] } },
    visibleSun: SUN_ANGLES,
    sun: { color: 0xffcbb4, intensity: 2.7, elevationDegrees: 6 },
    fill: { fromSky: 0xb9b2b4, fromGround: 0x55504e, intensity: 1.3 },
    skyIntensity: 0.72,
    exposure: 1,
    haze: { color: 0x7f86b4, density: 0.0007 },
    water: { sunStrength: 3.4, bodyLight: [0.42, 0.3, 0.36] },
    glow: { leaves: 0.8, lamps: 1.7, windows: 0.62, bloom: 0.14, shafts: 0.35 },
  },
};

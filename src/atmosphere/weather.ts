import { pictureAddress } from "../assets/pictureAddress";
import type { Look } from "../look/look";
import type { SunAngles } from "../sunset/sunDirection";
import { SUN_ANGLES } from "../sunset/sunsetPalette";

export type TimeOfDay = "day" | "sunset";
type Rgb = readonly [number, number, number];

export type LowSunClouds = Readonly<{ lit: CloudStops; shaded: CloudStops }>;
type CloudStops = readonly [besideSun: number, near: number, across: number, far: number, opposite: number];

export type DrawnPalette = Readonly<{ top: number; low: number; cloud: number; cloudShade: number; glow: number; glowReach: number; sun: number; light?: number; haze: number; hazeDensity: number; brightness: number; cloudsAcross: number; ownLight?: Light; lowSunClouds?: LowSunClouds }>;

export type Weather = Readonly<{
  sky: Readonly<{ url: string; sunAcross: number }>;
  drawn: DrawnPalette;
  visibleSun: SunAngles;
  sun: Readonly<{ color: number; intensity: number; elevationDegrees: number }>;
  fill: Readonly<{ fromSky: number; fromGround: number; intensity: number }>;
  skyIntensity: number;
  exposure: number;
  haze: Readonly<{ color: number; density: number }>;
  water: Readonly<{ sunStrength: number; bodyLight: Rgb; bleach: number }>;
  glow: Readonly<{ leaves: number; lamps: number; windows: number; bloom: number; shafts: number; floodlights: number }>;
}>;

type Light = Pick<Weather, "sun" | "fill" | "skyIntensity" | "water" | "glow">;

const DAY_SUN = { azimuthDegrees: 144, elevationDegrees: 47 } as const;

export const WEATHER: Readonly<Record<TimeOfDay, Weather>> = {
  day: {
    sky: { url: pictureAddress("/sky/sunny_cumulus.jpg"), sunAcross: 0.594 },
    drawn: { top: 0x62a9d8, low: 0xc9ebf0, cloud: 0xffffff, cloudShade: 0x9cc3e0, glow: 0xfff6dc, glowReach: 0.25, sun: 0xfffbe8, haze: 0xc2e6ee, hazeDensity: 0.0009, brightness: 1.5, cloudsAcross: 0.594,
      ownLight: {
        sun: { color: 0xffebcf, intensity: 4.7, elevationDegrees: DAY_SUN.elevationDegrees },
        fill: { fromSky: 0x3f5f8c, fromGround: 0xb9ab90, intensity: 2.2 },
        skyIntensity: 1,
        water: { sunStrength: 1.2, bodyLight: [1, 1, 1], bleach: 0 },
        glow: { leaves: 2.4, lamps: 0.15, windows: 0, bloom: 0.03, shafts: 0, floodlights: 0 },
      } },
    visibleSun: DAY_SUN,
    sun: { color: 0xfff0dc, intensity: 9.4, elevationDegrees: DAY_SUN.elevationDegrees },
    fill: { fromSky: 0xc0ac90, fromGround: 0xcdb795, intensity: 1.65 },
    skyIntensity: 0.5,
    exposure: 0.6,
    haze: { color: 0xb4cde6, density: 0.0004 },
    water: { sunStrength: 1.2, bodyLight: [0.93, 0.93, 0.93], bleach: 0 },
    glow: { leaves: 2.4, lamps: 0.15, windows: 0, bloom: 0.03, shafts: 0, floodlights: 0 },
  },
  sunset: {
    sky: { url: pictureAddress("/sky/evening_scattered.jpg"), sunAcross: 0.598 },
    drawn: { top: 0x1b4596, low: 0x5a7ec6, cloud: 0xec8fa6, cloudShade: 0x7a74c0, glow: 0xff7c2e, glowReach: 1, sun: 0xffa050, light: 0.95, haze: 0x4e5886, hazeDensity: 0.0009, brightness: 1.25, cloudsAcross: 0.2,
      lowSunClouds: { lit: [0xffb45c, 0xff8448, 0xb2566e, 0x4e4a7c, 0x323f76], shaded: [0x9c5040, 0x5c3f62, 0x3c3868, 0x2a3464, 0x20305c] },
      ownLight: {
        sun: { color: 0xffb08a, intensity: 0.8, elevationDegrees: 5 },
        fill: { fromSky: 0x9aa4c4, fromGround: 0x4a4a56, intensity: 0.45 },
        skyIntensity: 0.29,
        water: { sunStrength: 9, bodyLight: [0.13, 0.11, 0.15], bleach: 0 },
        glow: { leaves: 0.8, lamps: 1.7, windows: 0.62, bloom: 0.14, shafts: 0.35, floodlights: 0.8 },
      } },
    visibleSun: SUN_ANGLES,
    sun: { color: 0xff9f70, intensity: 2.7, elevationDegrees: 5 },
    fill: { fromSky: 0xa8a49e, fromGround: 0xccc0b8, intensity: 1.55 },
    skyIntensity: 0.2,
    exposure: 1,
    haze: { color: 0x4d5680, density: 0.0007 },
    water: { sunStrength: 9, bodyLight: [0.27, 0.27, 0.4], bleach: 2.5 },
    glow: { leaves: 1.6, lamps: 2.4, windows: 0.95, bloom: 0.11, shafts: 0.22, floodlights: 1 },
  },
};

export const weatherOf = (look: Look): Readonly<Record<TimeOfDay, Weather>> =>
  look === "real" ? WEATHER : { day: { ...WEATHER.day, ...WEATHER.day.drawn.ownLight }, sunset: { ...WEATHER.sunset, ...WEATHER.sunset.drawn.ownLight } };

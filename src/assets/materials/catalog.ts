import { Color, SRGBColorSpace } from "three";
export type Rgb = readonly [red: number, green: number, blue: number];
export type SurfaceSpec = Readonly<{ file: string; tileMeters: number; averageColor: Rgb; targetColor: Rgb }>;

export const SURFACES = {
  memorialUnionBrick: { file: "red_brick_03", tileMeters: 1, averageColor: [106, 83, 75], targetColor: [108, 74, 66] },
  mallBrick: { file: "red_brick_03", tileMeters: 1, averageColor: [106, 83, 75], targetColor: [148, 103, 84] },
  charcoalBrick: { file: "red_brick_03", tileMeters: 1, averageColor: [106, 83, 75], targetColor: [58, 54, 53] },
  sidewalk: { file: "brushed_concrete", tileMeters: 2.5, averageColor: [106, 99, 88], targetColor: [176, 166, 148] },
  asphalt: { file: "asphalt_04", tileMeters: 4, averageColor: [134, 129, 126], targetColor: [92, 91, 90] },
  bark: { file: "bark_brown_02", tileMeters: 1, averageColor: [95, 86, 64], targetColor: [95, 86, 72] },
} as const satisfies Readonly<Record<string, SurfaceSpec>>;

export type SurfaceName = keyof typeof SURFACES;
export type SurfaceMap = "color" | "normal" | "rough";

export const surfaceUrl = (name: SurfaceName, map: SurfaceMap): string => `/textures/${SURFACES[name].file}_${map}.jpg`;

export const LAWN_COLORS = { shade: [84, 85, 56], body: [124, 128, 92], sunlit: [168, 168, 128], dry: [186, 170, 122] } as const satisfies Readonly<Record<string, Rgb>>;

export const linearColor = ([red, green, blue]: Rgb): Color => new Color().setRGB(red / 255, green / 255, blue / 255, SRGBColorSpace);

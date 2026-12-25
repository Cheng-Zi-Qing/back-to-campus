import type { Rgb } from "./catalog";

export type Season = "spring" | "autumn";
export const SEASON: Season = "spring";

type LawnColors = Readonly<{ shade: Rgb; body: Rgb; sunlit: Rgb; dry: Rgb; dryShare: number }>;
export const LAWN_IN_SEASON = {
  spring: { shade: [58, 82, 30], body: [100, 132, 52], sunlit: [146, 174, 84], dry: [168, 172, 100], dryShare: 0.02 },
  autumn: { shade: [84, 85, 56], body: [124, 128, 92], sunlit: [168, 168, 128], dry: [186, 170, 122], dryShare: 0.07 },
} as const satisfies Readonly<Record<Season, LawnColors>>;

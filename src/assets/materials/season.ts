import type { Rgb } from "./catalog";

export type Season = "spring" | "autumn";
export const SEASON: Season = "spring";

type LawnColors = Readonly<{ shade: Rgb; body: Rgb; sunlit: Rgb; dry: Rgb; dryShare: number }>;
export const LAWN_IN_SEASON = {
  spring: { shade: [58, 82, 30], body: [100, 132, 52], sunlit: [146, 174, 84], dry: [168, 172, 100], dryShare: 0.02 },
  autumn: { shade: [84, 85, 56], body: [124, 128, 92], sunlit: [168, 168, 128], dry: [186, 170, 122], dryShare: 0.07 },
} as const satisfies Readonly<Record<Season, LawnColors>>;

type BroadleafColors = Readonly<Record<"maple" | "oak" | "elm" | "honeylocust" | "ginkgo", readonly number[]>>;
export const LEAVES_IN_SEASON = {
  spring: {
    maple: [0x4f6e30, 0x587834, 0x4a662e, 0x618038],
    oak: [0x456229, 0x4e6b2d, 0x58752f, 0x3f5a28],
    elm: [0x587636, 0x638239, 0x4f6e33, 0x6b8a3e],
    honeylocust: [0x74903c, 0x7f9a42, 0x6a8638],
    ginkgo: [0x6f8f3c, 0x7b9a44, 0x668538],
  },
  autumn: {
    maple: [0x9c5a2c, 0xa8702f, 0x8f7a34, 0x6f7a35, 0x8a4a2c],
    oak: [0x59702f, 0x64752f, 0x6f6f30, 0x7f6a30],
    elm: [0x66793a, 0x75803b, 0x8d8638, 0x5c7236],
    honeylocust: [0xa8a03c, 0xb7a53b, 0x93983f, 0xbfa437],
    ginkgo: [0xd6b02c, 0xdfb92f, 0xc9b03a, 0xcdb545],
  },
} as const satisfies Readonly<Record<Season, BroadleafColors>>;

export const HAS_FALLEN_LEAVES: Readonly<Record<Season, boolean>> = { spring: false, autumn: true };

export const DRAWN_LEAF_LIGHT: Readonly<Record<Season, readonly [red: number, green: number, blue: number]>> = { spring: [1.22, 1.34, 1.2], autumn: [1.55, 1.3, 1.25] };

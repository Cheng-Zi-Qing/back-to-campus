export type LeafShape = "oval" | "lobed" | "fan" | "leaflet" | "needle";
export type ProfilePoint = readonly [rise: number, spread: number];
export type TreeRecipe = Readonly<{
  profile: readonly ProfilePoint[];
  clumps: number;
  clumpSize: number;
  spraysPerClump: number;
  spraySize: number;
  leaf: LeafShape;
  limbLean: readonly [number, number];
  colors: readonly number[];
}>;

export const TREE_RECIPES = {
  maple: {
    profile: [[0.2, 0.35], [0.32, 0.85], [0.5, 1], [0.7, 0.86], [0.88, 0.5], [1, 0.08]],
    clumps: 34, clumpSize: 0.3, spraysPerClump: 17, spraySize: 0.17, leaf: "lobed", limbLean: [0.5, 0.95],
    colors: [0x9c5a2c, 0xa8702f, 0x8f7a34, 0x6f7a35, 0x8a4a2c],
  },
  oak: {
    profile: [[0.17, 0.45], [0.3, 0.95], [0.48, 1], [0.7, 0.92], [0.88, 0.6], [1, 0.15]],
    clumps: 38, clumpSize: 0.3, spraysPerClump: 17, spraySize: 0.17, leaf: "lobed", limbLean: [0.7, 1.2],
    colors: [0x59702f, 0x64752f, 0x6f6f30, 0x7f6a30],
  },
  elm: {
    profile: [[0.28, 0.3], [0.45, 0.7], [0.65, 1], [0.82, 0.9], [0.95, 0.5], [1, 0.15]],
    clumps: 34, clumpSize: 0.3, spraysPerClump: 16, spraySize: 0.16, leaf: "oval", limbLean: [0.35, 0.65],
    colors: [0x66793a, 0x75803b, 0x8d8638, 0x5c7236],
  },
  honeylocust: {
    profile: [[0.26, 0.35], [0.42, 0.85], [0.6, 1], [0.8, 0.88], [0.94, 0.5], [1, 0.12]],
    clumps: 36, clumpSize: 0.32, spraysPerClump: 17, spraySize: 0.18, leaf: "leaflet", limbLean: [0.5, 0.9],
    colors: [0xa8a03c, 0xb7a53b, 0x93983f, 0xbfa437],
  },
  ginkgo: {
    profile: [[0.14, 0.3], [0.28, 0.9], [0.42, 1], [0.6, 0.78], [0.78, 0.5], [0.92, 0.24], [1, 0.05]],
    clumps: 44, clumpSize: 0.19, spraysPerClump: 13, spraySize: 0.13, leaf: "fan", limbLean: [0.45, 0.75],
    colors: [0xd6b02c, 0xdfb92f, 0xc9b03a, 0xcdb545],
  },
  pine: {
    profile: [[0.12, 0.7], [0.22, 1], [0.4, 0.88], [0.6, 0.66], [0.8, 0.4], [0.94, 0.16], [1, 0.03]],
    clumps: 52, clumpSize: 0.2, spraysPerClump: 12, spraySize: 0.16, leaf: "needle", limbLean: [1.25, 1.5],
    colors: [0x3f5a3a, 0x46603c, 0x3a5538],
  },
  spruce: {
    profile: [[0.02, 0.95], [0.1, 1], [0.35, 0.72], [0.6, 0.45], [0.82, 0.2], [1, 0.02]],
    clumps: 64, clumpSize: 0.16, spraysPerClump: 11, spraySize: 0.14, leaf: "needle", limbLean: [1.4, 1.65],
    colors: [0x4a6358, 0x3d5a46, 0x55706a],
  },
  shrub: {
    profile: [[0, 0.75], [0.2, 0.98], [0.5, 1], [0.8, 0.75], [1, 0.3]],
    clumps: 26, clumpSize: 0.42, spraysPerClump: 14, spraySize: 0.24, leaf: "oval", limbLean: [0.3, 0.6],
    colors: [0x3f5a2c, 0x4a6632, 0x55703a, 0x3a5230],
  },
} as const satisfies Readonly<Record<string, TreeRecipe>>;

export type TreeSpecies = keyof typeof TREE_RECIPES;

import type { DormerLook } from "./dormers";
import type { PorchLook } from "./porch";
import { createSeededRandom, randomBetween } from "../../random";
import type { Random } from "../../random";
import type { Building, FacadeStyle } from "../mapPackage";
import { entranceStyleOf } from "./entrance";
import type { EntranceStyle } from "./entrance";
import type { LowerWall } from "./lowerWall";
import type { GableLook } from "./projectingGables";
import { withLook, withMutedBrick } from "./looks";
import { SKYWALK_STOREY } from "./raised";

export type WallSurface = "brick" | "stone" | "rubble" | "siding" | "concrete" | "metal";
export type WindowKind = "sash" | "fixed" | "band" | "lancet" | "deck" | "none";
export type GroundFloor = "same" | "storefront" | "garageDoor";
export type WindowLook = Readonly<{ kind: WindowKind; width: number; height: number; sill: number; depth: number; fills?: "bay" | "floor" | "wall"; pierMeters?: number; paneMeters?: number; storeys?: "top" | "aboveGround"; glass?: string }>;
export type Recipe = Readonly<{
  wall: WallSurface;
  tint: string;
  trim: string;
  frame: string;
  accent: string;
  floorMeters: number;
  floorLines?: string;
  panelJoints?: string;
  bayMeters: number;
  window: WindowLook;
  groundFloor: GroundFloor;
  isPitched: boolean;
  pitch: number;
  hasPorch: boolean;
  porchTint?: string;
  porchMeters?: number;
  hasPorchRailing?: boolean;
  brackets?: string;
  porchEnds?: readonly [number, number];
  doorAt?: number;
  gableEnd?: Readonly<{ wall: WallSurface; tint: string; isClosed?: boolean | undefined; windows: Readonly<{ count: number; width: number; height: number }> }>;
  porch?: PorchLook;
  dormers?: DormerLook;
  gables?: GableLook;
  lowerWall?: LowerWall;
  friezeMeters?: number;
  hasDoor: boolean;
  hasEntrance: boolean;
  entranceStyle: EntranceStyle;
  tallest: number;
}>;

const SMALL_HOME_AREA = 330;
const SMALL_HOME_HEIGHT = 12.5;
const COTTAGE_HEIGHT = 8.5;
const HOUSE_WALL_LIMIT = 6.4;
const OLD_YEAR = 1945;
const NEW_YEAR = 1990;
const HOUSE_PAINTS = ["#e9e6dc", "#dfe0dc", "#d8d2bf", "#b9c1c2", "#8d9ba3", "#a9b09a", "#c9b48c", "#9a8f7e", "#7c8a7a", "#b5a79a", "#dccfa8", "#6f7d88"] as const;
const BRICKS = ["#7a463a", "#824e40", "#6d3f35", "#8a5a49", "#75503f", "#94705a"] as const;
const DOORS = ["#5b2a24", "#27323b", "#2f4035", "#4a3a2c", "#d9d4c6", "#1f2224"] as const;
const AWNINGS = ["#5c2323", "#22342b", "#25303f", "#2a2927", "#6a5432", "#3f3f3d"] as const;
const FACADE_WALLS: Readonly<Record<FacadeStyle, Pick<Recipe, "wall" | "tint" | "trim">>> = {
  redBrick: { wall: "brick", tint: "#74443a", trim: "#bdb096" },
  limestone: { wall: "stone", tint: "#c4b699", trim: "#cdc2a8" },
  darkBrick: { wall: "brick", tint: "#3a3635", trim: "#34302f" },
  concrete: { wall: "concrete", tint: "#a8a194", trim: "#a59d8f" },
};
const SASH: WindowLook = { kind: "sash", width: 0.95, height: 1.55, sill: 0.85, depth: 0.1 };
const NO_WINDOW: WindowLook = { kind: "none", width: 0, height: 0, sill: 0, depth: 0 };
const PLAIN: Recipe = {
  wall: "concrete", tint: "#a8a194", trim: "#a59d8f", frame: "#4b4a47", accent: "#33383b", floorMeters: 3.9, bayMeters: 3.4, window: NO_WINDOW,
  groundFloor: "same", isPitched: false, pitch: 0.5, hasPorch: false, hasDoor: false, hasEntrance: false, entranceStyle: "canopy", tallest: Number.POSITIVE_INFINITY,
};

export function footprintArea(ring: Building["ring"]): number {
  return Math.abs(ring.reduce((total, [x, z], index) => {
    const [nextX = 0, nextZ = 0] = ring[(index + 1) % ring.length] ?? [];
    return total + x * nextZ - nextX * z;
  }, 0)) / 2;
}

export const recipeFor = (building: Building): Recipe => withMutedBrick(withLook(withMeasuredPitch(withFloors(typicalRecipe(building), building), building), building));

const withFloors = (recipe: Recipe, { floorMeters }: Building): Recipe => (floorMeters ? { ...recipe, floorMeters } : recipe);

const withMeasuredPitch = (recipe: Recipe, { roofPitch }: Building): Recipe => (roofPitch ? { ...recipe, pitch: roofPitch } : recipe);

function typicalRecipe(building: Building): Recipe {
  const random = createSeededRandom(building.id);
  switch (building.type) {
    case "house": return house(random);
    case "garage": return garage(random);
    case "apartment": return isSmallHome(building) ? house(random) : apartment(building, random);
    case "shop": return shop(building, random);
    case "block": return building.isPitched ? apartment(building, random) : shop(building, random, "same");
    case "campus": return isCottage(building) ? { ...house(random), isPitched: building.isPitched } : campus(building, random);
    case "church": return church(building, random);
    case "ramp": return { ...PLAIN, floorMeters: 3.2, bayMeters: 8.4, window: { kind: "deck", width: 7.5, height: 1.55, sill: 1.15, depth: 0.7 } };
    case "industrial": return { ...PLAIN, wall: "metal", tint: pick(random, ["#b9bab4", "#a9a593", "#8d979b"]), trim: "#77797a", groundFloor: "garageDoor", accent: "#c9cac5", window: { ...SASH, kind: "fixed", width: 1.4, height: 0.9, sill: 2.1 }, bayMeters: 6 };
    case "shelter": return { ...PLAIN, wall: "siding", trim: "#6b5a45", isPitched: true, pitch: 0.42 };
    case "canopy": return { ...PLAIN, wall: "metal", tint: "#c9cbc8", trim: "#8f9493" };
    case "skywalk": return { ...PLAIN, wall: "metal", tint: "#aeb3b2", trim: "#8f9493", frame: "#5f7277", floorMeters: SKYWALK_STOREY, bayMeters: 1.75, window: { kind: "band", width: 1.5, height: 3.3, sill: 0.2, depth: 0.06, fills: "wall", glass: "#36525a" } };
    case "stand":
    case "venue": return { ...PLAIN, tint: "#aba497" };
  }
}

const isSmallHome = ({ ring, eaves, ground }: Building): boolean => footprintArea(ring) < SMALL_HOME_AREA && eaves - ground < SMALL_HOME_HEIGHT;
const isCottage = (building: Building): boolean => isSmallHome(building) && building.eaves - building.ground < COTTAGE_HEIGHT;
const pick = <Item>(random: Random, options: readonly [Item, ...Item[]]): Item => options[Math.floor(random() * options.length)] ?? options[0];

function house(random: Random): Recipe {
  const isBrick = random() < 0.16;
  return {
    ...PLAIN,
    wall: isBrick ? "brick" : "siding",
    tint: isBrick ? pick(random, BRICKS) : pick(random, HOUSE_PAINTS),
    trim: "#e6e3d9",
    frame: "#e9e7df",
    accent: pick(random, DOORS),
    floorMeters: 2.95,
    bayMeters: randomBetween(random, 2.5, 3.5),
    window: { ...SASH, width: randomBetween(random, 0.8, 1.05), height: randomBetween(random, 1.35, 1.65) },
    isPitched: true,
    pitch: randomBetween(random, 0.5, 0.95),
    hasPorch: random() < 0.6,
    hasDoor: true,
    tallest: HOUSE_WALL_LIMIT,
  };
}

function garage(random: Random): Recipe {
  return { ...house(random), hasPorch: false, hasDoor: false, groundFloor: "garageDoor", window: NO_WINDOW, accent: "#dcdad2", pitch: randomBetween(random, 0.35, 0.6), tallest: 3.4 };
}

function apartment({ isPitched }: Building, random: Random): Recipe {
  const isBrick = random() < 0.65;
  return {
    ...PLAIN,
    wall: isBrick ? "brick" : "siding",
    tint: isBrick ? pick(random, BRICKS) : pick(random, HOUSE_PAINTS),
    trim: "#d5cfc0",
    frame: "#dddbd2",
    accent: pick(random, DOORS),
    floorMeters: 2.9,
    bayMeters: randomBetween(random, 3.1, 4.1),
    window: { ...SASH, kind: random() < 0.5 ? "sash" : "fixed", width: randomBetween(random, 1.3, 1.9), height: 1.4 },
    isPitched,
    pitch: 0.45,
    hasDoor: true,
  };
}

function shop({ year }: Building, random: Random, groundFloor: GroundFloor = "storefront"): Recipe {
  const isNew = year !== null && year >= NEW_YEAR;
  return {
    ...PLAIN,
    wall: "brick",
    tint: pick(random, BRICKS),
    trim: pick(random, ["#b7aa90", "#8f8674", "#6b625a", "#c4bca9"]),
    frame: isNew ? "#33363a" : pick(random, ["#d8d4c7", "#3a3d3c", "#5a4a3a"]),
    accent: pick(random, AWNINGS),
    floorMeters: 3.9,
    bayMeters: isNew ? 4.2 : randomBetween(random, 2.3, 2.9),
    window: isNew ? { ...SASH, kind: "fixed", width: 2.6, height: 2 } : { ...SASH, width: randomBetween(random, 0.95, 1.15), height: randomBetween(random, 1.9, 2.3), depth: 0.16 },
    groundFloor,
    hasDoor: groundFloor === "same",
  };
}

function campus(building: Building, random: Random): Recipe {
  const { facade, year, isPitched } = building;
  const base = { ...PLAIN, ...FACADE_WALLS[facade], hasEntrance: true, entranceStyle: entranceStyleOf(building), accent: "#2a3136", isPitched: isPitched && facade === "redBrick", pitch: 0.6 };
  if (year !== null && year <= OLD_YEAR) return { ...base, frame: "#d3cdbd", bayMeters: 2.9, floorMeters: 3.8, window: { ...SASH, width: 1.25, height: 2.1, depth: 0.2 } };
  if (facade === "concrete") return { ...base, frame: "#55534f", bayMeters: 5.2, window: { ...SASH, kind: "band", width: 4.4, height: 1.5, depth: 0.25 } };
  if (year !== null && year >= NEW_YEAR) return { ...base, frame: "#4c5154", bayMeters: 3.6, window: { ...SASH, kind: "fixed", width: 2.3, height: 2.2, sill: 0.7, depth: 0.18 } };
  return { ...base, frame: "#8d8a82", bayMeters: randomBetween(random, 3, 3.8), window: { ...SASH, kind: "fixed", width: randomBetween(random, 1.5, 2.2), height: 1.65, depth: 0.18 } };
}

function church({ facade }: Building, random: Random): Recipe {
  const walls = facade === "redBrick" ? { wall: "brick", tint: pick(random, BRICKS), trim: "#bdb096" } as const : FACADE_WALLS[facade];
  return { ...PLAIN, ...walls, frame: "#3a332c", accent: "#5a2f22", floorMeters: 6.5, bayMeters: 3.6, window: { kind: "lancet", width: 1.05, height: 3.6, sill: 1.3, depth: 0.25 }, isPitched: true, pitch: 1.05, hasDoor: true };
}

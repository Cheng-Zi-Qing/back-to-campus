import type { Building } from "../mapPackage";
import type { PlanPoint } from "../../architecture/parts";
import { compassOf } from "./compass";
import type { Compass } from "./compass";
import { wallFrame } from "./meshWriter";
import type { Recipe, WindowLook } from "./recipe";

type Look = NonNullable<Building["look"]>;
type WindowPattern = Readonly<{ window: WindowLook; bayMeters: number; frame: string }>;

const SUNLIT_TO_SURFACE = 0.8;
const BRICK_MUTING = 0.46;
const BRICK_SHADE = 1.04;
const DARK_FRAME = "#43474a";
const OUTERMOST_METERS = 3;

export const WINDOW_LOOKS: Readonly<Record<Look["windows"], WindowPattern>> = {
  sash: { window: { kind: "sash", width: 1.25, height: 2.1, sill: 0.85, depth: 0.2 }, bayMeters: 3, frame: "#d3cdbd" },
  pair: { window: { kind: "fixed", width: 2.1, height: 1.75, sill: 0.85, depth: 0.12 }, bayMeters: 4.4, frame: "#e6e3d9" },
  tall: { window: { kind: "sash", width: 1.4, height: 2.9, sill: 0.85, depth: 0.22 }, bayMeters: 3.6, frame: "#ece8dc" },
  punched: { window: { kind: "fixed", width: 2.2, height: 1.9, sill: 0.9, depth: 0.18 }, bayMeters: 3.6, frame: DARK_FRAME },
  small: { window: { kind: "fixed", width: 1.15, height: 1.35, sill: 1.05, depth: 0.2 }, bayMeters: 3.4, frame: DARK_FRAME },
  narrow: { window: { kind: "fixed", width: 0.7, height: 1.55, sill: 0.9, depth: 0.22 }, bayMeters: 1.45, frame: "#8f9492" },
  band: { window: { kind: "band", width: 5.7, height: 1.5, sill: 1, depth: 0.14, fills: "bay" }, bayMeters: 6, frame: DARK_FRAME },
  ribbon: { window: { kind: "band", width: 2, height: 1.7, sill: 1, depth: 0.24, fills: "bay", pierMeters: 1, paneMeters: 1.05 }, bayMeters: 8.2, frame: "#33373a" },
  strip: { window: { kind: "fixed", width: 1.5, height: 3.4, sill: 0.12, depth: 0.16, fills: "floor" }, bayMeters: 4.4, frame: DARK_FRAME },
  glazed: { window: { kind: "band", width: 1.5, height: 3.3, sill: 0.2, depth: 0.06, fills: "wall", glass: "#36525a" }, bayMeters: 1.75, frame: "#5f7277" },
  none: { window: { kind: "none", width: 0, height: 0, sill: 0, depth: 0 }, bayMeters: 4, frame: DARK_FRAME },
  high: { window: { kind: "fixed", width: 3.4, height: 1.9, sill: 1, depth: 0.2, storeys: "top" }, bayMeters: 4.6, frame: "#3a3d3f" },
  hall: { window: { kind: "band", width: 1.5, height: 3.3, sill: 0.2, depth: 0.06, fills: "wall", storeys: "aboveGround", glass: "#2b3438" }, bayMeters: 2.4, frame: "#2f3335" },
  few: { window: { kind: "fixed", width: 1.6, height: 1.2, sill: 1.6, depth: 0.16 }, bayMeters: 9.5, frame: DARK_FRAME },
};

const TRIMS: Readonly<Record<Look["wall"], string>> = { brick: "#bdb096", stone: "#c9bfa9", rubble: "#c9bfa9", concrete: "#a7a092", metal: "#8b9093", siding: "#e6e3d9" };

const channelsOf = (color: string): number[] => [1, 3, 5].map((start) => Number.parseInt(color.slice(start, start + 2), 16));
const colorOf = (channels: readonly number[]): string => `#${channels.map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("")}`;

export const surfaceTint = (photographed: string): string => colorOf(channelsOf(photographed).map((channel) => channel * SUNLIT_TO_SURFACE));

export function withMutedBrick(recipe: Recipe): Recipe {
  if (recipe.wall !== "brick") return recipe;
  const { tint, lowerWall } = recipe;
  return { ...recipe, tint: mutedBrick(tint), ...(lowerWall === undefined ? {} : { lowerWall: { ...lowerWall, tint: mutedBrick(lowerWall.tint) } }) };
}

function mutedBrick(tint: string): string {
  const channels = channelsOf(tint);
  const gray = channels.reduce((sum, channel) => sum + channel, 0) / channels.length;
  return colorOf(channels.map((channel) => (channel + (gray - channel) * BRICK_MUTING) * BRICK_SHADE));
}

export function withLook(recipe: Recipe, { type, look }: Building): Recipe {
  if (look === null || look === undefined) return recipe;
  if (type !== "campus") return { ...recipe, wall: look.wall, tint: surfaceTint(look.tint), ...(look.windows === "pair" ? WINDOW_LOOKS.pair : {}), ...(look.bayMeters === undefined ? {} : { bayMeters: look.bayMeters }), ...addedParts(look) };
  const lines = look.floorLines === undefined ? {} : { floorLines: surfaceTint(look.floorLines) };
  return { ...walled(recipe, look), ...lines, ...addedParts(look) };
}

function addedParts({ trim, porch, porchTint, porchMeters, hasPorchRailing, brackets, porchEnds, doorAt, gableEnd, dormers, gables, friezeMeters, floorMeters, lowerWall, roofShape, wall, tint }: Look): Partial<Recipe> {
  return {
    ...(trim === undefined ? {} : { trim: surfaceTint(trim) }),
    ...(porch === undefined ? {} : { porch, hasPorch: porch !== "none" }),
    ...(roofShape === undefined ? {} : { pitch: roofShape.pitch }),
    ...(porchTint === undefined ? {} : { porchTint: surfaceTint(porchTint) }),
    ...(porchMeters === undefined ? {} : { porchMeters }),
    ...(hasPorchRailing === undefined ? {} : { hasPorchRailing }),
    ...(brackets === undefined ? {} : { brackets: surfaceTint(brackets) }),
    ...(porchEnds === undefined ? {} : { porchEnds }),
    ...(doorAt === undefined ? {} : { doorAt }),
    ...(gableEnd === undefined ? {} : { gableEnd: { ...gableEnd, tint: surfaceTint(gableEnd.tint ?? tint), wall: gableEnd.tint === undefined ? wall : "siding" } }),
    ...(dormers === undefined ? {} : { dormers }),
    ...(gables === undefined ? {} : { gables }),
    ...(lowerWall === undefined ? {} : { lowerWall: { ...lowerWall, tint: surfaceTint(lowerWall.tint) } }),
    ...(friezeMeters === undefined ? {} : { friezeMeters }),
    ...(floorMeters === undefined ? {} : { floorMeters }),
  };
}

export function baseRecipe(recipe: Recipe, { type, look, tiers }: Building): Recipe {
  if (type !== "campus" || !look?.base || tiers.length === 0) return recipe;
  const { floorLines: _, ...plain } = recipe;
  return withMutedBrick(walled(plain, look.base));
}

type OuterWall = Readonly<{ from: PlanPoint; to: PlanPoint; outline: Building["ring"] }>;

export function sideRecipe(recipe: Recipe, { type, look }: Building, wall: OuterWall): Recipe {
  if (type !== "campus" || !look?.sides) return recipe;
  const { compass, setBack } = standingOf(wall);
  const side = look.sides.find(({ facing, isOutermost }) => facing.includes(compass) && (isOutermost !== true || setBack < OUTERMOST_METERS));
  if (side === undefined) return recipe;
  const { floorLines: _, ...plain } = recipe;
  return withMutedBrick(walled(plain, side));
}

function standingOf({ from, to, outline }: OuterWall): Readonly<{ compass: Compass; setBack: number }> {
  const [x, , z] = wallFrame(from, to).at(0, 0, 1);
  const [outX, outZ] = [x - to.x, z - to.z];
  const farthest = Math.max(...outline.map(([pointX, pointZ]) => (pointX - to.x) * outX + (pointZ - to.z) * outZ));
  return { compass: compassOf(outX, outZ), setBack: farthest };
}

function walled({ panelJoints: _, ...recipe }: Recipe, { wall, tint, windows, bayMeters, panelJoints }: NonNullable<Look["base"]>): Recipe {
  const pattern = WINDOW_LOOKS[windows];
  const joints = panelJoints === undefined ? {} : { panelJoints: surfaceTint(panelJoints) };
  return { ...recipe, wall, tint: surfaceTint(tint), trim: TRIMS[wall], ...pattern, bayMeters: bayMeters ?? pattern.bayMeters, ...joints };
}

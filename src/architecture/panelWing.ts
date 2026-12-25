import { addBand } from "./curvedBands";
import { addBox, addPanedWindow, frameOf, WINDOW_REVEAL } from "./facade";
import type { FacadeMaterial, Kit, Plot, Side, WallLook } from "./facade";
import { addGlazedWall, setBack } from "./glazedWall";
import type { GlazedOpening } from "./glazedWall";
import { cornersOf } from "./parapetBlock";
import { quadsGeometry, wallGeometry } from "./parts";
import type { FacadeFrame, Opening } from "./parts";
import { addWindowCooler } from "./windowCooler";

export type PanelWindow = Readonly<{ x: number; width?: number }>;
export type PanelSide = Readonly<{ windows: readonly PanelWindow[]; coolers: boolean; from?: number; to?: number; brickWindows?: readonly Opening[] }>;
export type PanelWing = Readonly<{
  plot: Plot; foot: number; top: number; heads: readonly number[]; brick: FacadeMaterial;
  north?: PanelSide; south?: PanelSide; ends?: Readonly<{ east?: readonly GlazedOpening[]; west?: readonly GlazedOpening[] }>; openSides?: readonly Side[];
}>;

export const PANEL_DEEP = 0.8;
export const PANEL_WINDOW = { width: 1.7, high: 1.5 } as const;
export const RIBBED_HIGH = 1.05;
const PIER_WIDE = 0.9;
const EAVE = { inset: 0.12, thick: 0.4 } as const;
const RIB = { pitch: 0.32, deep: 0.09, stand: 0.14 } as const;
const SEAM = { pitch: 1.01, wide: 0.03, out: 0.02 } as const;
const COOLER = { shift: 0.42, panel: 0.8, raised: 0.82, high: 0.5 } as const;
const LOOK: WallLook = { stone: "greyMetal", frame: "panel", bay: 4, windowWidth: PANEL_WINDOW.width, rows: [], panes: [2, 3] };
const NARROW = 1.2;

const alongOf = ({ x: [west, east] }: Plot, side: Side) => (x: number): number => (side === "north" ? east - x : x - west);

export function addPanelWing(kit: Kit, wing: PanelWing): void {
  const { plot, foot, top, brick, openSides = [] } = wing;
  const { x: [west, east], z: [north, south] } = plot;
  const inner: Plot = { x: [west + EAVE.inset, east - EAVE.inset], z: [north + EAVE.inset, south - EAVE.inset] };
  const soffit = top - EAVE.thick;
  addBand(kit, { outline: cornersOf(plot), bottom: soffit, top, edge: "panel", underside: "metalPanel" });
  for (const side of ["east", "west"] as const) {
    if (openSides.includes(side)) continue;
    addGlazedWall(kit, frameOf(inner, side), { foot, top: soffit, wall: brick, frameMaterial: "steel", depth: 0.2, glazing: wing.ends?.[side] ?? [] });
  }
  for (const side of ["north", "south"] as const) {
    if (openSides.includes(side)) continue;
    const panels = wing[side];
    const frame = frameOf(inner, side);
    if (panels === undefined) kit.add(brick, wallGeometry({ width: frame.width, bottom: foot, top: soffit, openings: [], reveal: 0 }), frame.matrix);
    else addPanelSide(kit, frame, { wing: { ...wing, plot: inner }, side, panels, soffit });
  }
}

type SideSpec = Readonly<{ wing: PanelWing; side: "north" | "south"; panels: PanelSide; soffit: number }>;

function addPanelSide(kit: Kit, frame: FacadeFrame, { wing, side, panels, soffit }: SideSpec): void {
  const { plot, foot, heads, brick } = wing;
  const along = alongOf(plot, side);
  const ends = [along(panels.from ?? plot.x[0] + PIER_WIDE), along(panels.to ?? plot.x[1] - PIER_WIDE)];
  const [left, right] = [Math.min(...ends), Math.max(...ends)];
  for (const [from, to] of [[0, left], [right, frame.width]] as const) addBox(kit, frame, brick, { x: (from + to) / 2, bottom: foot, top: soffit, width: to - from, back: -PANEL_DEEP, front: 0 });
  const wall = setBack(frame, PANEL_DEEP);
  const lowest = Math.min(...heads) - PANEL_WINDOW.high - RIBBED_HIGH;
  const openings = heads.flatMap((head) => panels.windows.map(({ x, width = PANEL_WINDOW.width }): Opening => ({ x: along(x), bottom: head - PANEL_WINDOW.high, width, height: PANEL_WINDOW.high })));
  kit.add("greyMetal", wallGeometry({ width: frame.width, bottom: lowest, top: soffit, openings, reveal: WINDOW_REVEAL }), wall.matrix);
  const brickOpenings = (panels.brickWindows ?? []).map((opening) => ({ ...opening, x: along(opening.x) }));
  kit.add(brick, wallGeometry({ width: frame.width, bottom: foot, top: lowest, openings: brickOpenings, reveal: WINDOW_REVEAL }), wall.matrix);
  [...openings, ...brickOpenings].forEach((opening, index) => addPanedWindow(kit, wall, { opening, look: opening.bottom < lowest ? { ...LOOK, stone: "precast" } : lookOf(opening), hasBlind: index % 5 === 2 || index % 7 === 3 }));
  for (const head of heads) {
    addRibbedBand(kit, wall, { left, right, top: head - PANEL_WINDOW.high });
    addSeams(kit, wall, { left, right, bottom: head - PANEL_WINDOW.high, openings });
  }
  if (panels.coolers) addCoolers(kit, wall, { openings, heads });
}

const lookOf = ({ width }: Opening): WallLook => (width < NARROW ? { ...LOOK, panes: [1, 3] } : LOOK);

type Band = Readonly<{ left: number; right: number; top: number }>;

export function addRibbedBand(kit: Kit, frame: FacadeFrame, { left, right, top }: Band): void {
  const bottom = top - RIBBED_HIGH;
  const count = Math.max(1, Math.round((right - left) / RIB.pitch));
  const step = (right - left) / count;
  const [low, high] = [RIB.stand, RIB.stand + RIB.deep];
  const turns = Array.from({ length: count }, (_, index) => left + index * step).flatMap((x) => [[x, low], [x + step * 0.4, low], [x + step * 0.5, high], [x + step * 0.9, high]] as const);
  const path = [...turns, [right, low] as const];
  kit.add("greyMetal", quadsGeometry(path.slice(1).map(([x, z], index) => {
    const [fromX, fromZ] = path[index] ?? [x, z];
    return [[fromX, bottom, fromZ], [x, bottom, z], [x, top, z], [fromX, top, fromZ]] as const;
  })), frame.matrix);
  kit.add("greyMetal", quadsGeometry([[[left, top, high], [right, top, high], [right, top, 0], [left, top, 0]], [[left, bottom, 0], [right, bottom, 0], [right, bottom, low], [left, bottom, low]]]), frame.matrix);
}

function addSeams(kit: Kit, frame: FacadeFrame, { left, right, bottom, openings }: Readonly<{ left: number; right: number; bottom: number; openings: readonly Opening[] }>): void {
  const isClear = (x: number): boolean => openings.every((opening) => Math.abs(opening.bottom - bottom) > 0.01 || Math.abs(opening.x - x) > opening.width / 2 + 0.05);
  const seams = Array.from({ length: Math.floor((right - left) / SEAM.pitch) }, (_, index) => left + (index + 0.5) * SEAM.pitch).filter(isClear);
  for (const x of seams) addBox(kit, frame, "lightMetal", { x, bottom, top: bottom + PANEL_WINDOW.high, width: SEAM.wide, back: 0, front: SEAM.out });
}

function addCoolers(kit: Kit, frame: FacadeFrame, { openings, heads }: Readonly<{ openings: readonly Opening[]; heads: readonly number[] }>): void {
  const upper = [...heads].sort((a, b) => b - a).slice(0, Math.ceil(heads.length / 2)).map((head) => head - PANEL_WINDOW.high);
  for (const { x, bottom, width } of openings) {
    if (width < NARROW) continue;
    const isLow = upper.some((sill) => Math.abs(sill - bottom) < 0.01);
    addWindowCooler(kit, frame, { x: x + COOLER.shift, sill: isLow ? bottom : bottom + COOLER.raised, panel: COOLER.panel, frameMaterial: "panel" });
  }
}

import { BoxGeometry } from "three";
import { InvariantError } from "../invariant";
import type { MeshKit } from "./meshKit";
import { facadeFrame, placedIn } from "./parts";
import type { FacadeFrame, Opening } from "./parts";
import type { Ring } from "../world/rings";

export type FacadeMaterial =
  | "smoothStone" | "agedStone" | "precast" | "panel" | "fluted" | "sash" | "steel" | "fin" | "glass" | "curtainGlass" | "smokeGlass" | "blueGlass" | "salmonBrick" | "silverGlass" | "clearGlass"
  | "spandrel" | "interior" | "blind" | "door" | "roof" | "concrete" | "wood" | "brick" | "bronze" | "awning" | "metalPanel" | "cabinet" | "lightMetal" | "redBrick"
  | "coursedLimestone" | "steelSheet" | "mirrorSteel" | "copperSheet" | "shingleSteel" | "cypress" | "downlight" | "litInterior" | "darkRoof" | "goldPanel" | "brownBrick" | "paleMetal" | "greyMetal" | "rustSteel" | "glassBlock" | "channelGlass" | "buffStone" | "buffTrim" | "copper" | "boardConcrete" | "terracotta" | "castStone" | "castPanel" | "darkGreen" | "ironspotBrick" | "studdedBrick" | "frostedGlass" | "terracottaPanel" | "crimsonGlow" | "perforatedSteel" | "sandPanel" | "slatePanel" | "charcoalTile" | "formedConcrete" | "limestonePanel" | "graniteSlab" | "tealPanel" | "bronzePanel" | "scoredBlock" | "rosePanel" | "redPanel" | "slateRoof" | "greenShingle" | "woodShingle" | "rubbleStone" | "darkTimber" | "stucco" | "patinaPanel" | "groundFacingGlass" | "taupePanel" | "buffBrick" | "sageSteel" | "tanPrecast" | "sageSheet" | "spruceSheet" | "skyBlueGlass" | "amberGlass" | "wineGlass" | "taupeBrick" | "redSandstone" | "zincPanel" | "paleChannelGlass" | "veiledWindow" | "maroonSteel" | "seaFrostedGlass" | "sandPrecast" | "greyCurtain" | "umberBrick" | "verdigrisSteel" | "redDoor" | "signalYellow" | "paleDoor" | "opalGlobe" | "petalPink" | "petalWhite" | "leafGreen" | "floodLamp" | "chainLink";
export type Kit = MeshKit<FacadeMaterial>;
export type Side = "north" | "south" | "east" | "west";
export type Plot = Readonly<{ x: readonly [number, number]; z: readonly [number, number] }>;
export const DEEP = -18;

export function frameOf({ x: [west, east], z: [north, south] }: Plot, side: Side): FacadeFrame {
  const corners = { nw: { x: west, z: north }, ne: { x: east, z: north }, se: { x: east, z: south }, sw: { x: west, z: south } };
  switch (side) {
    case "north": return facadeFrame(corners.nw, corners.ne);
    case "east": return facadeFrame(corners.ne, corners.se);
    case "south": return facadeFrame(corners.se, corners.sw);
    case "west": return facadeFrame(corners.sw, corners.nw);
  }
}

export type Box = Readonly<{ x: number; bottom: number; top: number; width: number; back: number; front: number }>;

export function addBox(kit: Kit, frame: FacadeFrame, material: FacadeMaterial, { x, bottom, top, width, back, front }: Box): void {
  if (front < back) throw new InvariantError(`box at x ${x} has its front ${front} behind its back ${back}`);
  kit.add(material, new BoxGeometry(width, top - bottom, front - back), placedIn(frame, x, (bottom + top) / 2, (back + front) / 2));
}

export type Curtain = Readonly<{ left: number; right: number; bottom: number; top: number; columns: number; rows: number; glass?: FacadeMaterial; frameMaterial?: FacadeMaterial }>;

export function addCurtain(kit: Kit, frame: FacadeFrame, { left, right, bottom, top, columns, rows, glass = "curtainGlass", frameMaterial = "steel" }: Curtain): void {
  const middle = (left + right) / 2;
  addBox(kit, frame, glass, { x: middle, bottom, top, width: right - left, back: 0.04, front: 0.08 });
  for (let column = 0; column <= columns; column++) addBox(kit, frame, frameMaterial, { x: left + ((right - left) * column) / columns, bottom, top, width: 0.07, back: 0.08, front: 0.17 });
  for (let row = 0; row <= rows; row++) {
    const level = bottom + ((top - bottom) * row) / rows;
    addBox(kit, frame, frameMaterial, { x: middle, bottom: level - 0.03, top: level + 0.03, width: right - left, back: 0.08, front: 0.15 });
  }
}

export function addGlassDoors(kit: Kit, frame: FacadeFrame, { x, floor, frameMaterial = "door", glass = "curtainGlass" }: Readonly<{ x: number; floor: number; frameMaterial?: FacadeMaterial; glass?: FacadeMaterial }>): void {
  const depth = { back: 0.17, front: 0.21 } as const;
  for (const [aside, width] of [[-0.9175, 0.115], [0, 0.2], [0.9175, 0.115]] as const) addBox(kit, frame, frameMaterial, { x: x + aside, bottom: floor, top: floor + 2.45, width, ...depth });
  for (const side of [-1, 1]) for (const [bottom, top] of [[0, 0.25], [2.3, 2.45]] as const) addBox(kit, frame, frameMaterial, { x: x + side * 0.48, bottom: floor + bottom, top: floor + top, width: 0.76, ...depth });
  for (const side of [-1, 1]) {
    addBox(kit, frame, glass, { x: x + side * 0.48, bottom: floor + 0.25, top: floor + 2.3, width: 0.76, back: 0.21, front: 0.23 });
    addBox(kit, frame, "steel", { x: x + side * 0.12, bottom: floor + 0.85, top: floor + 1.4, width: 0.04, back: 0.23, front: 0.3 });
  }
}

export type WindowRow = Readonly<{ sill: number; height: number }>;
export type WallLook = Readonly<{
  stone: FacadeMaterial;
  frame: FacadeMaterial;
  bay: number;
  windowWidth: number;
  rows: readonly WindowRow[];
  panes: readonly [columns: number, rows: number];
  dress?: "classical" | "grid" | "panels";
}>;

export const WINDOW_REVEAL = 0.28;

export function centersOf(width: number, bay: number): number[] {
  const count = Math.max(1, Math.floor(width / bay));
  const step = width / (count + 0.35);
  return Array.from({ length: count }, (_, index) => step * (index + 0.675));
}

export function addPanedWindow(kit: Kit, frame: FacadeFrame, { opening, look, hasBlind, glass = "glass" }: Readonly<{ opening: Opening; look: WallLook; hasBlind: boolean; glass?: FacadeMaterial }>): void {
  const { x, bottom, width, height } = opening;
  const [columns, rows] = look.panes;
  const [back, front] = [-WINDOW_REVEAL, -WINDOW_REVEAL + 0.07];
  addBox(kit, frame, glass, { x, bottom, top: bottom + height, width, back: back - 0.03, front: back });
  if (hasBlind) addBox(kit, frame, "blind", { x, bottom: bottom + height * 0.55, top: bottom + height, width: width - 0.1, back, front: back + 0.015 });
  for (let column = 0; column <= columns; column++) {
    const thick = column === 0 || column === columns ? 0.09 : 0.045;
    addBox(kit, frame, look.frame, { x: x - width / 2 + (width * column) / columns, bottom, top: bottom + height, width: thick, back, front });
  }
  for (let row = 0; row <= rows; row++) {
    const level = bottom + (height * row) / rows;
    addBox(kit, frame, look.frame, { x, bottom: level - 0.03, top: level + 0.03, width, back, front });
  }
  addBox(kit, frame, look.stone, { x, bottom: bottom - 0.2, top: bottom, width: width + 0.3, back: -0.05, front: 0.13 });
}

export const LOUVER_REVEAL = 0.2;
const FIN_SPACING = 0.34;
const RIB_SPACING = 0.3;

export function addLouveredWindow(kit: Kit, frame: FacadeFrame, { x, bottom, width, height }: Opening): void {
  const top = bottom + height;
  addBox(kit, frame, "glass", { x, bottom, top, width, back: -LOUVER_REVEAL - 0.03, front: -LOUVER_REVEAL });
  addBox(kit, frame, "steel", { x, bottom: top - 0.36, top: top - 0.3, width, back: -LOUVER_REVEAL, front: 0.05 });
  const count = Math.max(1, Math.round(width / FIN_SPACING));
  for (let index = 0; index < count; index++) {
    addBox(kit, frame, "fin", { x: x - width / 2 + ((index + 0.5) * width) / count, bottom: bottom + 0.03, top: top - 0.2, width: 0.07, back: -0.1, front: 0.16 });
  }
}

export function addFluting(kit: Kit, frame: FacadeFrame, { x, bottom, width, height }: Opening): void {
  if (height < 0.3) return;
  addBox(kit, frame, "fluted", { x, bottom: bottom + 0.05, top: bottom + height, width, back: 0, front: 0.03 });
  const count = Math.max(2, Math.round(width / RIB_SPACING));
  for (let index = 0; index < count; index++) {
    addBox(kit, frame, "panel", { x: x - width / 2 + ((index + 0.5) * width) / count, bottom: bottom + 0.05, top: bottom + height, width: width / count / 2, back: 0.03, front: 0.09 });
  }
}

export const ringOf = ({ x: [west, east], z: [north, south] }: Plot): Ring => [[west, north], [east, north], [east, south], [west, south]];

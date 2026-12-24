import type { BufferGeometry } from "three";
import { addPlane, addRoundColumns } from "../../../src/architecture/curvedBands";
import { addEnclosedBridge } from "../../../src/architecture/enclosedBridge";
import { addBox, addCurtain, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, Side } from "../../../src/architecture/facade";
import { evenly, setBack } from "../../../src/architecture/glazedWall";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import { wallGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, Opening, ProfilePoint } from "../../../src/architecture/parts";
import { addProjectingBox } from "../../../src/architecture/projectingBox";
import { addRibbonTower } from "../../../src/architecture/ribbonTower";
import { createTurnedSite } from "../../../src/architecture/turnedSite";
import type { Ring } from "../../../src/world/rings";

export const ARCADE_ID = 727538090;
export const COPPER_BRIDGE_ID = 723230680;
const STONE = "limestonePanel";
const GRANITE = "graniteSlab";
const FRAME = "taupePanel";
const FOOT = 1;

const ARCADE_SITE = createTurnedSite({ center: { x: -742, z: -135.5 }, turn: -0.147 });
const ARCADE: Plot = { x: [1.5, 64], z: [-1, 3.9] };
const TEAL_END: Plot = { x: [64, 72.5], z: [-0.6, 3.3] };
const ARCADE_TOP = 16.4;
const PITCH = 7.2;
const PORTAL = { width: 4.3, top: 9.7, deep: 0.8 } as const;
const PORTALS = evenly({ count: 8, start: 10.2, pitch: PITCH });
const BOX_FROM = 24;
const GLAZING = { width: 6, bottom: 10.6, height: 4.65, deep: 0.35 } as const;
const BOX: Readonly<{ width: number; aside: number; profile: readonly ProfilePoint[] }> = {
  width: 5.5, aside: 0.25,
  profile: [{ out: -0.3, y: 10.6 }, { out: 0.9, y: 10.62 }, { out: 1.2, y: 10.8 }, { out: 1.38, y: 11.15 }, { out: 1.38, y: 11.6 }, { out: 1.02, y: 14.25 }, { out: -0.3, y: 14.45 }],
};

const BRIDGE_SITE = createTurnedSite({ center: { x: -760.9, z: -90.5 }, turn: -0.12 });
const BRIDGE: Plot = { x: [-1.7, 1.7], z: [-15.5, 14.6] };
const BRIDGE_PIER: Plot = { x: [-1.1, 1.1], z: [-2.2, 1.6] };
const BRIDGE_BOTTOM = 10.3;

const piers: readonly Plot[] = [ARCADE.x[0], ...PORTALS.map((center) => center + PORTAL.width / 2)].map((start, index) => ({ x: [start, PORTALS[index] === undefined ? ARCADE.x[1] : (PORTALS[index] ?? 0) - PORTAL.width / 2], z: ARCADE.z }));
const pierFeet: readonly Plot[] = piers.flatMap(({ x, z: [north, south] }): Plot[] => [{ x, z: [north, north + PORTAL.deep] }, { x, z: [south - PORTAL.deep, south] }]);
export const medicalWalkWalls: readonly Ring[] = [...[...pierFeet, TEAL_END].map(ringOf).map(ARCADE_SITE.ringAt), BRIDGE_SITE.ringAt(ringOf(BRIDGE_PIER))];

export function buildMedicalWalks(): readonly ReadonlyMap<FacadeMaterial, BufferGeometry>[] {
  const arcade = createMeshKit<FacadeMaterial>();
  addArcade(arcade);
  const bridge = createMeshKit<FacadeMaterial>();
  addEnclosedBridge(bridge, { plot: BRIDGE, sides: ["west", "east"], bottom: BRIDGE_BOTTOM, sill: 11.6, head: 14.5, top: 15.8, solid: "patinaPanel", frameMaterial: FRAME, bay: 1.35, slant: 0.45 });
  for (const side of ["north", "east", "south", "west"] as const) addPlainWall(bridge, frameOf(BRIDGE_PIER, side), { bottom: FOOT, top: BRIDGE_BOTTOM, material: STONE });
  return [ARCADE_SITE.place(arcade.build()), BRIDGE_SITE.place(bridge.build())];
}

function addArcade(kit: Kit): void {
  addParapetBlock(kit, { plot: ARCADE, foot: PORTAL.top, top: ARCADE_TOP, drop: 0.5, wall: STONE, coping: STONE, ownWalls: ["north", "south"] });
  addArcadeWall(kit, "south");
  addArcadeWall(kit, "north");
  addPlane(kit, { outline: cornersOf(ARCADE), height: PORTAL.top + 0.02, material: "precast", facing: "down" });
  for (const plot of pierFeet) {
    for (const side of ["north", "east", "south", "west"] as const) addPier(kit, plot, side);
  }
  const middle = (ARCADE.z[0] + ARCADE.z[1]) / 2;
  addRoundColumns(kit, { spots: PORTALS.map((x) => ({ x, z: middle })), radius: 0.95, bottom: ARCADE_TOP - 0.5, top: ARCADE_TOP + 0.1, material: "paleMetal" });
  addRibbonTower(kit, { plot: TEAL_END, sides: ["south", "north"], ribbons: [[7.2, 10.2], [11.5, 15.2]], bottom: 7.2, top: ARCADE_TOP, wall: "tealPanel", frameMaterial: "door", pane: 1.5 });
  for (const side of ["south", "north"] as const) addPlainWall(kit, frameOf(TEAL_END, side), { bottom: FOOT, top: 7.2, material: GRANITE });
}

function addPier(kit: Kit, plot: Plot, side: Side): void {
  const frame = frameOf(plot, side);
  addPlainWall(kit, frame, { bottom: FOOT, top: PORTAL.top, material: STONE });
  addBox(kit, frame, GRANITE, { x: frame.width / 2, bottom: FOOT, top: 7.05, width: frame.width + 0.08, back: 0, front: 0.04 });
}

function addArcadeWall(kit: Kit, side: "north" | "south"): void {
  const frame = frameOf(ARCADE, side);
  const alongOf = (center: number): number => (side === "south" ? center - ARCADE.x[0] : ARCADE.x[1] - center);
  const openings = PORTALS.map((center): Opening => ({ x: alongOf(center), bottom: GLAZING.bottom, width: GLAZING.width, height: GLAZING.height }));
  kit.add(STONE, wallGeometry({ width: frame.width, bottom: PORTAL.top, top: ARCADE_TOP, openings, reveal: GLAZING.deep }), frame.matrix);
  const behind = setBack(frame, GLAZING.deep);
  for (const { x, bottom, width, height } of openings) addCurtain(kit, behind, { left: x - width / 2, right: x + width / 2, bottom, top: bottom + height, columns: 4, rows: 1, frameMaterial: "metalPanel" });
  if (side === "south") addBoxes(kit, frame, alongOf);
}

function addBoxes(kit: Kit, frame: FacadeFrame, alongOf: (center: number) => number): void {
  for (const center of PORTALS.filter((spot) => spot > BOX_FROM)) addProjectingBox(kit, frame, { x: alongOf(center) + BOX.aside, width: BOX.width, profile: BOX.profile, material: "bronzePanel" });
}

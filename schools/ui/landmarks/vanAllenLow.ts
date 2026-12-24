import { addBand, addWall } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { Kit, Plot, Side } from "../../../src/architecture/facade";
import { addFramedWindow } from "../../../src/architecture/framedWindow";
import { addParapetBlock, addPlainWall, cornersOf } from "../../../src/architecture/parapetBlock";
import { facadeFrame } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { addFlatTop } from "../../../src/architecture/windowedBlock";
import type { Ring } from "../../../src/world/rings";

const FOOT = -7;
const HALL: Plot = { x: [334.9, 362], z: [-80.9, -61] };
const HALL_LINK: Plot = { x: [334.9, 360.8], z: [-88.4, -80.9] };
const PORCH: Plot = { x: [334.6, 361.9], z: [-61, -44] };
const FOYER: Plot = { x: [335.4, 361.8], z: [-61, -50.2] };
const FOYER_WINGS: readonly Plot[] = [{ x: [335.4, 341], z: [-50.2, -48] }, { x: [355, 361.8], z: [-50.2, -48] }];
const PORCH_POSTS = [338.2, 345, 351.8, 358.6] as const;
const EAST_LOBBY: Plot = { x: [360.8, 364.9], z: [-103.5, -89.6] };
const EAST_STEPS = { x: [361, 364.6], floor: -3.2, count: 10, tread: 0.32, rise: 0.17, landing: 1.1 } as const;
const STEPS_SOUTH = EAST_LOBBY.z[1] + EAST_STEPS.landing + EAST_STEPS.count * EAST_STEPS.tread;
const SHOP: readonly PlanPoint[] = [{ x: 295.5, z: -77.8 }, { x: 322.4, z: -77.8 }, { x: 322.4, z: -50.3 }, { x: 305, z: -50.3 }, { x: 305, z: -61.4 }, { x: 295.5, z: -61.4 }];
const SHOP_LINK: Plot = { x: [303.7, 316.6], z: [-88.4, -77.8] };

const ringOf = (outline: readonly PlanPoint[]): Ring => outline.map(({ x, z }) => [x, z] as const);
export const lowWalls: readonly Ring[] = [
  ...[HALL, HALL_LINK, FOYER, ...FOYER_WINGS, SHOP_LINK, EAST_LOBBY, { x: EAST_STEPS.x, z: [EAST_LOBBY.z[1], STEPS_SOUTH] } as Plot].map((plot) => ringOf(cornersOf(plot))),
  ringOf(SHOP),
];

export function addLowBuildings(kit: Kit): void {
  addLectureHall(kit);
  addPorch(kit);
  addEastLobby(kit);
  addShop(kit);
}

const RIBBED = { spacing: 3, slot: 0.24, panel: { wide: 1, high: 0.5 } } as const;

function addRibbedFascia(kit: Kit, frame: FacadeFrame, { bottom, top }: Readonly<{ bottom: number; top: number }>): void {
  addBox(kit, frame, "concrete", { x: frame.width / 2, bottom, top, width: frame.width, back: 0, front: 0.14 });
  const count = Math.round(frame.width / RIBBED.spacing);
  const bay = frame.width / count;
  for (let index = 0; index <= count; index++) addBox(kit, frame, "concrete", { x: index * bay, bottom: bottom - 0.12, top, width: 0.2, back: 0, front: 0.3 });
  for (let index = 0; index < count; index++) {
    const middle = (index + 0.5) * bay;
    addBox(kit, frame, "boardConcrete", { x: middle, bottom: top - 0.35 - RIBBED.panel.high, top: top - 0.35, width: RIBBED.panel.wide, back: 0.14, front: 0.15 });
    for (const side of [-1, 1]) addBox(kit, frame, "boardConcrete", { x: middle + side * bay * 0.32, bottom: bottom + 0.15, top: top - 0.3, width: RIBBED.slot, back: 0.14, front: 0.15 });
  }
}

function addLectureHall(kit: Kit): void {
  addParapetBlock(kit, { plot: HALL, foot: FOOT, top: 1.4, drop: 0.12, wall: "buffBrick", coping: "concrete" });
  addParapetBlock(kit, { plot: HALL_LINK, foot: FOOT, top: 1, drop: 0.12, wall: "buffBrick", coping: "concrete" });
  for (const side of ["east", "west", "south"] as const) addRibbedFascia(kit, frameOf(HALL, side), { bottom: 0.1, top: 1.35 });
  for (const side of ["east", "west"] as const) addRibbedFascia(kit, frameOf(HALL_LINK, side), { bottom: -0.2, top: 0.95 });
}

const PORCH_ROOF = { bottom: -1.3, top: -0.28 } as const;
const COFFER = { spacing: 1.55, wide: 0.16, deep: 0.28 } as const;
const FOYER_GLASS = { left: 5.6, right: 19.6, doors: 12.6, floor: -4.35 } as const;
const FOYER_SIDE_DOOR = { along: 6.6, floor: -4 } as const;

function addPorch(kit: Kit): void {
  const { bottom, top } = PORCH_ROOF;
  const south = frameOf(PORCH, "south");
  const depth = PORCH.z[1] - PORCH.z[0];
  addBand(kit, { outline: cornersOf(PORCH), bottom, top, edge: "concrete", underside: "panel" });
  for (let x = COFFER.spacing; x < south.width - 0.5; x += COFFER.spacing) addBox(kit, south, "panel", { x, bottom: bottom - COFFER.deep, top: bottom, width: COFFER.wide, back: -depth, front: -0.4 });
  for (let back = 0.5; back < depth; back += COFFER.spacing) addBox(kit, south, "panel", { x: south.width / 2, bottom: bottom - COFFER.deep, top: bottom, width: south.width - 0.8, back: -back - COFFER.wide, front: -back });
  for (const x of PORCH_POSTS) addBox(kit, south, "concrete", { x: x - PORCH.x[0], bottom: FOOT, top: bottom, width: 0.45, back: -1.7, front: -1.25 });
  addFoyer(kit);
}

function addFoyer(kit: Kit): void {
  const top = PORCH_ROOF.bottom;
  const front = frameOf(FOYER, "south");
  const { left, right, doors, floor } = FOYER_GLASS;
  for (const side of ["east", "west"] as const) addPlainWall(kit, frameOf(FOYER, side), { bottom: FOOT, top, material: "buffBrick" });
  for (const wing of FOYER_WINGS) for (const side of ["east", "south", "west"] as const) addPlainWall(kit, frameOf(wing, side), { bottom: FOOT, top, material: "buffBrick" });
  addBox(kit, front, "concrete", { x: (left + right) / 2, bottom: FOOT, top: floor, width: right - left, back: -0.3, front: 0 });
  addCurtain(kit, front, { left, right, bottom: floor, top, columns: 9, rows: 2 });
  for (const aside of [-2.1, 0, 2.1]) addGlassDoors(kit, front, { x: doors + aside, floor, frameMaterial: "steel" });
  const east = frameOf(FOYER, "east");
  addCurtain(kit, east, { left: FOYER_SIDE_DOOR.along - 1.1, right: FOYER_SIDE_DOOR.along + 1.1, bottom: FOYER_SIDE_DOOR.floor, top, columns: 1, rows: 1, frameMaterial: "steel" });
  addGlassDoors(kit, east, { x: FOYER_SIDE_DOOR.along, floor: FOYER_SIDE_DOOR.floor, frameMaterial: "steel" });
  addBox(kit, east, "concrete", { x: FOYER_SIDE_DOOR.along, bottom: FOOT, top: FOYER_SIDE_DOOR.floor, width: 2.8, back: 0, front: 1.6 });
}

function addEastLobby(kit: Kit): void {
  const { floor, count, tread, rise, landing, x } = EAST_STEPS;
  const roof: Plot = { x: [360.8, 365.5], z: [-103.5, -88.3] };
  addBand(kit, { outline: cornersOf(roof), bottom: 0, top: 1.05, edge: "concrete", underside: "panel" });
  const east = frameOf(EAST_LOBBY, "east");
  const south = frameOf(EAST_LOBBY, "south");
  addPlainWall(kit, east, { bottom: FOOT, top: -2.3, material: "buffBrick" });
  addPlainWall(kit, south, { bottom: FOOT, top: floor, material: "buffBrick" });
  addBox(kit, east, "concrete", { x: east.width / 2, bottom: -2.42, top: -2.28, width: east.width, back: 0, front: 0.12 });
  addCurtain(kit, east, { left: 0, right: east.width, bottom: -2.28, top: 0, columns: 6, rows: 1 });
  addCurtain(kit, south, { left: 0, right: south.width, bottom: floor, top: 0, columns: 4, rows: 1 });
  for (const aside of [-1.05, 1.05]) addGlassDoors(kit, south, { x: south.width / 2 + aside, floor, frameMaterial: "sash" });
  const steps = frameOf({ x, z: [EAST_LOBBY.z[0], EAST_LOBBY.z[1]] }, "south");
  addBox(kit, steps, "concrete", { x: steps.width / 2, bottom: FOOT, top: floor, width: steps.width, back: 0, front: landing });
  for (let step = 1; step <= count; step++) addBox(kit, steps, "concrete", { x: steps.width / 2, bottom: FOOT, top: floor - step * rise, width: steps.width, back: landing + (step - 1) * tread, front: landing + step * tread });
  for (const side of [-0.15, steps.width + 0.15]) addBox(kit, steps, "buffBrick", { x: side, bottom: FOOT, top: floor + 0.75, width: 0.4, back: 0, front: landing + 1.2 });
}

const SHOP_TOP = 1.9;
const EAVE = { out: 0.55, high: 0.22, bracket: 0.9 } as const;

function addShop(kit: Kit): void {
  addWall(kit, { path: SHOP, closed: true, bottom: FOOT, top: SHOP_TOP - EAVE.high, material: "buffBrick" });
  addFlatTop(kit, { outline: SHOP, top: SHOP_TOP, drop: 0.1, wall: "concrete", trim: "concrete" });
  SHOP.forEach((from, index) => addBracketedEave(kit, facadeFrame(from, SHOP[(index + 1) % SHOP.length] ?? from)));
  const east = facadeFrame({ x: 322.4, z: -77.8 }, { x: 322.4, z: -50.3 });
  addBox(kit, east, "metalPanel", { x: 3, bottom: -3.1, top: -0.95, width: 1.1, back: 0, front: 0.06 });
  addBox(kit, east, "concrete", { x: 3, bottom: FOOT, top: -3.1, width: 2.6, back: 0, front: 1.5 });
  for (const x of [2.6, 10.5, 18]) addBox(kit, east, "metalPanel", { x, bottom: 0.3, top: 0.8, width: 1.2, back: 0, front: 0.04 });
  addShopLink(kit);
}

function addBracketedEave(kit: Kit, frame: FacadeFrame): void {
  addBox(kit, frame, "concrete", { x: frame.width / 2, bottom: SHOP_TOP - EAVE.high, top: SHOP_TOP - 0.02, width: frame.width, back: 0, front: EAVE.out });
  for (let x = EAVE.bracket / 2; x < frame.width; x += EAVE.bracket) addBox(kit, frame, "concrete", { x, bottom: SHOP_TOP - EAVE.high - 0.2, top: SHOP_TOP - EAVE.high, width: 0.16, back: 0, front: EAVE.out - 0.08 });
}

function addShopLink(kit: Kit): void {
  addParapetBlock(kit, { plot: SHOP_LINK, foot: FOOT, top: 0.75, drop: 0.12, wall: "buffBrick", coping: "concrete" });
  for (const side of ["east", "west"] satisfies readonly Side[]) {
    const frame = frameOf(SHOP_LINK, side);
    for (let x = 1.2; x < frame.width - 0.6; x += 1.15) addFramedWindow(kit, frame, { left: x - 0.25, right: x + 0.25, bottom: -1.4, top: 0, panes: 1 });
  }
}

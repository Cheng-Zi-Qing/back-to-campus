import { ExtrudeGeometry, Shape } from "three";
import { addPlane, addRoundColumns } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { cornersOf } from "../../../src/architecture/parapetBlock";
import { boxBetween, facadeFrame, placedIn } from "../../../src/architecture/parts";
import type { PlanPoint } from "../../../src/architecture/parts";
import { addShingledGlass } from "../../../src/architecture/shingledGlass";
import { addWindowedWall } from "../../../src/architecture/windowedBlock";
import type { WindowSpot } from "../../../src/architecture/windowedBlock";
import { BULGE, FOOT, GROUND_FLOOR, STUDIOS } from "./voxmanPlan";

const CEILING = STUDIOS.bottom - 0.05;
const GLASS_BOX: Plot = { x: [94, 109.1], z: [397.6, 421] };
const LOBBY_BACK = 104;
const RED_HALL_FROM = 434.4;
const BASE: Plot = { x: [94, 109.05], z: [418.8, STUDIOS.plot.z[1]] };
const SECOND_FLOOR = 2.35;
const COLUMN_SPOTS: readonly PlanPoint[] = [{ x: 108.1, z: 399 }, { x: 108.1, z: 406 }, { x: 108.1, z: 413 }, { x: 108.1, z: 420 }, { x: 101.5, z: 398.8 }, { x: 95.5, z: 398.8 }];
const TOPS = { start: 11.8, nose: 12.7, end: 12.4 } as const;
const PANES = { hall: ["clearGlass", "clearGlass", "clearGlass", "fin", "clearGlass", "clearGlass", "clearGlass"], end: ["clearGlass", "clearGlass", "clearGlass"] } as const satisfies Record<string, readonly FacadeMaterial[]>;
const RED_TILES = { along: 16, up: 6, size: 1.12 } as const;
const SLITS = { from: 422, count: 9, apart: 1.08 } as const;

export function addAtrium(kit: Kit): void {
  addGlassCorner(kit);
  addLobby(kit);
  addBulge(kit);
  addStreetBase(kit);
}

function addGlassCorner(kit: Kit): void {
  const north = frameOf(GLASS_BOX, "north");
  const east = frameOf(GLASS_BOX, "east");
  addCurtain(kit, north, { left: 0, right: north.width, bottom: GROUND_FLOOR - 0.4, top: STUDIOS.bottom, columns: 4, rows: 9, glass: "clearGlass" });
  addCurtain(kit, east, { left: 0, right: east.width, bottom: GROUND_FLOOR - 0.4, top: STUDIOS.bottom, columns: 7, rows: 9, glass: "clearGlass" });
  for (const x of [2.2, 5.2]) addGlassDoors(kit, north, { x, floor: GROUND_FLOOR, frameMaterial: "steel", glass: "clearGlass" });
  addBox(kit, north, "paleMetal", { x: 3.4, bottom: 0.72, top: 0.94, width: 9.6, back: 0, front: 2.3 });
}

const slabAt = (kit: Kit, material: FacadeMaterial, { x, z }: Plot, [bottom, top]: readonly [number, number]): void => kit.add(material, boxBetween([x[0], bottom, z[0]], [x[1], top, z[1]]));

function addLobby(kit: Kit): void {
  const { nose, end } = BULGE;
  const [west, east] = [94, 109];
  const rooms: readonly (readonly [FacadeMaterial, Plot, readonly [number, number]])[] = [
    ["concrete", { x: [west, east], z: [397.7, 421] }, [GROUND_FLOOR - 0.3, GROUND_FLOOR]],
    ["litInterior", { x: [west, west + 0.1], z: [397.7, 421] }, [GROUND_FLOOR, CEILING]],
    ["litInterior", { x: [west, LOBBY_BACK], z: [420.9, 421] }, [GROUND_FLOOR, CEILING]],
    ["litInterior", { x: [west, east], z: [397.7, 421] }, [CEILING - 0.1, CEILING]],
    ["interior", { x: [west, 100], z: [403, 421] }, [SECOND_FLOOR - 0.5, SECOND_FLOOR]],
    ["interior", { x: [west, 98], z: [397.7, 421] }, [7, 8.1]],
    ["goldPanel", { x: [LOBBY_BACK - 2.5, LOBBY_BACK], z: [420.8, 420.9] }, [SECOND_FLOOR, SECOND_FLOOR + 2.8]],
    ["litInterior", { x: [LOBBY_BACK, LOBBY_BACK + 0.1], z: [421, RED_HALL_FROM] }, [SECOND_FLOOR, CEILING]],
    ["crimsonGlow", { x: [LOBBY_BACK, LOBBY_BACK + 0.1], z: [RED_HALL_FROM, end.z] }, [SECOND_FLOOR, CEILING]],
    ["crimsonGlow", { x: [LOBBY_BACK, nose.x - 1.2], z: [RED_HALL_FROM - 0.1, RED_HALL_FROM] }, [SECOND_FLOOR, CEILING]],
    ["crimsonGlow", { x: [LOBBY_BACK, end.x - 0.3], z: [end.z - 0.3, end.z - 0.2] }, [SECOND_FLOOR, CEILING]],
    ["crimsonGlow", { x: [LOBBY_BACK, east], z: [RED_HALL_FROM, end.z] }, [CEILING - 0.1, CEILING]],
    ["litInterior", { x: [LOBBY_BACK, east], z: [421, RED_HALL_FROM] }, [CEILING - 0.1, CEILING]],
    ["wood", { x: [LOBBY_BACK, east], z: [421, end.z] }, [SECOND_FLOOR - 0.2, SECOND_FLOOR]],
  ];
  for (const [material, plot, levels] of rooms) slabAt(kit, material, plot, levels);
  addRedTiles(kit);
  addRoundColumns(kit, { spots: COLUMN_SPOTS, radius: 0.32, bottom: GROUND_FLOOR, top: CEILING, material: "panel" });
  const east2 = frameOf(GLASS_BOX, "east");
  for (const { low, high, from, to } of [{ low: GROUND_FLOOR, high: SECOND_FLOOR, from: 14, to: 2.5 }, { low: SECOND_FLOOR, high: 8.1, from: 3, to: 17 }]) {
    const flight = new Shape().moveTo(from, low - 0.4).lineTo(to, high - 0.4).lineTo(to, high + 1).lineTo(from, low + 1).lineTo(from, low - 0.4);
    kit.add("panel", new ExtrudeGeometry(flight, { depth: 2.2, bevelEnabled: false }), placedIn(east2, 0, 0, low < 0 ? -5 : -8));
  }
}

function addRedTiles(kit: Kit): void {
  const { along, up, size } = RED_TILES;
  for (let index = 0; index < along * up; index++) {
    const [column, row] = [index % along, Math.floor(index / along)];
    const z = RED_HALL_FROM + 0.4 + column * size;
    const y = SECOND_FLOOR + 2.4 + row * size;
    const out = 0.2 + ((column * 5 + row * 3) % 4) * 0.22;
    slabAt(kit, (column + row * 2) % 3 === 0 ? "awning" : "crimsonGlow", { x: [LOBBY_BACK, LOBBY_BACK + out], z: [z, z + size * 0.94] }, [y, y + size * 0.94]);
  }
}

function addBulge(kit: Kit): void {
  const { start, nose, end, back, bottom } = BULGE;
  const corners = { start: { ...start, top: TOPS.start }, nose: { ...nose, top: TOPS.nose }, end: { ...end, top: TOPS.end }, back: { ...back, top: TOPS.end } } as const;
  const shared = { bottom, rows: 6, lean: 0.24, trim: "steel" } as const;
  addShingledGlass(kit, { ...shared, from: corners.start, to: corners.nose, panes: PANES.hall });
  addShingledGlass(kit, { ...shared, from: corners.nose, to: corners.end, panes: PANES.end });
  addShingledGlass(kit, { ...shared, from: corners.end, to: corners.back, panes: ["paleMetal"] });
  const outline = [start, nose, end, back];
  const roofAt = ({ z }: PlanPoint): number => (z <= nose.z ? TOPS.start + ((TOPS.nose - TOPS.start) * (z - start.z)) / (nose.z - start.z) : TOPS.nose + ((TOPS.end - TOPS.nose) * (z - nose.z)) / (end.z - nose.z));
  addPlane(kit, { outline, height: roofAt, material: "lightMetal", facing: "up" });
  addPlane(kit, { outline, height: bottom - 0.42, material: "paleMetal", facing: "down" });
  for (const [from, to] of [[start, nose], [nose, end], [end, back]] as const) {
    const frame = facadeFrame(from, to);
    addBox(kit, frame, "lightMetal", { x: frame.width / 2, bottom: bottom - 0.42, top: bottom, width: frame.width, back: -0.2, front: 0.26 });
  }
}

function addStreetBase(kit: Kit): void {
  const frame = frameOf(BASE, "east");
  const at = (z: number): number => BASE.z[1] - z;
  const slits = Array.from({ length: SLITS.count }, (_, index): WindowSpot => ({ opening: { x: at(SLITS.from + index * SLITS.apart), bottom: -1.7, width: 0.4, height: 2.3 }, panes: [1, 1] }));
  const squares = [440.9, 443.8, 447.3, 457, 460.5, 464, 467.5, 471].map((z): WindowSpot => ({ opening: { x: at(z), bottom: -1.3, width: 1.3, height: 1.8 }, panes: [1, 1] }));
  addWindowedWall(kit, frame, { foot: FOOT, top: BULGE.bottom - 0.2, wall: "precast", trim: "precast", frameMaterial: "steel", windows: [...slits, ...squares] });
  addGlassDoors(kit, frame, { x: at(435.3), floor: -2.05, frameMaterial: "wood" });
  const glass = frameOf(GLASS_BOX, "east");
  const ramp = new Shape().moveTo(0, FOOT).lineTo(13, FOOT).lineTo(13, GROUND_FLOOR + 0.2).lineTo(2.3, BULGE.bottom).lineTo(0, BULGE.bottom).lineTo(0, FOOT);
  kit.add("precast", new ExtrudeGeometry(ramp, { depth: 0.24, bevelEnabled: false }), placedIn(glass, 0, 0, 0.1));
  addBox(kit, glass, "glass", { x: 4.6, bottom: -1.5, top: 0, width: 2.2, back: 0.3, front: 0.36 });
  addPlane(kit, { outline: cornersOf({ x: [BASE.x[1], STUDIOS.plot.x[1]], z: [453, BASE.z[1]] }), height: BULGE.bottom - 0.2, material: "precast", facing: "down" });
}

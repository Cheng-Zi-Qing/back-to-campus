import { BoxGeometry, ConeGeometry, Matrix4 } from "three";
import type { BufferGeometry } from "three";
import { addPlane, addWall, smoothOutline } from "../../../src/architecture/curvedBands";
import type { Outline } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { facadeFrame, offsetPath, quadsGeometry, sweepGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { addSpaceFrame, turnedGrid } from "../../../src/architecture/spaceFrame";
import type { Ring } from "../../../src/world/rings";
import { additionWalls, addCarverAddition } from "./carverAddition";
import { addGlassDrum, outlineOf, ringOf } from "./carverParts";

export const CARVER_ID = 155058610;

const CENTER: PlanPoint = { x: -1533.7, z: -271.8 };
const TURN = 20.3;
const EAVES = outlineOf([[-1535, -344.3], [-1476.4, -316.8], [-1464.6, -282.7], [-1497.2, -212.3], [-1532.4, -199.3], [-1591, -226.8], [-1602.8, -260.9], [-1570.1, -331.3]]);
const GLASS_LINE = offsetPath(EAVES, true, -2.2);
const LEVELS = { foot: -3, floor: 4.85, soffit: 8.75, eaves: 10.15, peak: 12.4 } as const;
const EDGE = { northEast: 1, east: 2, south: 3, west: 6 } as const;

const DRUMS: readonly Outline[] = [
  [[-1571.5, -223], [-1575, -216.6], [-1587.5, -217.4], [-1595.5, -221.5], [-1596.8, -225], [-1595, -229], [-1587, -235]],
  [[-1525, -206], [-1528.3, -199], [-1528.3, -193.6], [-1529.6, -192.4], [-1533.5, -192.4], [-1539.5, -195.5], [-1548.6, -203.4], [-1549, -212]],
  [[-1499, -224], [-1491.3, -219.8], [-1491.5, -216], [-1494.3, -211.3], [-1498.5, -209.3], [-1507.8, -206.2], [-1510, -213]],
  [[-1473, -290], [-1465, -286.8], [-1463.2, -285.3], [-1462.3, -281.5], [-1463.5, -278], [-1467.3, -273.2], [-1474, -275]],
  [[-1496, -320], [-1494.5, -326.6], [-1480.5, -326.8], [-1474.3, -323.8], [-1471.4, -320.3], [-1471.6, -317.6], [-1474, -313], [-1480, -311]],
  [[-1596, -251], [-1601.4, -251.2], [-1605.6, -261.5], [-1604.6, -265.7], [-1602, -269.8], [-1594, -271]],
].map((points) => smoothOutline(outlineOf(points as [number, number][]), { closed: true }));

const TRUSS = { module: 9.1, reach: 7, thickness: 0.42, middle: 19.4, rim: 17.5, rimAt: 60 } as const;
const PODS = [[23, -42], [40.6, -23.3], [-14.5, -41], [41, 13.6], [-41.4, -14], [13.8, 41], [-40.8, 22.8], [-23.3, 41]] as const;
const POD = { size: 6.6, foot: 10, top: 14.1 } as const;
const SKYLIGHTS = [[4.4, -4.7], [-4.7, 4.8]] as const;
const SKYLIGHT = { radius: 5.6, foot: 12, top: 16.9 } as const;
const PLATFORM = { left: 28.3, right: 51.5, front: 6, steps: 8, tread: 0.42, rise: 0.25 } as const;

export const carverWalls: readonly Ring[] = [GLASS_LINE, ...DRUMS].map(ringOf).concat(additionWalls);

const edgeOf = (outline: Outline, index: number): FacadeFrame => {
  const [from = CENTER, to = CENTER] = [outline[index], outline[(index + 1) % outline.length]];
  return facadeFrame(from, to);
};

export function deckHeightAt({ x, z }: PlanPoint): number {
  const shares = EAVES.map((from, index) => {
    const to = EAVES[(index + 1) % EAVES.length] ?? from;
    const [normalX, normalZ] = [to.z - from.z, from.x - to.x];
    return (normalX * (x - CENTER.x) + normalZ * (z - CENTER.z)) / (normalX * (from.x - CENTER.x) + normalZ * (from.z - CENTER.z));
  });
  return LEVELS.peak - (LEVELS.peak - LEVELS.eaves) * Math.max(...shares);
}

export function buildCarver(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addRoof(kit);
  addTruss(kit);
  addRoofHouses(kit);
  addGlassWalls(kit);
  for (const outline of DRUMS) addGlassDrum(kit, { outline, foot: LEVELS.foot, floor: LEVELS.floor });
  addSouthEntrance(kit);
  addEastPlatform(kit);
  addCarverAddition(kit);
  return kit.build();
}

function addRoof(kit: Kit): void {
  const { peak, eaves, soffit } = LEVELS;
  kit.add("paleMetal", quadsGeometry(EAVES.map((from, index) => {
    const to = EAVES[(index + 1) % EAVES.length] ?? from;
    const middle = { x: (from.x + to.x) / 2, z: (from.z + to.z) / 2 };
    return [[CENTER.x, peak, CENTER.z], [from.x, eaves, from.z], [middle.x, eaves, middle.z], [to.x, eaves, to.z]] as const;
  })));
  kit.add("metalPanel", sweepGeometry({ path: EAVES, closed: true, profile: [{ out: -0.7, y: soffit }, { out: 0, y: soffit + 0.45 }, { out: 0, y: eaves }, { out: -0.5, y: eaves + 0.03 }] }));
  addPlane(kit, { outline: EAVES, height: soffit, material: "metalPanel", facing: "down" });
}

function addTruss(kit: Kit): void {
  const { module, reach, thickness, middle, rim, rimAt } = TRUSS;
  const chordAt = ({ x, z }: PlanPoint): number => middle - (middle - rim) * Math.min(1, Math.hypot(x - CENTER.x, z - CENTER.z) / rimAt);
  const isNode = (column: number, row: number): boolean => Math.abs(column + row) <= 8 && Math.abs(column - row) <= 9;
  addSpaceFrame(kit, { frame: { spotAt: turnedGrid(CENTER, TURN), module, reach, isNode, chordAt, deckAt: deckHeightAt }, material: "rustSteel", thickness });
}

function addRoofHouses(kit: Kit): void {
  const spotAt = turnedGrid(CENTER, TURN);
  const turn = new Matrix4().makeRotationY((TURN * Math.PI) / 180);
  const put = (along: number, across: number, y: number): Matrix4 => {
    const { x, z } = spotAt(along, across);
    return turn.clone().setPosition(x, y, z);
  };
  for (const [along, across] of PODS) {
    kit.add("rustSteel", new BoxGeometry(POD.size, POD.top - POD.foot, POD.size), put(along, across, (POD.top + POD.foot) / 2));
    kit.add("paleMetal", new BoxGeometry(POD.size + 0.3, 0.15, POD.size + 0.3), put(along, across, POD.top + 0.07));
  }
  for (const [along, across] of SKYLIGHTS) kit.add("paleMetal", new ConeGeometry(SKYLIGHT.radius, SKYLIGHT.top - SKYLIGHT.foot, 4), put(along, across, (SKYLIGHT.top + SKYLIGHT.foot) / 2));
}

function addGlassWalls(kit: Kit): void {
  const { foot, floor, soffit } = LEVELS;
  addWall(kit, { path: GLASS_LINE, closed: true, bottom: foot, top: floor, material: "concrete" });
  addPlane(kit, { outline: EAVES, height: floor, material: "concrete", facing: "up" });
  addWall(kit, { path: EAVES, closed: true, bottom: foot, top: floor, material: "concrete" });
  GLASS_LINE.forEach((_, index) => {
    const frame = edgeOf(GLASS_LINE, index);
    addCurtain(kit, frame, { left: 0, right: frame.width, bottom: floor, top: soffit, columns: Math.round(frame.width / 1.5), rows: 2, frameMaterial: "bronze" });
  });
  for (const index of [EDGE.east, EDGE.west]) {
    const frame = edgeOf(GLASS_LINE, index);
    for (const x of [-4.4, -2.2, 0, 2.2, 4.4]) addGlassDoors(kit, frame, { x: frame.width / 2 + x, floor });
  }
}

function addSouthEntrance(kit: Kit): void {
  const frame = edgeOf(GLASS_LINE, EDGE.south);
  const { floor, soffit } = LEVELS;
  addBox(kit, frame, "bronze", { x: frame.width / 2, bottom: floor, top: soffit, width: 14, back: 0, front: 0.18 });
  for (const x of [-5.5, -3.3, -1.1, 1.1, 3.3, 5.5]) addGlassDoors(kit, frame, { x: frame.width / 2 + x, floor });
}

function addEastPlatform(kit: Kit): void {
  const frame = edgeOf(EAVES, EDGE.east);
  const { left, right, front, steps, tread, rise } = PLATFORM;
  const { foot, floor } = LEVELS;
  addBox(kit, frame, "concrete", { x: (left + right) / 2, bottom: foot, top: floor, width: right - left, back: 0, front });
  for (let step = 1; step <= steps; step++) addBox(kit, frame, "concrete", { x: right + (step - 0.5) * tread, bottom: foot, top: floor - step * rise, width: tread, back: 0, front });
}

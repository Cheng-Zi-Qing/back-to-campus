import { addPlane, addRoundColumns, addWall, smoothOutline } from "../../../src/architecture/curvedBands";
import type { Outline } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors } from "../../../src/architecture/facade";
import type { Kit } from "../../../src/architecture/facade";
import { facadeFrame, offsetPath, sweepGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame } from "../../../src/architecture/parts";
import type { Ring } from "../../../src/world/rings";
import { addGlassDrum, outlineOf, ringOf } from "./carverParts";

const DEEP_FOOT = -10;
const PLAZA = 4.85;
const CURVE = smoothOutline(outlineOf([[-1595.4, -401.9], [-1593.1, -405.2], [-1591.1, -405.7], [-1589, -405], [-1587.5, -403.2], [-1575.5, -383.7], [-1573.5, -381.2], [-1569.7, -379.6], [-1565.7, -379.5], [-1550.1, -382.1], [-1546.9, -381.4], [-1545.4, -379.3], [-1545.9, -375.2]]), { closed: false });
const OFFICES: Outline = [...CURVE, ...outlineOf([[-1560, -372], [-1580, -364], [-1592, -392]])];
const OFFICE = { underside: -3.6, stories: [-3.6, 0.6, 4.8], glassTop: 8.6, top: 9.1, sill: 1.1, bay: 1.5 } as const;
const UNDERCROFT = offsetPath(OFFICES, true, -2.6);

const GYM = outlineOf([[-1585, -354], [-1595.8, -357.2], [-1611, -351.6], [-1626, -389.6], [-1595.4, -401.9], [-1590, -394]]);
const GYM_LEVELS = { roof: 7.5, top: 7.85, frontTop: 10 } as const;
const GYM_FRONT = outlineOf([[-1595.8, -357.2], [-1611, -351.6], [-1612.6, -355.6], [-1597.4, -361.2]]);
const ATRIUM = outlineOf([[-1600, -389], [-1590.5, -395], [-1578, -366.5], [-1545.5, -377], [-1538.4, -359], [-1535.5, -349], [-1549, -342], [-1572, -352], [-1585, -353.5], [-1588.5, -361]]);
const LOBBY = outlineOf([[-1571, -332], [-1580.8, -344.2], [-1584.8, -351.3], [-1595.8, -357.2], [-1580, -360], [-1536, -350], [-1536, -345]]);
const ENTRY_DRUM = smoothOutline(outlineOf([[-1571, -326], [-1574.9, -321.5], [-1581.4, -323.7], [-1585.2, -334.4], [-1580.8, -344.2], [-1570, -334]]), { closed: true });
const TERRACE = smoothOutline(outlineOf([[-1536, -346], [-1538.4, -359], [-1530, -363.1], [-1520.7, -358.7], [-1516.9, -349.5], [-1519, -342.8], [-1517.4, -338.4], [-1513.2, -337], [-1512.4, -332.9]]), { closed: true });

export const additionWalls: readonly Ring[] = [OFFICES, GYM, ATRIUM, LOBBY, ENTRY_DRUM, TERRACE].map(ringOf);

type GlassBox = Readonly<{ outline: Outline; bottom: number; top: number; edges: readonly number[] }>;
const RIM = 0.5;

export function addCarverAddition(kit: Kit): void {
  addOffices(kit);
  addGym(kit);
  addGlassBox(kit, { outline: ATRIUM, bottom: OFFICE.top - 1.6, top: 11.95, edges: ATRIUM.map((_, index) => index) });
  addGlassBox(kit, { outline: LOBBY, bottom: PLAZA, top: 10, edges: [1, 2] });
  addAtriumFace(kit);
  const entry = edgeOf(LOBBY, 2);
  for (const x of [-4.4, -2.2, 0, 2.2, 4.4]) addGlassDoors(kit, entry, { x: entry.width / 2 + x, floor: PLAZA });
  addGlassDrum(kit, { outline: ENTRY_DRUM, foot: 0, floor: PLAZA });
  addGlassDrum(kit, { outline: TERRACE, foot: DEEP_FOOT, floor: PLAZA });
  addTerraceRail(kit);
}

const edgeOf = (outline: Outline, index: number): FacadeFrame => {
  const [from = { x: 0, z: 0 }, to = from] = [outline[index], outline[(index + 1) % outline.length]];
  return facadeFrame(from, to);
};

function addOffices(kit: Kit): void {
  const { underside, stories, glassTop, top, sill, bay } = OFFICE;
  addWall(kit, { path: CURVE, closed: false, bottom: underside, top: glassTop, material: "curtainGlass" });
  for (const floor of stories) {
    kit.add("spandrel", sweepGeometry({ path: CURVE, closed: false, profile: [{ out: 0.03, y: floor }, { out: 0.03, y: floor + sill }] }));
    for (const level of [floor, floor + sill, floor + 2.9]) kit.add("steel", sweepGeometry({ path: CURVE, closed: false, profile: [{ out: 0.04, y: level }, { out: 0.12, y: level }, { out: 0.12, y: level + 0.07 }, { out: 0.04, y: level + 0.07 }] }));
  }
  CURVE.slice(1).forEach((_, index) => {
    const frame = edgeOf(CURVE, index);
    const bays = Math.max(1, Math.round(frame.width / bay));
    for (let post = 0; post < bays; post++) addBox(kit, frame, "steel", { x: (post * frame.width) / bays, bottom: underside, top: glassTop, width: 0.06, back: 0, front: 0.12 });
  });
  kit.add("bronze", sweepGeometry({ path: OFFICES, closed: true, profile: [{ out: 0.15, y: glassTop }, { out: 0.15, y: top }, { out: -0.4, y: top }] }));
  addPlane(kit, { outline: OFFICES, height: top - 0.05, material: "paleMetal", facing: "up" });
  addPlane(kit, { outline: OFFICES, height: underside, material: "panel", facing: "down" });
  addWall(kit, { path: UNDERCROFT, closed: true, bottom: DEEP_FOOT, top: underside, material: "concrete" });
  const columns = offsetPath(CURVE, false, -0.9).filter((_, index) => index % 3 === 1);
  addRoundColumns(kit, { spots: columns, radius: 0.35, bottom: DEEP_FOOT, top: underside, material: "concrete" });
}

function addGym(kit: Kit): void {
  const { roof, top, frontTop } = GYM_LEVELS;
  addWall(kit, { path: GYM, closed: true, bottom: DEEP_FOOT, top, material: "concrete" });
  addPlane(kit, { outline: GYM, height: roof, material: "paleMetal", facing: "up" });
  addWall(kit, { path: GYM_FRONT, closed: true, bottom: PLAZA, top: frontTop, material: "bronze" });
  addPlane(kit, { outline: GYM_FRONT, height: frontTop, material: "bronze", facing: "up" });
  for (const [index, height] of [[1, frontTop - 0.6], [2, top - 0.35]] as const) {
    const frame = edgeOf(GYM, index);
    addCurtain(kit, frame, { left: 0.4, right: frame.width - 0.4, bottom: PLAZA + 0.35, top: height, columns: Math.round(frame.width / 0.5), rows: 1, glass: "channelGlass" });
  }
}

function addGlassBox(kit: Kit, { outline, bottom, top, edges }: GlassBox): void {
  for (const index of edges) {
    const frame = edgeOf(outline, index);
    addCurtain(kit, frame, { left: 0, right: frame.width, bottom, top: top - RIM, columns: Math.max(1, Math.round(frame.width / 1.5)), rows: 2 });
  }
  kit.add("bronze", sweepGeometry({ path: outline, closed: true, profile: [{ out: 0, y: top - RIM }, { out: 0.3, y: top - RIM }, { out: 0.3, y: top }, { out: -0.4, y: top }] }));
  addPlane(kit, { outline, height: top - 0.05, material: "paleMetal", facing: "up" });
}

function addAtriumFace(kit: Kit): void {
  const frame = edgeOf(ATRIUM, 3);
  addBox(kit, frame, "concrete", { x: frame.width / 2, bottom: DEEP_FOOT, top: OFFICE.underside, width: frame.width, back: -0.4, front: 0.05 });
  addCurtain(kit, frame, { left: 0, right: frame.width, bottom: OFFICE.underside, top: 11.4, columns: 12, rows: 7 });
}

function addTerraceRail(kit: Kit): void {
  const path = offsetPath(TERRACE, true, -0.5);
  const floor = PLAZA + 3.1;
  addWall(kit, { path, closed: true, bottom: floor, top: floor + 1, material: "clearGlass" });
  kit.add("steel", sweepGeometry({ path, closed: true, profile: [{ out: -0.03, y: floor + 1 }, { out: 0.03, y: floor + 1 }, { out: 0.03, y: floor + 1.06 }, { out: -0.03, y: floor + 1.06 }] }));
}

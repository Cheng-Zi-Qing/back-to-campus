import { BoxGeometry, Matrix4, Shape, ShapeGeometry } from "three";
import type { BufferGeometry } from "three";
import { addBalusters, addBalustradeRun, addPedestal, addSlopedBar, BALUSTRADE, RAIL_STEPS, railGrime } from "../../../src/architecture/balustrade";
import type { AddStone, RunPoint } from "../../../src/architecture/balustrade";
import { withGrime } from "../../../src/architecture/grime";
import { createMeshKit } from "../../../src/architecture/meshKit";
import type { MeshKit } from "../../../src/architecture/meshKit";
import { boxBetween, sweepGeometry } from "../../../src/architecture/parts";
import type { PlanPoint } from "../../../src/architecture/parts";
import type { Deck } from "../../../src/world/bridges";
import type { Ring } from "../../../src/world/rings";

export type TerraceMaterial = "smoothStone" | "wholeStone" | "paving";
type Kit = MeshKit<TerraceMaterial>;

export const TERRACE_LEVELS = { plaza: -0.78, landing: -1.5, corridor: -3, corner: -1.5, lawn: -3.4 } as const;
const L = TERRACE_LEVELS;
const CENTER_Z = 0.3;
const BURIED = -4.6;
const PLAZA_EDGE = -23.7;
const PLAZA_INNER = -19.6;
const PLAZA_STEPS_TOP = -23.1;
const PLAZA_STEPS_FOOT = -24.5;
const OUTER = -28.5;
const WALL = 0.45;
const REACH = { landing: 9, descentEnd: 13.3, ascentStart: 21.3, corner: 25.2, end: 29.4, hall: 31 } as const;
const BOW = { half: 5, out: 2.5, segments: 48, panels: 3 } as const;
const BAND = { high: 0.36, out: 0.03 } as const;
const PIER = { wide: 0.94, deep: 0.66, courses: 5, course: 0.42, groove: 0.035 } as const;

export const PLAZA_SLAB = { east: PLAZA_INNER, north: CENTER_Z - REACH.hall, south: CENTER_Z + REACH.hall } as const;

type Half = 1 | -1;
const HALVES: readonly Half[] = [1, -1];
const across = (half: Half, reach: number): number => CENTER_Z + half * reach;

export function bowPath(): PlanPoint[] {
  const radius = (BOW.half ** 2 + BOW.out ** 2) / (2 * BOW.out);
  const centerX = OUTER - BOW.out + radius;
  const sweep = Math.asin(BOW.half / radius);
  return Array.from({ length: BOW.segments + 1 }, (_, index) => {
    const angle = -sweep + (2 * sweep * index) / BOW.segments;
    return { x: centerX - Math.cos(angle) * radius, z: CENTER_Z + Math.sin(angle) * radius };
  });
}

export function buildWestTerrace(): ReadonlyMap<TerraceMaterial, BufferGeometry> {
  const kit = createMeshKit<TerraceMaterial>();
  addLanding(kit);
  addBow(kit);
  for (const half of HALVES) {
    addFlights(kit, half);
    addUpperWall(kit, half);
    addOuterWalls(kit, half);
  }
  return kit.build();
}

type Block = Readonly<{ x: readonly [number, number]; reach: readonly [number, number]; top: number }>;

function addBlock(kit: Kit, half: Half, { x, reach, top }: Block, material: TerraceMaterial = "paving"): void {
  const zs = reach.map((value) => across(half, value)).sort((a, b) => a - b);
  kit.add(material, boxBetween([x[0], BURIED, zs[0] ?? 0], [x[1], top, zs[1] ?? 0]));
}

function addLanding(kit: Kit): void {
  addBlock(kit, 1, { x: [PLAZA_EDGE, PLAZA_INNER], reach: [-REACH.hall, -REACH.landing], top: L.plaza });
  addBlock(kit, 1, { x: [PLAZA_EDGE, PLAZA_INNER], reach: [REACH.landing, REACH.hall], top: L.plaza });
  addBlock(kit, 1, { x: [PLAZA_STEPS_TOP, PLAZA_INNER], reach: [-REACH.landing, REACH.landing], top: L.plaza });
  addBlock(kit, 1, { x: [OUTER, PLAZA_STEPS_FOOT + 0.05], reach: [-REACH.landing, REACH.landing], top: L.landing });
  addPlazaSteps(kit, { half: 1, reach: [-REACH.landing, REACH.landing], foot: L.landing });
}

function addPlazaSteps(kit: Kit, { half, reach, foot }: Readonly<{ half: Half; reach: readonly [number, number]; foot: number }>): void {
  const steps = 4;
  const tread = (PLAZA_STEPS_TOP - PLAZA_STEPS_FOOT) / steps;
  for (let index = 0; index < steps; index++) {
    addBlock(kit, half, { x: [PLAZA_STEPS_TOP - (index + 1) * tread, PLAZA_STEPS_TOP - index * tread + 0.02], reach, top: L.plaza - ((index + 1) * (L.plaza - foot)) / (steps + 1) }, "smoothStone");
  }
}

const stoneInto = (kit: Kit): AddStone => (geometry, placement, cut) => kit.add(cut === "whole" ? "wholeStone" : "smoothStone", geometry, placement);

function addBow(kit: Kit): void {
  const path = bowPath();
  const floor = new Shape();
  path.forEach(({ x, z }, index) => (index === 0 ? floor.moveTo(x, -z) : floor.lineTo(x, -z)));
  kit.add("paving", new ShapeGeometry(floor), new Matrix4().makeTranslation(0, L.landing, 0).multiply(new Matrix4().makeRotationX(-Math.PI / 2)));
  const [wall, rail] = bowSections();
  kit.add("smoothStone", sweepGeometry({ path, closed: false, profile: wall }));
  kit.add("smoothStone", withGrime(sweepGeometry({ path, closed: false, profile: rail }), (_, y) => railGrime(y - L.landing)));
  const stone = stoneInto(kit);
  const panel = BOW.segments / BOW.panels;
  const raised = path.map(({ x, z }): RunPoint => ({ x, y: L.landing, z }));
  for (let index = 0; index < BOW.panels; index++) addBalusters(stone, raised.slice(index * panel, (index + 1) * panel + 1));
  raised.forEach((spot, index) => {
    if (index % panel !== 0) return;
    const [before, after] = [raised[index - 1] ?? spot, raised[index + 1] ?? spot];
    const turn = -Math.atan2(after.z - before.z, after.x - before.x);
    addPedestal(stone, spot, turn);
    if (index === 0 || index === BOW.segments) addPier(stone, spot, turn);
  });
}

type Course = Readonly<{ half: number; high: number }>;

function bowSections(): readonly [{ out: number; y: number }[], { out: number; y: number }[]] {
  const { height, plinth, rail } = BALUSTRADE;
  return [
    section(BURIED, [{ half: WALL / 2, high: L.landing - BAND.high - BURIED }, { half: WALL / 2 + BAND.out, high: BAND.high }, { half: 0.16, high: plinth }]),
    section(L.landing + height - rail, RAIL_STEPS),
  ];
}

function section(bottom: number, courses: readonly Course[]): { out: number; y: number }[] {
  const inner = courses.flatMap(({ half, high }, index) => {
    const from = bottom + courses.slice(0, index).reduce((sum, course) => sum + course.high, 0);
    return [{ out: half, y: from }, { out: half, y: from + high }];
  });
  const outer = [...inner].reverse().map(({ out, y }) => ({ out: -out, y }));
  return [...inner, ...outer, ...inner.slice(0, 1)];
}

function addPier(add: AddStone, { x, y, z }: RunPoint, turn: number): void {
  const block = (wide: number, deep: number, top: number, bottom: number): void =>
    add(new BoxGeometry(wide, top - bottom, deep), new Matrix4().makeRotationY(turn).setPosition(x, (top + bottom) / 2, z), "whole");
  block(PIER.wide - 0.06, PIER.deep - 0.06, y - 0.05, BURIED);
  for (let index = 0; index < PIER.courses; index++) block(PIER.wide, PIER.deep, y - index * PIER.course, y - (index + 1) * PIER.course + PIER.groove);
}

type Flight = Readonly<{ reach: readonly [number, number]; from: number; to: number }>;

function addFlight(kit: Kit, half: Half, { reach, from, to }: Flight): void {
  const steps = Math.round(Math.abs(to - from) / 0.165);
  const tread = (reach[1] - reach[0]) / steps;
  for (let index = 0; index < steps; index++) {
    const level = from + ((to - from) * (index + (to < from ? 1 : 0))) / steps;
    const top = to < from ? level : level + (to - from) / steps;
    addBlock(kit, half, { x: [OUTER, PLAZA_EDGE], reach: [reach[0] + index * tread, reach[0] + (index + 1) * tread + 0.01], top }, "smoothStone");
  }
}

function addFlights(kit: Kit, half: Half): void {
  addFlight(kit, half, { reach: [REACH.landing, REACH.descentEnd], from: L.landing, to: L.corridor });
  addBlock(kit, half, { x: [OUTER, PLAZA_EDGE], reach: [REACH.descentEnd, REACH.ascentStart], top: L.corridor });
  addFlight(kit, half, { reach: [REACH.ascentStart, REACH.corner], from: L.corridor, to: L.corner });
  addBlock(kit, half, { x: [OUTER, PLAZA_STEPS_FOOT + 0.05], reach: [REACH.corner, REACH.end], top: L.corner });
  addPlazaSteps(kit, { half, reach: [REACH.corner + 1, REACH.end], foot: L.corner });
  addBlock(kit, half, { x: [OUTER - 0.45, OUTER], reach: [REACH.descentEnd + 0.3, REACH.ascentStart - 0.3], top: L.corridor - 0.16 }, "smoothStone");
  addBlock(kit, half, { x: [OUTER - 0.9, OUTER - 0.45], reach: [REACH.descentEnd + 0.3, REACH.ascentStart - 0.3], top: L.corridor - 0.3 }, "smoothStone");
}

function addUpperWall(kit: Kit, half: Half): void {
  const [near, far] = [REACH.landing - 0.2, REACH.corner + 1];
  addBlock(kit, half, { x: [PLAZA_EDGE - WALL / 2, PLAZA_EDGE + WALL / 2], reach: [near, far], top: L.plaza + 0.02 }, "smoothStone");
  addWallRun(kit, { x: PLAZA_EDGE, y: L.plaza, z: across(half, near) }, { x: PLAZA_EDGE, y: L.plaza, z: across(half, far) }, 4);
}

function addWallBase(add: AddStone, from: RunPoint, to: RunPoint): void {
  addSlopedBar(add, { from, to, bottom: BURIED - Math.min(from.y, to.y), top: 0, thickness: WALL });
  addSlopedBar(add, { from, to, bottom: -BAND.high, top: 0.02, thickness: WALL + 2 * BAND.out });
}

function addWallRun(kit: Kit, from: RunPoint, to: RunPoint, panels: number): void {
  const stone = stoneInto(kit);
  const at = (share: number): RunPoint => ({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share, z: from.z + (to.z - from.z) * share });
  addWallBase(stone, from, to);
  for (let panel = 0; panel < panels; panel++) addBalustradeRun(stone, { from: at(panel / panels), to: at((panel + 1) / panels), pedestals: panel === panels - 1 ? "both" : "start" });
}

function addOuterWalls(kit: Kit, half: Half): void {
  const at = (reach: number, y: number, x: number = OUTER): RunPoint => ({ x, y, z: across(half, reach) });
  const besidePier = at(BOW.half + PIER.wide * 0.8, L.landing);
  addWallBase(stoneInto(kit), at(BOW.half, L.landing), besidePier);
  addWallRun(kit, besidePier, at(REACH.landing, L.landing), 1);
  addWallRun(kit, at(REACH.landing, L.landing), at(REACH.descentEnd, L.corridor), 1);
  addWallRun(kit, at(REACH.ascentStart, L.corridor), at(REACH.corner, L.corner), 1);
  addWallRun(kit, at(REACH.corner, L.corner), at(REACH.end, L.corner), 1);
  addWallRun(kit, at(REACH.end, L.corner), at(REACH.end, L.corner, PLAZA_EDGE), 1);
  addWallRun(kit, at(REACH.end, L.plaza, PLAZA_EDGE), at(REACH.hall - 0.2, L.plaza, PLAZA_EDGE), 1);
  kit.add("smoothStone", sweepGeometry({
    path: [{ x: -39.4, z: across(half, half === 1 ? 0 : 14.8) }, { x: -39.4, z: across(half, half === 1 ? 14.8 : 0) }],
    closed: false,
    profile: [{ out: 0.2, y: -5 }, { out: 0.2, y: -3.82 }, { out: -0.2, y: -3.82 }, { out: -0.2, y: -5 }],
  }));
}

export function westTerraceDecks(): Deck[] {
  const middle = (OUTER + PLAZA_EDGE) / 2;
  const width = PLAZA_EDGE - OUTER;
  const deck = (points: Deck["points"], wide: number): Deck => ({ points, width: wide, kind: "path" });
  const landing = deck([{ x: OUTER - BOW.out, y: L.landing, z: CENTER_Z }, { x: PLAZA_STEPS_FOOT, y: L.landing, z: CENTER_Z }, { x: PLAZA_STEPS_TOP, y: L.plaza, z: CENTER_Z }, { x: PLAZA_INNER, y: L.plaza, z: CENTER_Z }], REACH.landing * 2);
  const halves = HALVES.flatMap((half) => {
    const at = (reach: number, y: number, x: number = middle) => ({ x, y, z: across(half, reach) });
    const cornerMiddle = (REACH.corner + REACH.end) / 2;
    return [
      deck([at(REACH.landing, L.landing), at(REACH.descentEnd, L.corridor), at(REACH.ascentStart, L.corridor), at(REACH.corner, L.corner), at(REACH.end, L.corner)], width),
      deck([at(cornerMiddle, L.corner, PLAZA_STEPS_FOOT), at(cornerMiddle, L.plaza, PLAZA_STEPS_TOP), at(cornerMiddle, L.plaza, PLAZA_INNER)], REACH.end - REACH.corner),
      deck([at(17.3, L.lawn, OUTER - 1.2), at(17.3, L.corridor, OUTER)], REACH.ascentStart - REACH.descentEnd),
      deck([at(9, L.plaza, (PLAZA_EDGE + PLAZA_INNER) / 2), at(REACH.hall, L.plaza, (PLAZA_EDGE + PLAZA_INNER) / 2)], PLAZA_INNER - PLAZA_EDGE),
    ];
  });
  return [landing, ...halves];
}

export function westTerraceWalls(): Ring[] {
  const thin = 0.05;
  const wall = (x0: number, z0: number, x1: number, z1: number): Ring => {
    const [west, east] = [Math.min(x0, x1) - thin, Math.max(x0, x1) + thin];
    const [north, south] = [Math.min(z0, z1) - thin, Math.max(z0, z1) + thin];
    return [[west, north], [east, north], [east, south], [west, south]];
  };
  const bow = bowPath();
  const bowWalls = bow.slice(1).map(({ x, z }, index) => wall(bow[index]?.x ?? x, bow[index]?.z ?? z, x, z));
  const straight = HALVES.flatMap((half) => [
    wall(OUTER, across(half, BOW.half), OUTER, across(half, REACH.descentEnd)),
    wall(OUTER, across(half, REACH.ascentStart), OUTER, across(half, REACH.end)),
    wall(OUTER, across(half, REACH.end), PLAZA_EDGE, across(half, REACH.end)),
    wall(PLAZA_EDGE, across(half, REACH.end), PLAZA_EDGE, across(half, REACH.hall)),
    wall(PLAZA_EDGE, across(half, REACH.landing - 0.2), PLAZA_EDGE, across(half, REACH.corner + 1)),
  ]);
  return [...bowWalls, ...straight];
}

export const terracePlants = [
  ...HALVES.map((half) => ({ x: -30.4, z: across(half, 6.6), height: 2.5, crownRadius: 0.85, species: "spruce" as const })),
  ...HALVES.flatMap((half) => [8.4, 10, 11.6, 13].map((reach) => ({ x: -30, z: across(half, reach), height: 1.25, crownRadius: 0.8, species: "shrub" as const }))),
  ...HALVES.flatMap((half) => [-28.2, -26.8, -25.4].map((x) => ({ x, z: across(half, REACH.end + 0.7), height: 1.3, crownRadius: 0.7, species: "shrub" as const }))),
  ...Array.from({ length: 27 }, (_, index) => ({ x: -38.3, z: CENTER_Z - 14.3 + index * 1.1, height: 0.75, crownRadius: 0.72, species: "shrub" as const })),
];

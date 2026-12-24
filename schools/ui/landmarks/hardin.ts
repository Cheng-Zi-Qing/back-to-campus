import { ConeGeometry, Matrix4 } from "three";
import type { BufferGeometry } from "three";
import { addPlane, addWall } from "../../../src/architecture/curvedBands";
import type { Outline } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit } from "../../../src/architecture/facade";
import { addFold, addFoldCover, addRakedWall } from "../../../src/architecture/foldedWall";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { facadeFrame } from "../../../src/architecture/parts";
import type { PlanPoint } from "../../../src/architecture/parts";
import type { Ring } from "../../../src/world/rings";

export const HARDIN_ID = 119109780;

const outlineOf = (points: Ring): PlanPoint[] => points.map(([x, z]) => ({ x, z }));
const spot = (x: number, z: number): PlanPoint => ({ x, z });
const FOOT = -3;
const RIM_DROP = 0.6;
const RIM_THICK = 0.35;
const WALL = "boardConcrete";
const COVER = "paleMetal";

const LOW = { rim: 7.1, corner: { peak: 10.8, valley: 8.3 } } as const;
const MIDDLE = { rim: 10.9, corner: { peak: 14.8, valley: 11.2 } } as const;
const HIGH = { rim: 14.9, valley: 11.1 } as const;

const NORTH_WEST = outlineOf([[-972.5, -132.33], [-985.78, -133.11], [-985.67, -138.46], [-985.44, -150.51], [-985.55, -156.19], [-980.76, -155.97], [-969.92, -154.74], [-964.36, -154.4], [-964.59, -140.13]]);
const NORTH_EAST = outlineOf([[-943.28, -137.45], [-942.5, -153.29], [-937.37, -153.18], [-925.55, -153.18], [-920.08, -152.73], [-921.3, -118], [-926.5, -121]]);
const SOUTH = outlineOf([[-957, -117.5], [-944.28, -102.99], [-944.62, -92.95], [-950.98, -87.6], [-961.8, -88.04], [-967.26, -93.62], [-966.71, -104.55]]);
const MAIN = outlineOf([
  [-964.59, -140.13], [-957, -146], [-950.8, -146], [-943.28, -137.45], [-926.5, -121], [-921.3, -118], [-921.86, -103.33], [-927.65, -97.64], [-939.81, -97.97],
  [-944.28, -102.99], [-957, -117.5], [-966.71, -104.55], [-971.93, -99.42], [-983.97, -99.98], [-989.34, -105.55], [-989.46, -116.71], [-972.5, -132.33],
]);

type Chamfer = Readonly<{ block: Outline; from: number; inner: PlanPoint; roof: number; sill: number | null }>;
const CHAMFERS: readonly Chamfer[] = [
  { block: MAIN, from: 6, inner: spot(-928.2, -104), roof: HIGH.rim, sill: 6.9 },
  { block: MAIN, from: 8, inner: spot(-938.6, -104), roof: HIGH.rim, sill: 6.9 },
  { block: MAIN, from: 11, inner: spot(-972.4, -105.4), roof: HIGH.rim, sill: 6.9 },
  { block: MAIN, from: 13, inner: spot(-983.4, -106), roof: HIGH.rim, sill: 6.2 },
  { block: SOUTH, from: 2, inner: spot(-951, -98.5), roof: MIDDLE.rim - RIM_DROP, sill: null },
  { block: SOUTH, from: 4, inner: spot(-961.2, -98.7), roof: MIDDLE.rim - RIM_DROP, sill: null },
];

type CornerTower = Readonly<{ block: Outline; at: number; level: typeof LOW | typeof MIDDLE }>;
const JOINT = { spacing: 2.75, below: 1.3, high: 0.045, front: 0.012 } as const;
const CORNER_SIDE = 4.8;
const CORNER_TOWERS: readonly CornerTower[] = [
  { block: NORTH_WEST, at: 1, level: LOW }, { block: NORTH_WEST, at: 4, level: LOW }, { block: NORTH_WEST, at: 7, level: LOW },
  { block: NORTH_EAST, at: 1, level: MIDDLE }, { block: NORTH_EAST, at: 4, level: MIDDLE },
];

type GlassTip = Readonly<{ from: PlanPoint; tip: PlanPoint; to: PlanPoint }>;
const TIP_TOP = 7;
const TIP_FOOT = -1.4;
const TIPS: readonly GlassTip[] = [
  { from: spot(-985.67, -138.46), tip: spot(-992.69, -144.71), to: spot(-985.44, -150.51) },
  { from: spot(-980.76, -155.97), tip: spot(-974.96, -160.76), to: spot(-969.92, -154.74) },
  { from: spot(-957, -146), tip: spot(-953.32, -148.82), to: spot(-950.8, -146) },
  { from: spot(-937.37, -153.18), tip: spot(-930.79, -159.2), to: spot(-925.55, -153.18) },
];
const SKYLIGHTS: Ring = [[-980.5, -117], [-980, -109.5], [-974, -109.5], [-932, -115.5], [-930.5, -109.5], [-938.5, -109.5], [-959.5, -138.5], [-954, -138.5]];
const SKYLIGHT = { radius: 3, high: 3.4 } as const;

export const ENTRANCE = { floor: 6.24, from: SOUTH[1] ?? spot(0, 0), to: SOUTH[2] ?? spot(0, 0), left: 0.7, right: 9.4, deep: 3.2, soffit: 9.7 } as const;
const ENTRANCE_FACE = facadeFrame(ENTRANCE.from, ENTRANCE.to);

function recessCorner(along: number, back: number): PlanPoint {
  const { elements } = ENTRANCE_FACE.matrix;
  const [rightX = 0, , rightZ = 0, , , , , , outX = 0, , outZ = 0, , x = 0, , z = 0] = elements;
  return { x: x + rightX * along - outX * back, z: z + rightZ * along - outZ * back };
}
const RECESS = [recessCorner(ENTRANCE.right, 0), recessCorner(ENTRANCE.right, ENTRANCE.deep), recessCorner(ENTRANCE.left, ENTRANCE.deep), recessCorner(ENTRANCE.left, 0)];
const SOUTH_WITH_RECESS = [...SOUTH.slice(0, 2), ...RECESS, ...SOUTH.slice(2)];

export const hardinWalls: readonly Ring[] = [NORTH_WEST, NORTH_EAST, SOUTH_WITH_RECESS, MAIN, ...TIPS.map(({ from, tip, to }) => [from, tip, to])].map((outline) => outline.map(({ x, z }) => [x, z] as const));

export function buildHardin(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addBlock(kit, NORTH_WEST, LOW.rim);
  addBlock(kit, NORTH_EAST, MIDDLE.rim);
  addBlock(kit, SOUTH, MIDDLE.rim);
  addBlock(kit, MAIN, HIGH.rim);
  for (const chamfer of CHAMFERS) addChamfer(kit, chamfer);
  for (const tower of CORNER_TOWERS) addCornerTower(kit, tower);
  for (const tip of TIPS) addGlassTip(kit, tip);
  for (const [x, z] of SKYLIGHTS) kit.add(COVER, new ConeGeometry(SKYLIGHT.radius, SKYLIGHT.high, 4).toNonIndexed(), new Matrix4().makeTranslation(x, HIGH.rim - RIM_DROP + SKYLIGHT.high / 2, z));
  addHighGlass(kit);
  addEntrance(kit);
  return kit.build();
}

const pointOf = (outline: Outline, index: number): PlanPoint => outline[(index + outline.length) % outline.length] ?? spot(0, 0);

function addBlock(kit: Kit, block: Outline, rim: number): void {
  block.forEach((from, index) => {
    const isOwnFace = CHAMFERS.some((chamfer) => chamfer.block === block && chamfer.from === index) || (block === SOUTH && index === 1);
    if (isOwnFace) return;
    addWall(kit, { path: [from, pointOf(block, index + 1)], closed: false, bottom: FOOT, top: rim, material: WALL });
    addJoints(kit, { from, to: pointOf(block, index + 1), top: rim });
    addRakedWall(kit, { from, to: pointOf(block, index + 1), foot: rim - RIM_DROP - 0.1, tops: [[0, rim], [1, rim]], material: WALL });
  });
  addPlane(kit, { outline: block, height: rim - RIM_DROP, material: "roof", facing: "up" });
}

function addJoints(kit: Kit, { from, to, top }: Readonly<{ from: PlanPoint; to: PlanPoint; top: number }>): void {
  const frame = facadeFrame(from, to);
  for (let level = top - JOINT.below; level > TIP_FOOT; level -= JOINT.spacing) {
    addBox(kit, frame, "metalPanel", { x: frame.width / 2, bottom: level - JOINT.high, top: level, width: frame.width, back: 0, front: JOINT.front });
  }
}

function addChamfer(kit: Kit, { block, from, inner, roof, sill }: Chamfer): void {
  addFold(kit, { from: pointOf(block, from), to: pointOf(block, from + 1), inner, foot: FOOT, roof, peak: HIGH.rim, valley: HIGH.valley, wall: WALL, cover: COVER, sill });
  if (sill === null) addJoints(kit, { from: pointOf(block, from), to: pointOf(block, from + 1), top: HIGH.valley });
}

const towards = (start: PlanPoint, end: PlanPoint): PlanPoint => {
  const share = CORNER_SIDE / Math.hypot(end.x - start.x, end.z - start.z);
  return { x: start.x + (end.x - start.x) * share, z: start.z + (end.z - start.z) * share };
};

function addCornerTower(kit: Kit, { block, at, level: { rim, corner: { peak, valley } } }: CornerTower): void {
  const corner = pointOf(block, at);
  const [before, after] = [towards(corner, pointOf(block, at - 1)), towards(corner, pointOf(block, at + 1))];
  const inner = { x: before.x + after.x - corner.x, z: before.z + after.z - corner.z };
  addRakedWall(kit, { from: before, to: corner, foot: rim - RIM_THICK, tops: [[0, peak], [1, valley]], material: WALL });
  addRakedWall(kit, { from: corner, to: after, foot: rim - RIM_THICK, tops: [[0, valley], [1, peak]], material: WALL });
  for (const [from, to] of [[after, inner], [inner, before]] as const) addRakedWall(kit, { from, to, foot: rim - RIM_DROP, tops: [[0, peak], [1, peak]], material: WALL });
  addFoldCover(kit, { ends: [before, after], dip: corner, inner, peak, valley, material: COVER });
}

function addGlassTip(kit: Kit, { from, tip, to }: GlassTip): void {
  addPlane(kit, { outline: [from, tip, to], height: (corner) => (corner === tip ? TIP_FOOT : TIP_TOP), material: "glass", facing: "up" });
  addRakedWall(kit, { from, to: tip, foot: FOOT, tops: [[0, TIP_TOP - 0.05], [1, TIP_FOOT - 0.05]], material: WALL });
  addRakedWall(kit, { from: tip, to, foot: FOOT, tops: [[0, TIP_FOOT - 0.05], [1, TIP_TOP - 0.05]], material: WALL });
}

function addHighGlass(kit: Kit): void {
  const strip = (block: Outline, from: number, { bottom, top }: Readonly<{ bottom: number; top: number }>): void => {
    const frame = facadeFrame(pointOf(block, from), pointOf(block, from + 1));
    addCurtain(kit, frame, { left: 0.8, right: frame.width - 0.8, bottom, top, columns: Math.round(frame.width / 1.4), rows: 1, glass: "glass", frameMaterial: "bronze" });
  };
  for (const from of [0, 1, 2]) strip(MAIN, from, { bottom: 11.4, top: 14.1 });
  strip(MAIN, 3, { bottom: 11.6, top: 14.1 });
  strip(SOUTH, 3, { bottom: 8.6, top: 10.3 });
}

function addEntrance(kit: Kit): void {
  const { floor, left, right, deep, soffit } = ENTRANCE;
  const { width } = ENTRANCE_FACE;
  const middle = (left + right) / 2;
  addBox(kit, ENTRANCE_FACE, WALL, { x: width / 2, bottom: soffit, top: MIDDLE.rim, width, back: -deep - 0.1, front: 0 });
  addBox(kit, ENTRANCE_FACE, WALL, { x: left / 2, bottom: FOOT, top: soffit, width: left, back: -deep, front: 0 });
  addBox(kit, ENTRANCE_FACE, WALL, { x: (right + width) / 2, bottom: FOOT, top: soffit, width: width - right, back: -deep, front: 0 });
  addBox(kit, ENTRANCE_FACE, "concrete", { x: middle, bottom: FOOT, top: floor, width: right - left, back: -deep - 0.1, front: 0.3 });
  addBox(kit, ENTRANCE_FACE, WALL, { x: middle, bottom: floor, top: soffit, width: 0.45, back: -0.6, front: -0.1 });
  const back = facadeFrame(recessCorner(right, deep), recessCorner(left, deep));
  addCurtain(kit, back, { left: 0, right: back.width, bottom: floor, top: soffit, columns: 8, rows: 2, glass: "glass", frameMaterial: "bronze" });
  for (const share of [0.25, 0.75]) addGlassDoors(kit, back, { x: back.width * share, floor, frameMaterial: "bronze", glass: "glass" });
}

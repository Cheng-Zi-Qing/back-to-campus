import { Float32BufferAttribute } from "three";
import type { BufferGeometry } from "three";
import { addWall } from "../../../src/architecture/curvedBands";
import { addBox, addCurtain, addGlassDoors, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock, addPlainWall } from "../../../src/architecture/parapetBlock";
import { LAID_UV, facadeFrame, quadsGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { addHippedRoof } from "../../../src/architecture/pitchedRoof";
import { addSlantedBlock, flatAt } from "../../../src/architecture/slantedBlock";
import { DRUM_TOP, IATL_SITE, LEVEL, MIRROR_BACK, MIRROR_FRONT, PORCH, STEEL_EAST, STONE_MIDDLE, STONE_NORTH, STONE_SCREEN, STONE_SOUTH, STONE_WEST, WEDGE_BACK, WEDGE_FRONT, drumOutline, mirrorMasses, porchCrown, porchOutline, straightSteelMasses, streetEdge, turnedMasses, vaultAt, vaultWestAt } from "./iatlPlan";
import type { Mass } from "./iatlPlan";
import { addStreetEdge } from "./iatlStreet";

type Parts = ReadonlyMap<FacadeMaterial, BufferGeometry>;
type Pane = Readonly<{ left: number; right: number; bottom: number; top: number; grid?: readonly [columns: number, rows: number] }>;
type Point = readonly [x: number, z: number];
const { foot, ground } = LEVEL;
const DOOR_HIGH = 2.45;

export function buildIatl(): readonly [straight: Parts, turned: Parts] {
  const straight = createMeshKit<FacadeMaterial>();
  addLimestone(straight);
  addSteelEast(straight);
  addMasses(straight, straightSteelMasses, "steelSheet");
  addMasses(straight, mirrorMasses, "mirrorSteel");
  addMirrorOpenings(straight);
  addWedgeEntrance(straight);
  addVault(straight);
  addVaultDoors(straight);
  addStreetEdge(straight);
  const turned = createMeshKit<FacadeMaterial>();
  addMasses(turned, turnedMasses, "steelSheet");
  addTurnedWindows(turned);
  addPorch(turned);
  return [straight.build(), IATL_SITE.place(turned.build())];
}

function addMasses(kit: Kit, masses: readonly Mass[], wall: FacadeMaterial): void {
  for (const mass of masses) addSlantedBlock(kit, { foot, ...mass, wall, roof: mass.slopes.length === 1 && mass.slopes[0]?.rise.x === 0 ? "roof" : wall });
}

const seenFrom = (left: PlanPoint, right: PlanPoint): FacadeFrame => facadeFrame(right, left);
const faceOf = ([left, right]: readonly [Point, Point]): FacadeFrame => seenFrom({ x: left[0], z: left[1] }, { x: right[0], z: right[1] });

function addPanes(kit: Kit, frame: FacadeFrame, panes: readonly Pane[]): void {
  for (const { grid: [columns, rows] = [1, 1], ...pane } of panes) addCurtain(kit, frame, { ...pane, columns, rows, frameMaterial: "paleMetal" });
}

function addLimestone(kit: Kit): void {
  const stone = { foot, wall: "coursedLimestone", coping: "coursedLimestone" } as const;
  for (const plot of [STONE_NORTH, STONE_SOUTH]) addParapetBlock(kit, { ...stone, plot, top: 5.4, drop: 0.3 });
  addParapetBlock(kit, { ...stone, plot: STONE_WEST, top: 0.8, drop: 0.4 });
  addSlantedBlock(kit, { ...stone, outline: plotCorners(STONE_SCREEN), slopes: flatAt(5.3), roof: "coursedLimestone" });
  addSlantedBlock(kit, { ...stone, outline: plotCorners(STONE_MIDDLE), slopes: flatAt(0.4), roof: "roof" });
  const west = frameOf(STONE_WEST, "west");
  addPanes(kit, west, [
    { left: 6.8, right: 14.3, bottom: -13.5, top: -2.1, grid: [5, 5] },
    { left: 77.5, right: 86.5, bottom: -7.5, top: -1.5, grid: [6, 3] },
  ]);
  addBox(kit, frameOf(STONE_WEST, "north"), "door", { x: 3.6, bottom: ground, top: ground + 2.1, width: 1, back: 0, front: 0.05 });
}

const plotCorners = ({ x: [west, east], z: [north, south] }: Plot): readonly PlanPoint[] => [{ x: west, z: north }, { x: east, z: north }, { x: east, z: south }, { x: west, z: south }];

const LAB_FLOORS = [{ bottom: -12.9, top: -10.5 }, { bottom: -8.3, top: -5.8 }, { bottom: -4.3, top: -1.9 }, { bottom: -0.4, top: 3.3 }] as const;

function addSteelEast(kit: Kit): void {
  addParapetBlock(kit, { plot: STEEL_EAST, foot, top: 5.4, drop: 0.9, wall: "steelSheet", coping: "steelSheet" });
  const west = frameOf(STEEL_EAST, "west");
  addPanes(kit, west, LAB_FLOORS.flatMap((level) => [32.3, 36.8].map((left) => ({ ...level, left, right: left + 3, grid: [2, 3] as const }))));
  addPanes(kit, frameOf(STEEL_EAST, "south"), [{ left: 4.4, right: 5.5, bottom: -0.4, top: 3.3, grid: [1, 3] }]);
}

function addMirrorOpenings(kit: Kit): void {
  addPanes(kit, seenFrom(...MIRROR_FRONT), [{ left: 2.4, right: 6.9, bottom: -12.4, top: -9.2, grid: [4, 2] }]);
  const doors = seenFrom(MIRROR_BACK, MIRROR_FRONT[0]);
  addPanes(kit, doors, [{ left: 7.2, right: 16.7, bottom: ground, top: ground + 2.6, grid: [7, 1] }]);
  for (const x of [8.4, 15.5]) addGlassDoors(kit, doors, { x, floor: ground, frameMaterial: "paleMetal" });
}

function addWedgeEntrance(kit: Kit): void {
  const front = seenFrom(...WEDGE_FRONT);
  const opening = { left: 4.6, right: 7.9 } as const;
  addPanes(kit, front, [{ ...opening, bottom: ground, top: -11, grid: [3, 1] }]);
  addGlassDoors(kit, front, { x: (opening.left + opening.right) / 2, floor: ground, frameMaterial: "paleMetal" });
  addBox(kit, front, "paleMetal", { x: (opening.left + opening.right) / 2, bottom: ground + DOOR_HIGH, top: ground + DOOR_HIGH + 0.1, width: opening.right - opening.left, back: 0.08, front: 0.2 });
  addPanes(kit, seenFrom(WEDGE_BACK, WEDGE_FRONT[0]), [{ left: 1.9, right: 4.9, bottom: -13, top: -10, grid: [2, 1] }]);
}

const VAULT_ROWS = 28;
const VAULT_SHARES = [0, 0.25, 0.5, 0.625, 0.75, 0.875, 1] as const;

function addVault(kit: Kit): void {
  const rows = resample(streetEdge, VAULT_ROWS).map((edge) => VAULT_SHARES.map((share) => {
    const west = vaultWestAt(edge.z);
    const x = west + (edge.x - west) * share;
    return [x, vaultAt({ x, z: edge.z }), edge.z] as const;
  }));
  const cells = rows.slice(1).flatMap((row, index) => row.slice(1).map((here, column) => ({ here, west: row[column] ?? here, north: rows[index]?.[column + 1] ?? here, corner: rows[index]?.[column] ?? here })));
  kit.add("slatePanel", alongTheStreet(quadsGeometry(cells.map(({ here, west, north, corner }) => [corner, west, here, north] as const))));
  const [first, last] = [rows[0] ?? [], rows.at(-1) ?? []];
  const eaves = rows.flatMap((row) => row.slice(-1));
  for (const path of [first, eaves, last.toReversed()]) kit.add("copperSheet", quadsGeometry(path.slice(1).map((to, index) => {
    const from = path[index] ?? to;
    return [[to[0], foot, to[2]], [from[0], foot, from[2]], from, to] as const;
  })));
}

const SOUTH_DOOR = { left: 7.4, right: 9.4, high: 2.5 } as const;
const LOADING_MOUTH = { left: 2.6, right: 6.6, high: 3 } as const;
const LOUVER = { width: 2, top: -9.6 } as const;

function addVaultDoors(kit: Kit): void {
  const south = seenFrom({ x: vaultWestAt(-288.7), z: -288.7 }, { x: -141.7, z: -288.7 });
  const middle = (SOUTH_DOOR.left + SOUTH_DOOR.right) / 2;
  addBox(kit, south, "bronze", { x: middle, bottom: ground, top: ground + SOUTH_DOOR.high, width: SOUTH_DOOR.right - SOUTH_DOOR.left, back: 0, front: 0.04 });
  addGlassDoors(kit, south, { x: middle, floor: ground });
  addBox(kit, south, "bronze", { x: LOUVER.width / 2, bottom: ground, top: LOUVER.top, width: LOUVER.width, back: 0, front: 0.05 });
  for (let level = ground + 0.2; level < LOUVER.top; level += 0.25) addBox(kit, south, "fin", { x: LOUVER.width / 2, bottom: level, top: level + 0.05, width: LOUVER.width, back: 0.05, front: 0.1 });
  const north = seenFrom({ x: -142.4, z: -372.5 }, { x: vaultWestAt(-372.5), z: -372.5 });
  addBox(kit, north, "bronze", { x: (LOADING_MOUTH.left + LOADING_MOUTH.right) / 2, bottom: ground, top: ground + LOADING_MOUTH.high, width: LOADING_MOUTH.right - LOADING_MOUTH.left, back: 0, front: 0.05 });
}

function alongTheStreet(roof: BufferGeometry): BufferGeometry {
  const position = roof.getAttribute("position");
  roof.setAttribute("uv", new Float32BufferAttribute(Array.from({ length: position.count }, (_, index) => [position.getZ(index), position.getX(index) - position.getY(index)]).flat(), 2));
  roof.userData[LAID_UV] = true;
  return roof;
}

function resample(path: readonly PlanPoint[], count: number): readonly PlanPoint[] {
  const [first, last] = [path[0], path.at(-1)];
  if (first === undefined || last === undefined) return [];
  return Array.from({ length: count + 1 }, (_, index) => {
    const z = first.z + ((last.z - first.z) * index) / count;
    const after = Math.max(1, path.findIndex((point) => point.z >= z - 1e-6));
    const [from, to] = [path[after - 1] ?? first, path[after] ?? last];
    return { x: from.x + ((to.x - from.x) * (z - from.z)) / (to.z - from.z), z };
  });
}

const LAB_ROW = { ground: { bottom: -13, top: -11.2 }, first: { bottom: -8.9, top: -7 }, second: { bottom: -5.2, top: -3.3 }, third: { bottom: -1.6 - 1.9, top: -1.5 }, fourth: { bottom: 0.2, top: 2.6 } } as const;
const across = (spans: readonly (readonly [number, number])[], levels: readonly Readonly<{ bottom: number; top: number }>[]): readonly Pane[] =>
  levels.flatMap((level) => spans.map(([left, right]) => ({ left, right, ...level })));

function addTurnedWindows(kit: Kit): void {
  addPanes(kit, faceOf([[-12.5, -1.2], [-2.7, -1.2]]), across([[2.6, 4.7], [6.1, 8.2]], [{ bottom: -13.5, top: -10.6 }]));
  addPanes(kit, faceOf([[-9.2, -12.3], [-12.5, -1.2]]), across([[1.9, 3.9], [4.9, 6.8], [7.8, 9.7]], [{ bottom: -13.6, top: -10.7 }]));
  addPanes(kit, faceOf([[-0.2, -11], [-9.2, -12.3]]), across([[1.8, 3.9], [5.5, 7.4]], [{ bottom: -13.8, top: -11.1 }]));
  const step = faceOf([[-6.4, -2.2], [-0.8, -2.2]]);
  addPanes(kit, step, [{ left: 3.1, right: 4.4, bottom: -8.8, top: -6.5 }, { left: 4.4, right: 5.4, bottom: ground, top: -12.1 }]);
  addPanes(kit, faceOf([[-0.8, 0.9], [19.5, 0.9]]), across([[2, 4.35], [5.4, 7.7], [8.7, 11], [12, 14.35]], [{ bottom: -13.1, top: -11.2 }, { bottom: -8.8, top: -6.8 }]));
  addPanes(kit, faceOf([[9, -15], [-0.8, -15]]), across([[2, 4.4], [5.4, 7.9]], [{ bottom: -13.2, top: -11.2 }, { bottom: -8.8, top: -6.8 }]));
  addPanes(kit, faceOf([[26.4, -25.3], [14.9, -25.3]]), across([[0.7, 3], [3.9, 6.2], [7.3, 9.7]], [LAB_ROW.ground, LAB_ROW.first]));
  const back = [[4.7, 6.9], [7.9, 10.1]] as const;
  addPanes(kit, faceOf([[37.6, -21.9], [31.4, -21.9]]), across([[1.7, 3.8]], [LAB_ROW.ground, LAB_ROW.first, LAB_ROW.second]));
  addPanes(kit, faceOf([[37.6, -21.9], [19, -21.9]]), across(back, [LAB_ROW.ground, LAB_ROW.first, LAB_ROW.second]));
  addPanes(kit, faceOf([[37.6, -21.9], [19, -21.9]]), across([[11.9, 13.7], [14.9, 16.6]], [LAB_ROW.third, LAB_ROW.fourth]));
  addPanes(kit, faceOf([[14.8, -15.8], [14.8, -3]]), [{ left: 4.9, right: 8.1, bottom: 2.5, top: 7.8, grid: [2, 3] }]);
}

const CANOPY = [[5.2, -11.5, -30.2], [9.4, -11.5, -32.4], [13.4, -7.7, -27.6], [9, -7.4, -25.2]] as const;

function addPorch(kit: Kit): void {
  porchOutline.forEach((from, index) => addPlainWall(kit, facadeFrame(from, porchOutline[(index + 1) % porchOutline.length] ?? from), { bottom: foot, top: PORCH.eaves, material: "steelSheet" }));
  addHippedRoof(kit, { base: porchOutline, crown: porchCrown, eaves: PORCH.eaves, top: PORCH.top, material: "steelSheet" });
  addWall(kit, { path: drumOutline, closed: true, bottom: PORCH.top - 3, top: DRUM_TOP, material: "steelSheet" });
  addSlantedBlock(kit, { outline: drumOutline, foot: DRUM_TOP - 0.4, slopes: flatAt(DRUM_TOP), wall: "steelSheet", roof: "roof" });
  const entrance = faceOf([[6.6, -25.8], [4.3, -19.5]]);
  addPanes(kit, entrance, [{ left: 1.7, right: 5, bottom: ground, top: -11.7, grid: [3, 1] }]);
  addGlassDoors(kit, entrance, { x: 3.35, floor: ground, frameMaterial: "paleMetal" });
  addPanes(kit, faceOf([[10.4, -30.6], [8.5, -29.7]]), [{ left: 0.2, right: 1.9, bottom: -13.6, top: -11.4 }]);
  kit.add("steelSheet", quadsGeometry([[CANOPY[0], CANOPY[1], CANOPY[2], CANOPY[3]]]));
}

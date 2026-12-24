import { boxBetween, wallGeometry } from "../../../src/architecture/parts";
import type { FacadeFrame, Opening } from "../../../src/architecture/parts";
import type { GroundHeight } from "../../../src/world/buildings/massing";
import { addBox, addCurtain, addFluting, addGlassDoors, addLouveredWindow, DEEP, frameOf, LOUVER_REVEAL } from "../../../src/architecture/facade";
import type { Kit, Plot } from "../../../src/architecture/facade";

type Span = readonly [from: number, to: number];
type OfficeRow = Readonly<{ sill: number; height: number; panelTop: number; panelBottom: number; spans: readonly Span[] }>;

const ANNEX = { west: -35.8, east: -16, north: 236.5, step: 258.5, south: 325, high: 4.5, low: -0.4, top: 15.1 } as const;
const ROOF = 14;
const PATTERN_LENGTH = 21.3;
const UPPER_SPANS: readonly Span[] = [[1.2, 3.5], [4.4, 5.5], [6.0, 6.8], [8.1, 8.8], [9.3, 10.4], [13.3, 14.4], [15.3, 15.7], [16.6, 17.3], [18.6, 19.7], [20.2, 20.6]];
const LOWER_SPANS: readonly Span[] = [[2.0, 2.8], [3.7, 6.4], [7.3, 8.4], [8.9, 10.0], [12.9, 14.0], [15.3, 16.1], [16.5, 17.3], [18.6, 19.3], [19.8, 20.5]];
const STUDIO_SPANS: readonly Span[] = [[27, 28.1], [30, 35.5], [42, 47.5], [52, 53.1], [60, 64]];

export const LOBBY = { x: [-35.8, -17.2], z: [216.5, 249.3], top: 4.45 } as const;
const COLUMN = { x: 0.7, z: 1.3 } as const;
const columnPlots = (): readonly Plot[] =>
  [262, 270.5, 279, 287.5, 296, 304.5, 313, 320.5].flatMap((z) => [ANNEX.west + 2.6, ANNEX.east - 2.6].map((x): Plot =>
    ({ x: [x - COLUMN.x / 2, x + COLUMN.x / 2], z: [z - COLUMN.z / 2, z + COLUMN.z / 2] })));
const BENCHES: readonly Plot[] = [220, 223.6, 227.2, 230.8, 234.4, 238].map((z) => ({ x: [-12.4, -11.6], z: [z - 0.9, z + 0.9] }));
export const annexFootings: readonly Plot[] = [...columnPlots(), ...BENCHES];
export const NAME_WALL = { x: -20.6, z: 244.1, y: -1.55, width: 5.2 } as const;

const repeated = (spans: readonly Span[], length: number): readonly Span[] =>
  Array.from({ length: Math.ceil(length / PATTERN_LENGTH) }, (_, turn) => turn).flatMap((turn) =>
    spans.map(([from, to]): Span => turn % 2 === 0
      ? [turn * PATTERN_LENGTH + from, turn * PATTERN_LENGTH + to]
      : [(turn + 1) * PATTERN_LENGTH - to, (turn + 1) * PATTERN_LENGTH - from]))
    .filter(([, to]) => to < length - 0.8);

const officeRows = (length: number): readonly OfficeRow[] => [
  { sill: 10.65, height: 1.77, panelTop: 15, panelBottom: 10.6, spans: repeated(UPPER_SPANS, length) },
  { sill: 6.46, height: 1.75, panelTop: 10.55, panelBottom: ANNEX.high, spans: repeated(LOWER_SPANS, length) },
];

export function addAnnex(kit: Kit, groundAt: GroundHeight): void {
  const { west, east, north, step, south, high, low, top } = ANNEX;
  const length = south - north;
  const whole: Plot = { x: [west, east], z: [north, south] };
  const studio: Plot = { x: [west, east], z: [step, south] };
  const rows = officeRows(length);
  addPanelWall(kit, frameOf(whole, "east"), { bottom: high, rows, fromRight: true });
  addPanelWall(kit, frameOf(whole, "west"), { bottom: high, rows, fromRight: false });
  addPanelWall(kit, frameOf(studio, "east"), {
    bottom: low, top: high, fromRight: true,
    rows: [{ sill: 0.7, height: 2.9, panelTop: high, panelBottom: low, spans: STUDIO_SPANS.map(([from, to]): Span => [from - (step - north), to - (step - north)]) }],
  });
  addStudioGlass(kit);
  for (const [plot, side, bottom] of [[whole, "south", low], [whole, "north", high], [studio, "north", low]] as const) {
    const frame = frameOf(plot, side);
    const wallTop = plot === studio ? high : top;
    kit.add("panel", wallGeometry({ width: frame.width, bottom, top: wallTop, openings: [], reveal: 0 }), frame.matrix);
  }
  const end = frameOf(whole, "south");
  addCurtain(kit, end, { left: end.width * 0.3, right: end.width * 0.42, bottom: 5.4, top: 14.4, columns: 1, rows: 7 });
  for (const level of [low + 2.4, high, high + 3, high + 6]) addBox(kit, end, "fin", { x: end.width / 2, bottom: level, top: level + 0.05, width: end.width, back: 0, front: 0.04 });
  kit.add("fluted", boxBetween([west, high - 0.12, north], [east, high, step]));
  kit.add("fluted", boxBetween([west, low - 0.12, step], [east, low, south]));
  kit.add("roof", boxBetween([west, ROOF - 0.1, north], [east, ROOF, south]));
  for (const [from, to] of [[[west, north], [east, north + 0.4]], [[west, south - 0.4], [east, south]], [[west, north], [west + 0.4, south]], [[east - 0.4, north], [east, south]]] as const) kit.add("panel", boxBetween([from[0], ROOF - 0.1, from[1]], [to[0], top, to[1]]));
  kit.add("panel", boxBetween([-35.5, ROOF, 236.8], [-23, 17.7, 245]));
  for (const { x, z } of columnPlots()) kit.add("concrete", boxBetween([x[0], DEEP, z[0]], [x[1], low, z[1]]));
  for (const { x, z } of BENCHES) {
    const ground = groundAt((x[0] + x[1]) / 2, (z[0] + z[1]) / 2);
    kit.add("concrete", boxBetween([x[0], ground - 0.5, z[0]], [x[1], ground + 0.75, z[1]]));
  }
}

type PanelWall = Readonly<{ bottom: number; top?: number; rows: readonly OfficeRow[]; fromRight: boolean }>;

function addPanelWall(kit: Kit, frame: FacadeFrame, { bottom, top = ANNEX.top, rows, fromRight }: PanelWall): void {
  const openings = rows.flatMap((row) => row.spans.map(([from, to]) => {
    const middle = (from + to) / 2;
    const opening: Opening = { x: fromRight ? frame.width - middle : middle, bottom: row.sill, width: to - from, height: row.height };
    return { opening, row };
  }));
  kit.add("panel", wallGeometry({ width: frame.width, bottom, top, openings: openings.map(({ opening }) => opening), reveal: LOUVER_REVEAL }), frame.matrix);
  for (const { opening, row } of openings) {
    addLouveredWindow(kit, frame, opening);
    addFluting(kit, frame, { ...opening, bottom: row.panelBottom, height: opening.bottom - row.panelBottom });
    const head = opening.bottom + opening.height;
    addFluting(kit, frame, { ...opening, bottom: head, height: row.panelTop - head });
  }
  for (const { panelBottom } of rows) addBox(kit, frame, "fin", { x: frame.width / 2, bottom: panelBottom, top: panelBottom + 0.05, width: frame.width, back: 0, front: 0.05 });
}

const STUDIO_GLASS_END = 300;

function addStudioGlass(kit: Kit): void {
  const { west, east, north, south, step, low, high } = ANNEX;
  const glazed = frameOf({ x: [west, east], z: [north, STUDIO_GLASS_END] }, "west");
  addCurtain(kit, glazed, { left: 0, right: glazed.width, bottom: low, top: high, columns: 42, rows: 1 });
  addBox(kit, glazed, "spandrel", { x: glazed.width / 2, bottom: low, top: low + 1.5, width: glazed.width, back: 0.08, front: 0.12 });
  for (let x = step - north; x < glazed.width; x += 0.5) addBox(kit, glazed, "fin", { x, bottom: low, top: high, width: 0.06, back: 0.1, front: 0.4 });
  const solid = frameOf({ x: [west, east], z: [STUDIO_GLASS_END, south] }, "west");
  kit.add("panel", wallGeometry({ width: solid.width, bottom: low, top: high, openings: [], reveal: 0 }), solid.matrix);
}

const MULLION = 1.45;
const GALLERY = { bottom: 0.55, top: 1.3 } as const;

export function addLobby(kit: Kit, groundAt: GroundHeight): void {
  const { x: [west, east], z: [north, south], top } = LOBBY;
  const floor = groundAt(east + 1.5, south - 6) + 0.08;
  kit.add("concrete", boxBetween([west, DEEP, north], [east + 0.25, floor, south + 0.25]));
  kit.add("steel", boxBetween([west, top - 0.18, north], [east + 0.2, top, south]));
  kit.add("interior", boxBetween([west, GALLERY.bottom + 0.2, north], [east - 2.4, GALLERY.top - 0.2, south - 0.4]));
  kit.add("interior", boxBetween([west + 0.3, top - 0.3, north], [east - 0.2, top - 0.2, south - 0.2]));
  kit.add("interior", boxBetween([NAME_WALL.x - 0.3, floor, 239], [NAME_WALL.x - 0.05, GALLERY.bottom + 0.2, 248.2]));
  kit.add("interior", boxBetween([west + 6, floor, north], [west + 6.3, top - 0.3, south - 1]));
  for (const side of ["east", "south", "west"] as const) {
    const frame = frameOf(LOBBY, side);
    const bottom = side === "west" ? floor - 4 : floor;
    addCurtain(kit, frame, { left: 0.05, right: frame.width - 0.05, bottom, top: top - 0.18, columns: Math.round(frame.width / MULLION), rows: 1, glass: "clearGlass" });
    addBox(kit, frame, "spandrel", { x: frame.width / 2, bottom: GALLERY.bottom, top: GALLERY.top, width: frame.width, back: 0.05, front: 0.12 });
  }
  addStudyTables(kit, floor);
  const entry = frameOf(LOBBY, "south");
  for (const offset of [2.6, 4.7]) addGlassDoors(kit, entry, { x: entry.width - offset, floor, frameMaterial: "steel" });
}

const TABLE_ROWS = [219.5, 223, 226.5, 230, 233.5] as const;
const TABLE_COLUMNS = [-25.2, -22, -18.9] as const;

function addStudyTables(kit: Kit, floor: number): void {
  for (const level of [floor, GALLERY.top - 0.2]) {
    for (const x of level === floor ? TABLE_COLUMNS : TABLE_COLUMNS.slice(0, 2)) {
      for (const z of TABLE_ROWS) {
        kit.add("wood", boxBetween([x - 0.45, level + 0.7, z - 0.8], [x + 0.45, level + 0.75, z + 0.8]));
        kit.add("steel", boxBetween([x - 0.06, level, z - 0.06], [x + 0.06, level + 0.7, z + 0.06]));
        for (const side of [-1, 1]) for (const along of [-0.4, 0.4]) addChair(kit, { x: x + side * 0.72, z: z + along, level, side });
      }
    }
  }
}

function addChair(kit: Kit, { x, z, level, side }: Readonly<{ x: number; z: number; level: number; side: number }>): void {
  kit.add("fin", boxBetween([x - 0.21, level + 0.42, z - 0.21], [x + 0.21, level + 0.47, z + 0.21]));
  kit.add("fin", boxBetween([x - 0.03, level, z - 0.03], [x + 0.03, level + 0.42, z + 0.03]));
  const back = x + side * 0.2;
  kit.add("fin", boxBetween([back - 0.02, level + 0.47, z - 0.21], [back + 0.02, level + 0.88, z + 0.21]));
}

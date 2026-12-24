import { addQuoins } from "../../../src/architecture/classicalParts";
import { addBox, frameOf } from "../../../src/architecture/facade";
import type { Kit, Plot } from "../../../src/architecture/facade";
import { addLowArchWall } from "../../../src/architecture/lowArch";
import type { FacadeFrame } from "../../../src/architecture/parts";
import { addParapetBlock } from "../../../src/architecture/parapetBlock";
import { addStrut } from "../../../src/architecture/strut";
import { addWindowedWall } from "../../../src/architecture/windowedBlock";
import type { WindowSpot } from "../../../src/architecture/windowedBlock";
import { FOOT, LEVEL, MATERIAL, NORTH_WING, REAR_STOREY, SOUTH_WING, STAIR, UPPER_ROWS, WALL_TOP } from "./currierPlan";
import { archAt, QUOINS } from "./currierWall";

const { brick, stone, white } = MATERIAL;
const WINDOW_WIDTH = 1.3;
const STEP_BACK = 0.35;
const STREET_STEPS = [{ reach: 1.2, top: 19.4 }, { reach: 4.1, top: 21 }] as const;
const COURT_STEPS = [{ reach: 1.2, top: 21.5 }, { reach: 4.1, top: 22.2 }] as const;
const GABLE_TOP = 23;
const GLASS_STRIP = { x: 2.7, width: 1.9, bottom: 5.2, top: 18.4 } as const;

type WestEnd = Readonly<{ plot: Plot; columns: readonly number[]; isCourtAtStart: boolean }>;
export const WEST_ENDS: Readonly<Record<"north" | "south", WestEnd>> = {
  north: { plot: NORTH_WING, columns: [3, 12], isCourtAtStart: false },
  south: { plot: SOUTH_WING, columns: [2.6, 13.4], isCourtAtStart: true },
};

export function addWestEnds(kit: Kit): void {
  for (const end of Object.values(WEST_ENDS)) addWestEnd(kit, end);
  addGlassStair(kit);
  addFireEscape(kit, frameOf(SOUTH_WING, "west"));
}

function addWestEnd(kit: Kit, { plot, columns, isCourtAtStart }: WestEnd): void {
  const frame = frameOf(plot, "west");
  const court = isCourtAtStart ? columns[0] : columns.at(-1);
  const upper = columns.flatMap((x) => [...UPPER_ROWS, ...(x === court ? [REAR_STOREY.row] : [])].map(({ sill, height }): WindowSpot => ({ opening: { x, bottom: sill, width: WINDOW_WIDTH, height }, panes: [1, 2] })));
  addLowArchWall(kit, frame, { bottom: FOOT, top: LEVEL.string, depth: 0.35, wall: brick, trim: white, arches: columns.map((x) => archAt(x)) });
  addWindowedWall(kit, frame, { foot: LEVEL.string, top: WALL_TOP, wall: brick, trim: white, windows: upper.filter(({ opening }) => opening.bottom < WALL_TOP) });
  for (const level of [LEVEL.string, LEVEL.band]) for (const x of columns) addBox(kit, frame, stone, { x, bottom: level, top: level + 0.3, width: 3, back: 0, front: 0.07 });
  for (const corner of ["start", "end"] as const) addQuoins(kit, frame, { ...QUOINS, corner });
  addSteppedGable(kit, frame, isCourtAtStart);
  for (const { opening } of upper.filter(({ opening: { bottom } }) => bottom > WALL_TOP)) {
    addBox(kit, frame, white, { x: opening.x, bottom: opening.bottom - 0.1, top: opening.bottom + opening.height + 0.1, width: opening.width + 0.2, back: 0.12, front: 0.17 });
    addBox(kit, frame, "glass", { x: opening.x, bottom: opening.bottom, top: opening.bottom + opening.height, width: opening.width, back: 0.17, front: 0.18 });
    addBox(kit, frame, white, { x: opening.x, bottom: opening.bottom + opening.height / 2 - 0.04, top: opening.bottom + opening.height / 2 + 0.04, width: opening.width, back: 0.18, front: 0.22 });
  }
}

function addSteppedGable(kit: Kit, frame: FacadeFrame, isCourtAtStart: boolean): void {
  const [atStart, atEnd] = isCourtAtStart ? [COURT_STEPS, STREET_STEPS] : [STREET_STEPS, COURT_STEPS];
  const runs = [
    ...stepsFrom(atStart).map(({ from, to, top }) => ({ from, to, top })),
    { from: atStart[1].reach, to: frame.width - atEnd[1].reach, top: GABLE_TOP },
    ...stepsFrom(atEnd).map(({ from, to, top }) => ({ from: frame.width - to, to: frame.width - from, top })),
  ];
  for (const { from, to, top } of runs) {
    const [x, width] = [(from + to) / 2, to - from];
    addBox(kit, frame, brick, { x, bottom: WALL_TOP - 0.05, top, width, back: -STEP_BACK, front: 0.12 });
    addBox(kit, frame, stone, { x, bottom: top, top: top + 0.14, width: width + 0.1, back: -STEP_BACK - 0.06, front: 0.18 });
  }
}

const stepsFrom = (steps: typeof STREET_STEPS | typeof COURT_STEPS): readonly Readonly<{ from: number; to: number; top: number }>[] =>
  steps.map(({ reach, top }, index) => ({ from: steps[index - 1]?.reach ?? 0, to: reach, top }));

function addGlassStair(kit: Kit): void {
  addParapetBlock(kit, { plot: STAIR, foot: FOOT, top: 21.1, drop: 0.5, wall: brick, coping: stone });
  const { x, width, bottom, top } = GLASS_STRIP;
  const frame = frameOf(STAIR, "west");
  addBox(kit, frame, "glassBlock", { x, bottom, top, width, back: 0, front: 0.04 });
  for (let level: number = bottom; level <= top; level += 3.3) addBox(kit, frame, stone, { x, bottom: level - 0.06, top: level + 0.06, width, back: 0, front: 0.07 });
}

const ESCAPE = { from: 4.4, to: 10.6, deep: 1.5, floors: [8.75, 11.85, 15.1], thick: 0.1, rail: 1.05, post: 0.07 } as const;

function addFireEscape(kit: Kit, frame: FacadeFrame): void {
  const { from, to, deep, floors, thick, rail, post } = ESCAPE;
  const middle = (from + to) / 2;
  for (const [index, floor] of floors.entries()) {
    addBox(kit, frame, "maroonSteel", { x: middle, bottom: floor - thick, top: floor, width: to - from, back: 0.05, front: deep });
    for (const share of [0.5, 1]) {
      addBox(kit, frame, "maroonSteel", { x: middle, bottom: floor + rail * share - 0.05, top: floor + rail * share, width: to - from, back: deep - 0.05, front: deep });
      for (const x of [from, to]) addBox(kit, frame, "maroonSteel", { x, bottom: floor + rail * share - 0.05, top: floor + rail * share, width: 0.05, back: 0.05, front: deep });
    }
    addBox(kit, frame, "maroonSteel", { x: middle, bottom: floor, top: floor + 2.05, width: 0.95, back: 0, front: 0.05 });
    const above = floors[index + 1];
    if (above === undefined) continue;
    const run = index % 2 === 0 ? [from + 0.6, to - 1.2] as const : [to - 0.6, from + 1.2] as const;
    for (const back of [0.75, deep - 0.15]) addStrut(kit, frame, "maroonSteel", { from: [run[0], floor], to: [run[1], above], thick: 0.18, back, front: back + 0.05 });
  }
  for (const x of [from, to]) addBox(kit, frame, "maroonSteel", { x, bottom: 6, top: 15.1 + rail, width: post, back: deep - post, front: deep });
}

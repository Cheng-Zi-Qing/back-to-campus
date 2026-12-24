import { ExtrudeGeometry, Shape, SphereGeometry } from "three";
import type { BufferGeometry } from "three";
import { addBalustradeRun } from "../../../src/architecture/balustrade";
import { addQuoins } from "../../../src/architecture/classicalParts";
import { addDomedTurret, addLoft, addShield, addSteppedCorbel, cantedOutline } from "../../../src/architecture/collegiateGothic";
import type { Canted } from "../../../src/architecture/collegiateGothic";
import { addBox, frameOf, ringOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot, WindowRow } from "../../../src/architecture/facade";
import type { Sign } from "../../../src/architecture/lettering";
import { addLowArchWall } from "../../../src/architecture/lowArch";
import type { LowArch } from "../../../src/architecture/lowArch";
import { createMeshKit } from "../../../src/architecture/meshKit";
import { addParapetBlock } from "../../../src/architecture/parapetBlock";
import { facadeFrame, placedIn } from "../../../src/architecture/parts";
import type { FacadeFrame } from "../../../src/architecture/parts";
import { addWindowedWall } from "../../../src/architecture/windowedBlock";
import type { WindowSpot } from "../../../src/architecture/windowedBlock";
import { requirePresent } from "../../../src/invariant";
import type { Ring } from "../../../src/world/rings";

export const MEDICAL_LABORATORIES_ID = 155058651;
const STONE = "agedStone";
const TRIM = "precast";
const BRICK = "brownBrick";
const SHUTTER = "terracotta";

const FACE_X = -759.85;
const CENTER_Z = 19.25;
const HALF_GATE = 5.75;
const RECESS = { north: 3.1, south: 37.8 } as const;
const FOOT = 4.6;
const DOOR_FLOOR = 6.9;
const COURSES = [11.8, 19.2] as const;
const TOP = 23.1;
const PAVILION = { aside: 14.4, half: 1.75, out: 0.42, top: 24.1 } as const;

const wallBetween = (north: number, south: number, out = 0): FacadeFrame => facadeFrame({ x: FACE_X + out, z: north }, { x: FACE_X + out, z: south });
const gate = wallBetween(CENTER_Z - HALF_GATE, CENTER_Z + HALF_GATE);
const middle = gate.width / 2;

export function buildMedicalLaboratoriesGate(): ReadonlyMap<FacadeMaterial, BufferGeometry> {
  const kit = createMeshKit<FacadeMaterial>();
  addGateWall(kit);
  addDoors(kit);
  addOriel(kit);
  addTurrets(kit);
  addBrickSides(kit);
  addParapet(kit);
  addApproach(kit);
  return kit.build();
}

const MAIN_ARCH: LowArch = { x: middle, width: 2.35, sill: DOOR_FLOOR, springing: 9.1, rise: 0.8, panes: [4, 3], isOpen: true };
const SIDE_ARCHES = [-3.75, 3.75].map((aside): LowArch => ({ x: middle + aside, width: 1.1, sill: DOOR_FLOOR, springing: 8.45, rise: 0.35, panes: [2, 4], isOpen: true }));
const GATE_ROWS: readonly WindowRow[] = [{ sill: 12.45, height: 2.45 }, { sill: 16.25, height: 2.5 }];
const SHUTTERS = { bottom: 20.7, top: 22.2 } as const;

function addGateWall(kit: Kit): void {
  addLowArchWall(kit, gate, { bottom: FOOT, top: COURSES[0], depth: 0.45, wall: STONE, trim: TRIM, arches: [MAIN_ARCH, ...SIDE_ARCHES] });
  const windows = GATE_ROWS.flatMap(({ sill, height }) => [-3.6, 3.6].map((aside): WindowSpot => ({ opening: { x: middle + aside, bottom: sill, width: 1.2, height }, panes: [1, 2] })));
  addWindowedWall(kit, gate, { foot: COURSES[0], top: TOP, wall: STONE, trim: TRIM, windows });
  addCourses(kit, gate);
  for (const aside of [-3.6, 0, 3.6]) addShutter(kit, gate, { x: middle + aside, width: 1.2 });
  for (const aside of [-3.6, 3.6]) addShield(kit, gate, { x: middle + aside, y: 19.95, height: 0.75, stone: TRIM, hasScrolls: true });
  for (const aside of [-3.7, 3.7]) addShield(kit, gate, { x: middle + aside, y: 10.8, height: 1, stone: TRIM });
  for (const { x } of SIDE_ARCHES) addHood(kit, gate, { x, top: 9.35, width: 1.9 });
  for (const aside of [-3.6, 3.6]) addHood(kit, gate, { x: middle + aside, top: 15.4, width: 1.9 });
}

function addHood(kit: Kit, frame: FacadeFrame, { x, top, width }: Readonly<{ x: number; top: number; width: number }>): void {
  addBox(kit, frame, TRIM, { x, bottom: top - 0.13, top, width, back: 0, front: 0.12 });
  for (const side of [-1, 1]) addBox(kit, frame, TRIM, { x: x + (side * (width - 0.13)) / 2, bottom: top - 0.5, top: top - 0.13, width: 0.13, back: 0, front: 0.1 });
}

function addCourses(kit: Kit, frame: FacadeFrame): void {
  for (const level of COURSES) addBox(kit, frame, TRIM, { x: frame.width / 2, bottom: level, top: level + 0.2, width: frame.width, back: 0, front: 0.14 });
}

function addShutter(kit: Kit, frame: FacadeFrame, { x, width }: Readonly<{ x: number; width: number }>): void {
  const { bottom, top } = SHUTTERS;
  addBox(kit, frame, TRIM, { x, bottom: bottom - 0.12, top: top + 0.12, width: width + 0.24, back: 0, front: 0.05 });
  addBox(kit, frame, SHUTTER, { x, bottom, top, width, back: 0, front: 0.07 });
  const slats = Math.round(width / 0.15);
  for (let slat = 0; slat < slats; slat++) addBox(kit, frame, SHUTTER, { x: x - width / 2 + (slat + 0.5) * (width / slats), bottom, top, width: 0.07, back: 0.07, front: 0.1 });
}

const DOOR = { back: -0.42, front: -0.36, glass: -0.34 } as const;

function addDoors(kit: Kit): void {
  for (const { x, width, springing, rise } of [MAIN_ARCH, ...SIDE_ARCHES]) {
    const leaves = width > 2 ? [-width / 4, width / 4] : [0];
    const leafWidth = width / leaves.length;
    addBox(kit, gate, "darkTimber", { x, bottom: DOOR_FLOOR, top: springing + rise, width, back: DOOR.back, front: DOOR.front });
    for (const aside of leaves) {
      addBox(kit, gate, "curtainGlass", { x: x + aside, bottom: DOOR_FLOOR + 0.5, top: springing - 0.25, width: leafWidth * 0.55, back: DOOR.front, front: DOOR.glass });
      addBox(kit, gate, "darkTimber", { x: x + aside, bottom: DOOR_FLOOR + 0.5, top: springing - 0.25, width: 0.05, back: DOOR.front, front: DOOR.glass + 0.03 });
      for (const share of [0.25, 0.5, 0.75]) {
        const level = DOOR_FLOOR + 0.5 + share * (springing - 0.75 - DOOR_FLOOR);
        addBox(kit, gate, "darkTimber", { x: x + aside, bottom: level, top: level + 0.05, width: leafWidth * 0.55, back: DOOR.front, front: DOOR.glass + 0.03 });
      }
    }
    if (leaves.length > 1) addBox(kit, gate, "curtainGlass", { x, bottom: springing + 0.02, top: springing + 0.38, width: width * 0.7, back: DOOR.front, front: DOOR.glass });
  }
  for (const side of [-1, 1]) addBox(kit, gate, "bronze", { x: middle + side * 2.35, bottom: 9, top: 9.5, width: 0.2, back: 0.05, front: 0.28 });
}

const BAY: Canted = { x: middle, width: 4.4, depth: 1, cant: 1 };
const BAY_LEVELS = { foot: 12.1, top: 20 } as const;
const BAY_ROWS: readonly WindowRow[] = [{ sill: 12.75, height: 2.35 }, { sill: 16.65, height: 2.3 }];

function addOriel(kit: Kit): void {
  addSteppedCorbel(kit, gate, { bay: BAY, bottom: 11.1, top: BAY_LEVELS.foot, steps: 4, material: TRIM });
  const outline = cantedOutline(gate, BAY);
  outline.slice(1).forEach((to, index) => {
    const frame = facadeFrame(requirePresent(outline[index], "bay corner"), to);
    const isFront = index === 1;
    const windows = BAY_ROWS.flatMap(({ sill, height }) => (isFront ? [-0.56, 0.56] : [0]).map((aside): WindowSpot => ({ opening: { x: frame.width / 2 + aside, bottom: sill, width: isFront ? 0.92 : 0.72, height }, panes: [1, 2] })));
    addWindowedWall(kit, frame, { foot: BAY_LEVELS.foot, top: BAY_LEVELS.top, wall: STONE, trim: TRIM, windows });
    if (isFront) for (const share of [0.2, 0.5, 0.8]) addShield(kit, frame, { x: share * frame.width, y: 15.95, height: 0.42, stone: TRIM, hasScrolls: share === 0.5 });
  });
  const wide = cantedOutline(gate, BAY, 0.12);
  for (const [bottom, top] of [[12.1, 12.35], [15.4, 15.52], [16.35, 16.5], [19.6, 19.8], [20, 20.25]] as const) addLoft(kit, { lower: wide, upper: wide, bottom, top, material: TRIM });
  addCrest(kit);
}

const CREST = { half: 1.95, base: 20.25, high: 1.15, lobes: 9, thick: 0.28, front: 0.72 } as const;

function addCrest(kit: Kit): void {
  const { half, base, high, lobes, thick, front } = CREST;
  const outline = new Shape().moveTo(-half, 0).lineTo(half, 0);
  for (let step = 0; step <= 54; step++) {
    const across = 1 - step / 27;
    outline.lineTo(across * half, high * (0.18 + 0.82 * (1 - Math.abs(across))) * (0.82 + 0.18 * Math.abs(Math.cos((lobes * Math.PI * across) / 2))));
  }
  kit.add(TRIM, new ExtrudeGeometry(outline.lineTo(-half, 0), { depth: thick, bevelEnabled: false }), placedIn(gate, middle, base, front - thick));
  const face = wallBetween(CENTER_Z - HALF_GATE, CENTER_Z + HALF_GATE, front);
  addShield(kit, face, { x: middle, y: base + 0.5, height: 0.75, stone: TRIM });
  for (const aside of [-1.4, -0.85, 0.85, 1.4]) addShield(kit, face, { x: middle + aside, y: base + 0.24, height: 0.3, stone: TRIM, hasScrolls: true });
}

function addTurrets(kit: Kit): void {
  for (const side of [-1, 1]) {
    addDomedTurret(kit, { center: { x: FACE_X, z: CENTER_Z + side * HALF_GATE }, radius: 0.88, foot: FOOT, courses: COURSES, neck: 23.2, crown: 25.2, tip: 27.3, stone: STONE, trim: TRIM, cap: "copper" });
  }
}

const BRICK_ROWS: readonly WindowRow[] = [{ sill: 8.4, height: 2.5 }, { sill: 12.3, height: 2.5 }, { sill: 16.1, height: 2.4 }];
const PAIR = { apart: 0.6, width: 1.05 } as const;

function pairedWindows(centers: readonly number[]): readonly WindowSpot[] {
  return BRICK_ROWS.flatMap(({ sill, height }) => centers.flatMap((x) => [-PAIR.apart, PAIR.apart].map((aside): WindowSpot => ({ opening: { x: x + aside, bottom: sill, width: PAIR.width, height }, panes: [1, 2] }))));
}

function addBrickSides(kit: Kit): void {
  for (const side of [-1, 1] as const) {
    const near = CENTER_Z + side * HALF_GATE;
    const far = side < 0 ? RECESS.north : RECESS.south;
    const frame = wallBetween(Math.min(near, far), Math.max(near, far));
    const xAt = (aside: number): number => Math.max(near, far) - (CENTER_Z + side * aside);
    const bays = [8.1, 11.05].map(xAt);
    addWindowedWall(kit, frame, { foot: FOOT, top: TOP, wall: BRICK, trim: TRIM, windows: pairedWindows(bays) });
    addCourses(kit, frame);
    for (const x of bays) {
      addShutter(kit, frame, { x, width: 1.5 });
      addShield(kit, frame, { x, y: 19.95, height: 0.75, stone: TRIM, hasScrolls: true });
    }
    addPavilion(kit, CENTER_Z + side * PAVILION.aside);
  }
}

function addPavilion(kit: Kit, z: number): void {
  const { half, out, top } = PAVILION;
  const plot: Plot = { x: [FACE_X - 0.3, FACE_X + out], z: [z - half, z + half] };
  const front = frameOf(plot, "east");
  addWindowedWall(kit, front, { foot: FOOT, top, wall: BRICK, trim: TRIM, windows: pairedWindows([half]) });
  for (const side of ["north", "south"] as const) addWindowedWall(kit, frameOf(plot, side), { foot: FOOT, top, wall: BRICK, trim: TRIM, windows: [] });
  addCourses(kit, front);
  addShutter(kit, front, { x: half, width: 2.1 });
  for (const corner of ["start", "end"] as const) addQuoins(kit, front, { corner, bottom: FOOT, top, pitch: 0.7, high: 0.35, width: 0.3, out: 0.03, stone: TRIM });
  addBox(kit, front, TRIM, { x: half, bottom: 22.95, top: 23.12, width: 2 * half, back: 0, front: 0.12 });
  addBox(kit, front, TRIM, { x: half, bottom: top, top: top + 0.16, width: 2 * half + 0.12, back: -0.6, front: 0.08 });
  addBox(kit, front, STONE, { x: half, bottom: 23.12, top: 25.3, width: 1.7, back: -0.4, front: 0.12 });
  const peak = new Shape().moveTo(-1.02, 0).lineTo(1.02, 0).lineTo(1.02, 0.14).lineTo(0, 0.62).lineTo(-1.02, 0.14).lineTo(-1.02, 0);
  kit.add(TRIM, new ExtrudeGeometry(peak, { depth: 0.66, bevelEnabled: false }), placedIn(front, half, 25.3, -0.46));
  addShield(kit, placedForward(front, 0.12), { x: half, y: 24.25, height: 1.1, stone: TRIM, hasScrolls: false });
}

const placedForward = (frame: FacadeFrame, out: number): FacadeFrame => ({ matrix: placedIn(frame, 0, 0, out), width: frame.width });

function addParapet(kit: Kit): void {
  const whole = wallBetween(RECESS.north, RECESS.south);
  addBox(kit, whole, TRIM, { x: whole.width / 2, bottom: TOP - 0.18, top: TOP, width: whole.width, back: -0.75, front: 0.16 });
  const x = FACE_X - 0.2;
  const post = (aside: number) => ({ x, y: TOP, z: CENTER_Z + aside });
  const runs = [[-1.8, 1.8], [1.8, HALF_GATE - 0.9], [-1.8, 0.9 - HALF_GATE], [HALF_GATE + 0.9, 9.6], [9.6, PAVILION.aside - PAVILION.half], [-HALF_GATE - 0.9, -9.6], [-9.6, PAVILION.half - PAVILION.aside]] as const;
  runs.forEach(([from, to], index) => addBalustradeRun((geometry, placement) => kit.add(TRIM, geometry, placement), { from: post(from), to: post(to), pedestals: index === 0 ? "both" : index === 3 || index === 5 ? "both" : "none" }));
  for (const aside of [-1.8, 1.8]) kit.add(TRIM, new SphereGeometry(0.3, 14, 10).scale(1, 1.3, 1), placedIn(gate, middle + aside, TOP + 1.35, -0.2));
}

const STAIR = { from: -755.2, tread: 0.38, risers: 11, bottom: 5.25, north: 16.6, south: 21.4 } as const;
const RISER = (DOOR_FLOOR - STAIR.bottom) / STAIR.risers;
export const MEDICAL_LABORATORIES_STEPS = Array.from({ length: STAIR.risers }, (_, index) => ({ west: STAIR.from + (index - 1) * STAIR.tread, top: DOOR_FLOOR - index * RISER }));

type Planter = Readonly<{ plot: Plot; top: number }>;
const PLANTERS: readonly Planter[] = [
  { plot: { x: [-758.8, -749], z: [9.6, 16.6] }, top: 7.55 },
  { plot: { x: [-756.8, -751.6], z: [9.8, 14] }, top: 9.25 },
  { plot: { x: [-749, -747], z: [13.6, 16.6] }, top: 7.3 },
  { plot: { x: [-756.4, -749.4], z: [21.4, 22.4] }, top: 7.55 },
];
export const medicalLaboratoriesWalls: readonly Ring[] = PLANTERS.map(({ plot }) => ringOf(plot));

function addApproach(kit: Kit): void {
  const step = (west: number, east: number, top: number): void => {
    const frame = frameOf({ x: [west, east], z: [STAIR.north, STAIR.south] }, "east");
    addBox(kit, frame, "concrete", { x: frame.width / 2, bottom: FOOT, top, width: frame.width, back: west - east, front: 0 });
  };
  MEDICAL_LABORATORIES_STEPS.forEach(({ west, top }, index) => step(index === 0 ? FACE_X : west, west + STAIR.tread, top));
  for (const { plot, top } of PLANTERS) addParapetBlock(kit, { plot, foot: FOOT, top, drop: 0.3, wall: "formedConcrete", coping: "formedConcrete" });
  const cheek = frameOf({ x: [STAIR.from, STAIR.from + STAIR.risers * STAIR.tread], z: [STAIR.north, STAIR.south] }, "north");
  for (let post = 0; post <= 3; post++) addBox(kit, cheek, "bronze", { x: (cheek.width * post) / 3, bottom: DOOR_FLOOR - 1.6 * (1 - post / 3) - 0.1, top: DOOR_FLOOR + 0.9 - 1.6 * (1 - post / 3), width: 0.05, back: -0.35, front: -0.3 });
}

export const MEDICAL_LABORATORIES_LETTERS: Sign = {
  width: 7, height: 0.8, color: "#8d7650",
  lines: [{ text: "MEDICAL  LABORATORIES", font: "600 66px Georgia, 'Times New Roman', serif", baseline: 82 }],
  matrix: placedIn(gate, middle, 10.75, 0.02),
};

export const medicalLaboratoriesPlants = [
  { x: -753.6, z: 24.4, height: 3.4, crownRadius: 1.9, species: "shrub" as const },
  { x: -746.2, z: 12.6, height: 2.8, crownRadius: 1.7, species: "shrub" as const },
];

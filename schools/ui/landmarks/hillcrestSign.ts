import { ExtrudeGeometry, Shape } from "three";
import { addBox, frameOf } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import type { Sign } from "../../../src/architecture/lettering";
import { facadeFrame, placedIn } from "../../../src/architecture/parts";
import type { FacadeFrame } from "../../../src/architecture/parts";
import { addBench, addLitterBin } from "../../../src/architecture/yardFurniture";
import type { PavedQuad } from "../../../src/world/brickPaving";

const BRICK: FacadeMaterial = "redBrick";
const CAP: FacadeMaterial = "castStone";
const GROUND = 3.85;
const FOOT = GROUND - 0.4;
const THICK = 0.4;
const PIER = { wide: 0.62, high: 0.95, out: 0.12 } as const;
const ARCH = { shoulder: 1.08, crown: 1.45 } as const;
const LOW = 0.82;
const TALL = 1.35;
const CORNER = { west: { x: -602.6, z: 232.7 }, east: { x: -598.9, z: 236 } } as const;

const signFrame = (): FacadeFrame => facadeFrame(CORNER.east, CORNER.west);

type Arch = Readonly<{ shoulder: number; crown: number }>;
function arcOver(half: number, { shoulder, crown }: Arch): Readonly<{ radius: number; angle: number; middle: number }> {
  const rise = crown - shoulder;
  const radius = (half * half + rise * rise) / (2 * rise);
  return { radius, angle: Math.asin(half / radius), middle: crown - radius };
}

function archedPanel(width: number, arch: Arch, foot: number): Shape {
  const half = width / 2;
  const { radius, angle, middle } = arcOver(half, arch);
  const shape = new Shape();
  shape.moveTo(-half, foot);
  shape.lineTo(half, foot);
  shape.lineTo(half, arch.shoulder);
  shape.absarc(0, middle, radius, Math.PI / 2 - angle, Math.PI / 2 + angle, false);
  return shape;
}

function archedCap(width: number, arch: Arch, thick: number): Shape {
  const half = width / 2;
  const { radius, angle, middle } = arcOver(half, arch);
  const shape = new Shape();
  shape.moveTo(half, arch.shoulder - thick);
  shape.lineTo(half, arch.shoulder);
  shape.absarc(0, middle, radius, Math.PI / 2 - angle, Math.PI / 2 + angle, false);
  shape.lineTo(-half, arch.shoulder - thick);
  shape.absarc(0, middle - thick, radius, Math.PI / 2 + angle, Math.PI / 2 - angle, true);
  return shape;
}

function addSignWall(kit: Kit): void {
  const frame = signFrame();
  const width = frame.width - 2 * PIER.wide;
  const at = placedIn(frame, frame.width / 2, GROUND, -THICK);
  kit.add(BRICK, new ExtrudeGeometry(archedPanel(width, { shoulder: ARCH.shoulder - 0.1, crown: ARCH.crown - 0.1 }, FOOT - GROUND), { depth: THICK, bevelEnabled: false }), at);
  kit.add(CAP, new ExtrudeGeometry(archedCap(width, ARCH, 0.1), { depth: THICK + 0.1, bevelEnabled: false }), placedIn(frame, frame.width / 2, GROUND, -THICK - 0.05));
  for (const x of [PIER.wide / 2, frame.width - PIER.wide / 2]) {
    addBox(kit, frame, BRICK, { x, bottom: FOOT, top: GROUND + PIER.high - 0.1, width: PIER.wide, back: -THICK - PIER.out, front: PIER.out });
    addBox(kit, frame, CAP, { x, bottom: GROUND + PIER.high - 0.1, top: GROUND + PIER.high, width: PIER.wide + 0.1, back: -THICK - PIER.out - 0.05, front: PIER.out + 0.05 });
    addBox(kit, frame, "darkRoof", { x, bottom: GROUND + 0.45, top: GROUND + 0.7, width: 0.24, back: PIER.out, front: PIER.out + 0.03 });
  }
  addBox(kit, frame, CAP, { x: frame.width / 2, bottom: GROUND + 0.86, top: GROUND + 1.06, width: 1.35, back: 0, front: 0.03 });
}

const WALLS: readonly Readonly<{ plot: Plot; high: number }>[] = [
  { plot: { x: [-602.85, -602.45], z: [229.9, 232.6] }, high: LOW },
  { plot: { x: [-603, -602.3], z: [229.2, 229.9] }, high: TALL },
  { plot: { x: [-603, -602.3], z: [226.2, 226.9] }, high: TALL },
  { plot: { x: [-598.8, -597], z: [235.65, 236.05] }, high: LOW },
  { plot: { x: [-597, -596.3], z: [234.9, 236.1] }, high: TALL },
];

function addWalls(kit: Kit): void {
  for (const { plot, high } of WALLS) for (const [material, bottom, top, over] of [[BRICK, FOOT, GROUND + high - 0.1, 0], [CAP, GROUND + high - 0.1, GROUND + high, 0.05]] as const) {
    const frame = frameOf(plot, "south");
    addBox(kit, frame, material, { x: frame.width / 2, bottom, top, width: frame.width + 2 * over, back: plot.z[0] - plot.z[1] - over, front: over });
  }
}

const SIGN_TURN = Math.atan2(CORNER.east.z - CORNER.west.z, CORNER.east.x - CORNER.west.x);
const beforeSign = (along: number, out: number) => ({
  x: CORNER.west.x + (CORNER.east.x - CORNER.west.x) * along - Math.sin(SIGN_TURN) * out,
  z: CORNER.west.z + (CORNER.east.z - CORNER.west.z) * along + Math.cos(SIGN_TURN) * out,
});

export function addHillcrestSign(kit: Kit): void {
  addSignWall(kit);
  addWalls(kit);
  for (const along of [0.31, 0.69]) addBench(kit, { ...beforeSign(along, 0.55), ground: GROUND - 0.03, turn: SIGN_TURN, wide: 1.75 });
  addBench(kit, { x: -597.1, z: 236.6, ground: GROUND - 0.03, wide: 1.5 });
  addLitterBin(kit, { x: -598.4, z: 236.5, ground: GROUND - 0.03 });
}

export const hillcrestLetters = (): readonly Sign[] => {
  const frame = signFrame();
  return [{ width: 1.25, height: 0.17, color: "#3d3833", lines: [{ text: "HILLCREST", font: "600 150px Georgia, 'Times New Roman', serif", baseline: 122 }], matrix: placedIn(frame, frame.width / 2, GROUND + 0.96, 0.036) }];
};

const SQUARES = [-607.4, -605.9, -603.6, -600.9, -595, -592.8, -590.8, -588.9] as const;
const SQUARE = { half: 0.36, z: 239.72 } as const;
export const hillcrestBrick: readonly PavedQuad[] = [
  [[-604, 227.1], [-602.7, 227.1], [-602.7, 232.6], [-604, 232.6]],
  [[-604, 232.6], [-602.7, 232.6], [-598.9, 236.2], [-604, 238.4]],
  [[-598.9, 236.2], [-594.9, 236.2], [-594.9, 238.4], [-604, 238.4]],
  ...SQUARES.map((x): PavedQuad => [[x - SQUARE.half, SQUARE.z - SQUARE.half], [x + SQUARE.half, SQUARE.z - SQUARE.half], [x + SQUARE.half, SQUARE.z + SQUARE.half], [x - SQUARE.half, SQUARE.z + SQUARE.half]]),
];

const hedge = (from: readonly [number, number], to: readonly [number, number], { spacing, height, radius }: Readonly<{ spacing: number; height: number; radius: number }>) => {
  const count = Math.round(Math.hypot(to[0] - from[0], to[1] - from[1]) / spacing);
  return Array.from({ length: count + 1 }, (_, index) => ({ x: from[0] + ((to[0] - from[0]) * index) / count, z: from[1] + ((to[1] - from[1]) * index) / count, height: height * (0.88 + ((index * 7) % 4) * 0.08), crownRadius: radius, species: "shrub" as const }));
};
const TERRACE = [[-515.2, 280.6], [-511.8, 287.2], [-511.5, 292.4], [-512.4, 298.2], [-514.3, 301.4]] as const;
const THICKET = [[-502.6, 267.4, 2.2], [-504.4, 268.6, 2.4], [-506.2, 267, 2.6], [-508, 268.4, 2.8], [-509.6, 266.6, 2.6], [-511, 268, 3], [-512.4, 266.2, 2.6], [-506.8, 265.2, 2], [-504, 265.8, 1.8], [-510.4, 270.2, 2.2], [-520.6, 265.6, 2.4], [-521.4, 267.4, 2]] as const;
export const hillcrestPlants = [
  ...TERRACE.slice(1).flatMap((to, index) => hedge(TERRACE[index] ?? to, to, { spacing: 1.25, height: 1.35, radius: 0.85 })),
  ...hedge([-602.6, 227.6], [-602.6, 228.7], { spacing: 0.55, height: 0.6, radius: 0.45 }),
  ...THICKET.map(([x, z, height]) => ({ x, z, height, crownRadius: height * 0.62, species: "shrub" as const })),
];

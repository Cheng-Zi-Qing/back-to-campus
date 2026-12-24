import { Vector3 } from "three";
import { addBox, addCurtain, addGlassDoors, frameOf, ringOf } from "../../../src/architecture/facade";
import type { Kit, Plot } from "../../../src/architecture/facade";
import type { Sign } from "../../../src/architecture/lettering";
import { addPlainWall } from "../../../src/architecture/parapetBlock";
import { facadeFrame, placedIn, wallGeometry } from "../../../src/architecture/parts";
import type { PlanPoint } from "../../../src/architecture/parts";
import { addCover, addGlassPyramid, addGlassTriangle, addPiers, cornerPiers } from "../../../src/architecture/pyramidPavilion";
import type { Ring } from "../../../src/world/rings";
import { ARCADE, ARCADE_PIERS, ARCADE_TOP, ATRIUM, ENDS, FOOT, GROUND, LOW_TIER_TOP, PAVILION, PAVILION_TOP, PYRAMID_TOP, SCREEN, SITE } from "./ecksteinPlan";
import type { End } from "./ecksteinPlan";

const BRICK = "brick";
const WHITE = "paleMetal";
const PIER = { half: 0.55, corner: 1.5 } as const;
const FASCIA = 1.9;
const PYRAMID_INSET = 0.9;
const COVER = { fascia: FASCIA, wall: BRICK, trim: WHITE } as const;

const frontPiers: readonly Plot[] = ARCADE_PIERS.map((x) => ({ x: [x - PIER.half, x + PIER.half], z: [ARCADE.z[0], ARCADE.z[0] + 2 * PIER.half] }));
const atriumRing = (end: End): readonly PlanPoint[] => end.ring([ATRIUM.left, ATRIUM.corner, ATRIUM.right]);
const allPiers: readonly Plot[] = [...frontPiers, ...ENDS.flatMap((end) => cornerPiers(end.plot(PAVILION), PIER.corner))];
export const entranceWalls: readonly Ring[] = [...allPiers.map(ringOf), ...ENDS.map((end) => atriumRing(end).map(({ x, z }) => [x, z] as const))];

export function addEntrances(kit: Kit): void {
  addPiers(kit, allPiers, { bottom: FOOT, top: ARCADE_TOP - FASCIA + 0.1, material: BRICK });
  addCover(kit, { ...COVER, plot: ARCADE, top: ARCADE_TOP });
  for (const x of ARCADE_PIERS.slice(1)) addBox(kit, frameOf(ARCADE, "north"), "darkRoof", { x: ARCADE.x[1] - x + 2.8, bottom: ARCADE_TOP, top: ARCADE_TOP + 0.08, width: 4, back: -3.8, front: -1 });
  for (const end of ENDS) {
    const pavilion = end.plot(PAVILION);
    addCover(kit, { ...COVER, plot: pavilion, top: PAVILION_TOP });
    const { x: [west, east], z: [north, south] } = pavilion;
    addGlassPyramid(kit, { plot: { x: [west + PYRAMID_INSET, east - PYRAMID_INSET], z: [north + PYRAMID_INSET, south - PYRAMID_INSET] }, base: PAVILION_TOP, peak: PYRAMID_TOP, trim: WHITE, bars: 3 });
    addAtrium(kit, end);
    addScreen(kit, end.plot(SCREEN));
  }
}

const lifted = ({ x, z }: PlanPoint, y: number): Vector3 => new Vector3(x, y, z);

function addAtrium(kit: Kit, end: End): void {
  const [from, corner, to] = atriumRing(end);
  if (from === undefined || corner === undefined || to === undefined) return;
  const frame = facadeFrame(to, from);
  addCurtain(kit, frame, { left: 0, right: frame.width, bottom: FOOT, top: ATRIUM.shoulder, columns: 7, rows: 17, frameMaterial: WHITE });
  addGlassTriangle(kit, [lifted(from, ATRIUM.shoulder), lifted(to, ATRIUM.shoulder), lifted(corner, ATRIUM.peak)], { trim: WHITE, bars: 5 });
  addGlassDoors(kit, frame, { x: frame.width / 2 - 1.1, floor: GROUND, frameMaterial: WHITE });
  addGlassDoors(kit, frame, { x: frame.width / 2 + 1.1, floor: GROUND, frameMaterial: WHITE });
}

function addScreen(kit: Kit, plot: Plot): void {
  const [top, sill, height] = [25.8, 21.6, 3.2];
  for (const side of ["north", "south"] as const) {
    const frame = frameOf(plot, side);
    const opening = { x: frame.width / 2, bottom: sill, width: 4.4, height };
    kit.add(BRICK, wallGeometry({ width: frame.width, bottom: LOW_TIER_TOP - 1, top, openings: [opening], reveal: 0.25 }), frame.matrix);
    if (side === "north") addCurtain(kit, { width: frame.width, matrix: placedIn(frame, 0, 0, -0.3) }, { left: 0.95, right: frame.width - 0.95, bottom: sill, top: sill + height, columns: 6, rows: 5, glass: "clearGlass", frameMaterial: WHITE });
    addBox(kit, frame, WHITE, { x: frame.width / 2, bottom: top - 0.05, top: top + 0.1, width: frame.width + 0.1, back: -0.3, front: 0.06 });
  }
  for (const side of ["east", "west"] as const) addPlainWall(kit, frameOf(plot, side), { bottom: LOW_TIER_TOP - 1, top, material: BRICK });
}

const lettersOn = (end: End): Sign => {
  const frame = frameOf(end.plot(PAVILION), "north");
  return {
    width: 4.6, height: 1.2, color: "#f0ece2",
    lines: ["ECKSTEIN MEDICAL", "RESEARCH BUILDING"].map((text, index) => ({ text, font: "700 92px Georgia, 'Times New Roman', serif", baseline: 105 + index * 122 })),
    matrix: SITE.matrix.clone().multiply(placedIn(frame, frame.width / 2, PAVILION_TOP - FASCIA / 2 - 0.05, 0.03)),
  };
};
export const ECKSTEIN_LETTERS: readonly Sign[] = ENDS.map(lettersOn);

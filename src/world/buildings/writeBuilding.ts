import { requirePresent } from "../../invariant";
import type { PlanPoint } from "../../architecture/parts";
import { planChimney, writeChimney } from "./chimneys";
import { planBrackets, planCornice } from "./cornice";
import { writeEntrance } from "./entrance";
import { doorsOf } from "./sideDoors";
import { PARAPET_METERS } from "./massing";
import type { BuildingPlan, GroundHeight, Mass, Stretch, WallSide } from "./massing";
import { shaded, tintOf, wallFrame, writeBox } from "./meshWriter";
import type { BoxSpan, Frame, SurfaceKey, Tint, Writers } from "./meshWriter";
import { planPanelJoints } from "./panelJoints";
import { roofShapes, writePitchedRoof } from "./pitchedRoof";
import { writeRoofBoxes } from "./roofBoxes";
import { planRoofTruss, writeRoofTruss } from "./roofTruss";
import { dormerRows, writeDormers } from "./dormers";
import { writePorch } from "./porch";
import type { Recipe } from "./recipe";
import { awningSpans, planFascia } from "./shopfront";
import { isRaised, writeBelow } from "./raised";
import { outsideHoles, writePassage } from "./passages";
import { writeUnderRoof } from "./underRoof";
import { writeUnderside } from "./underside";
import { floorLevels } from "./wallPlan";
import { writeWall } from "./writeWall";

export type Detail = "near" | "far";
type SidedFrame = Frame & Readonly<{ length: number }>;

const FOUNDATION_METERS = 3;
const THRESHOLD = 0.15;
const FOUNDATION_TINT = tintOf("#8f8b82");
const ROOF_FALLBACK = "#6a6560";
const STAND_STEP = 4;
const POST = 0.14;
const COPING = { below: 0.12, above: 0.1, front: 0.12, back: -0.4 } as const;
const CORNICE = { below: 0.75, high: 0.5, front: 0.32 } as const;
const FASCIA_FRONT = 0.14;
const FLOOR_LINE = { high: 0.42, front: 0.05 } as const;
const JOINT_OUT = 0.012;
const AWNING_CHANCE_STEP = 3;
const SHORTEST_CROWN = 1.2;

export function writeBuilding(writers: Writers, { masses }: BuildingPlan, scene: Readonly<{ detail: Detail; roofAt: GroundHeight }>): void {
  const [main] = masses;
  const truss = main?.building.look?.roofTruss;
  if (main !== undefined && truss !== undefined) writeRoofTruss(writers.paint, planRoofTruss({ ring: main.building.ring, roofTop: main.top, truss }), truss.tint);
  if (main !== undefined) writeRoofBoxes(writers, main.building, main.recipe);
  for (const mass of masses) {
    const { recipe } = mass;
    if (mass.building.isOpenRoof) writeStand(writers, recipe, mass, scene.roofAt);
    else if (mass.building.type === "shelter") writePosts(writers, recipe, mass);
    else for (const side of mass.sides) writeSide(writers, { mass, side, detail: scene.detail, foot: isAloft(mass, masses) ? mass.building.ground : mass.foot });
    if (isAloft(mass, masses)) writeUnderside(writers, mass);
    for (const passage of mass.passages ?? []) writePassage(writers, passage, mass);
    if (isRaised(mass.building)) writeBelow(writers, mass.building);
    const roofTint = tintOf(mass.building.roofColor ?? ROOF_FALLBACK);
    const shapes = roofShapes(mass);
    for (const shape of shapes) writePitchedRoof(writers, { ...shape, tint: roofTint, recipe });
    const chimney = shapes[0] === undefined ? null : planChimney(mass.building, shapes[0]);
    if (chimney !== null && shapes[0] !== undefined) writeChimney(writers, shapes[0].rect, chimney);
    for (const { street, ...site } of dormerRows(mass, recipe.dormers)) writeDormers(writers, { ...site, eaves: mass.top }, { recipe, tint: roofTint, street });
  }
}

const isAloft = (mass: Mass, masses: readonly Mass[]): boolean => mass !== masses[0] || isRaised(mass.building);

type SideInput = Readonly<{ mass: Mass; side: WallSide; detail: Detail; foot: number }>;

function writeSide(writers: Writers, { mass, side, detail, foot }: SideInput): void {
  const { recipe } = side;
  const frame = wallFrame(side.from, side.to);
  const isFlat = mass.roof.length === 0;
  const top = isFlat ? mass.top + PARAPET_METERS : mass.top;
  const low = isRaised(mass.building) ? mass.bottom : Math.min(mass.bottom, foot);
  const footing: SurfaceKey = recipe.wall === "siding" ? "concrete" : recipe.wall;
  const holes = side.holes ?? [];
  const footTint = footing === recipe.wall ? tintOf(recipe.lowerWall?.tint ?? recipe.tint) : FOUNDATION_TINT;
  for (const { left, right, bottom, top: high } of outsideHoles({ left: 0, right: frame.length, bottom: low, top: mass.bottom }, holes)) {
    writers[footing].quad([frame.at(left, bottom, 0), frame.at(right, bottom, 0), frame.at(right, high, 0), frame.at(left, high, 0)], footTint, [left, bottom, right, high]);
  }
  writeWall(writers, recipe, { frame, bottom: mass.bottom, top: side.covered.length === 0 ? top : mass.top, rows: side.rows, holes }, detail === "near");
  if (recipe.floorLines !== undefined) writeFloorLines(writers, recipe, { frame, bottom: mass.bottom, top: mass.top, tint: tintOf(recipe.floorLines) });
  if (recipe.panelJoints !== undefined && detail === "near") writePanelJoints(writers, recipe, { frame, mass, side, tint: tintOf(recipe.panelJoints) });
  for (const entrance of doorsOf(side)) writeEntrance(writers, recipe, { frame, entrance, isNear: detail === "near" });
  writeUnderRoof(writers, mass, side);
  for (const { left, right } of recipe.friezeMeters === undefined ? [] : openStretches(side.covered, frame.length)) {
    for (const band of planCornice({ left, right, top: mass.top, friezeMeters: recipe.friezeMeters ?? 0, isFlat })) writeBox(writers.paint, frame, band, tintOf(recipe.trim));
  }
  if (recipe.brackets !== undefined && detail === "near") for (const bracket of planBrackets({ left: 0, right: frame.length, top: mass.top })) writeBox(writers.paint, frame, bracket, tintOf(recipe.brackets));
  if (isFlat) for (const stretch of openStretches(side.covered, frame.length)) {
    const part = partOf(frame, stretch);
    if (side.covered.length > 0) writeWall(writers, recipe, { frame: part, bottom: mass.top, top, rows: [] }, false);
    writeCrown(writers, recipe, { frame: part, top, isShopFront: recipe.groundFloor === "storefront" && side.isStreet });
  }
  if (recipe.groundFloor === "storefront" && side.isStreet) writeFascia(writers, recipe, side, frame);
  if (recipe.hasPorch && side.isFront) writePorch(writers, recipe, { frame, floor: doorFloor(side.rows) ?? mass.bottom, wallTop: mass.top, side, ring: mass.building.ring, isNear: detail === "near" });
}

type JointedWall = Readonly<{ frame: SidedFrame; mass: Mass; side: WallSide; tint: Tint }>;

function writePanelJoints(writers: Writers, recipe: Recipe, { frame: { at, length }, mass: { bottom, top }, side: { rows }, tint }: JointedWall): void {
  for (const joint of planPanelJoints({ length, bottom, top, levels: floorLevels(recipe, bottom, top), rows })) {
    const { left, right, bottom: low, top: high } = joint;
    writers.paint.quad([at(left, low, JOINT_OUT), at(right, low, JOINT_OUT), at(right, high, JOINT_OUT), at(left, high, JOINT_OUT)], tint, [left, low, right, high]);
  }
}

type LinedWall = Readonly<{ frame: SidedFrame; bottom: number; top: number; tint: Tint }>;

function writeFloorLines(writers: Writers, recipe: Recipe, { frame, bottom, top, tint }: LinedWall): void {
  for (const level of floorLevels(recipe, bottom, top)) {
    writeBox(writers.concrete, frame, { left: 0, right: frame.length, bottom: level - FLOOR_LINE.high / 2, top: level + FLOOR_LINE.high / 2, back: 0, front: FLOOR_LINE.front }, tint);
  }
}

const partOf = ({ at }: SidedFrame, { left, right }: Stretch): SidedFrame => ({ length: right - left, at: (along, y, out) => at(left + along, y, out) });

export function openStretches(covered: readonly Stretch[], length: number): Stretch[] {
  const sorted = [...covered].sort((a, b) => a.left - b.left);
  const edges = [0, ...sorted.flatMap(({ left, right }) => [left, right]), length];
  return Array.from({ length: edges.length / 2 }, (_, index) => ({ left: Math.max(...edges.slice(0, 2 * index + 1)), right: edges[2 * index + 1] ?? length }))
    .filter(({ left, right }) => right - left > SHORTEST_CROWN);
}

function writeCrown(writers: Writers, recipe: Recipe, { frame, top, isShopFront }: Readonly<{ frame: Frame & Readonly<{ length: number }>; top: number; isShopFront: boolean }>): void {
  const trim = tintOf(recipe.trim);
  const { below, above, front, back } = COPING;
  writeBox(writers.paint, frame, { left: -front, right: frame.length + front, bottom: top - below, top: top + above, back, front }, trim);
  if (!isShopFront) return;
  const bottom = top - CORNICE.below;
  writeBox(writers.paint, frame, { left: 0, right: frame.length, bottom, top: bottom + CORNICE.high, back: 0, front: CORNICE.front }, shaded(trim, 0.9));
}

function writeFascia(writers: Writers, recipe: Recipe, side: WallSide, frame: SidedFrame): void {
  const band = planFascia(side.rows);
  const accent = tintOf(recipe.accent);
  if (band !== null) writeBox(writers.paint, frame, { left: 0, right: frame.length, ...band, back: 0, front: FASCIA_FRONT }, accent);
  const glass = side.rows.find(({ openings }) => openings.some(({ kind }) => kind === "shopWindow"));
  if (glass === undefined) return;
  if (recipe.accent.charCodeAt(1) % AWNING_CHANCE_STEP !== 0) writeAwnings(writers, frame, { rows: [glass], tint: accent });
}

function writeAwnings(writers: Writers, frame: Frame, { rows, tint }: Readonly<{ rows: WallSide["rows"]; tint: Tint }>): void {
  const [out, drop] = [1.05, 0.65];
  for (const { top, openings } of rows) {
    for (const { left, right } of awningSpans(openings)) {
      const slope = [frame.at(left, top - drop, out), frame.at(right, top - drop, out), frame.at(right, top, 0.02), frame.at(left, top, 0.02)] as const;
      writers.paint.quad(slope, tint);
      writers.paint.quad([slope[3], slope[2], slope[1], slope[0]], shaded(tint, 0.6));
      writeBox(writers.paint, frame, { left, right, bottom: top - drop - 0.2, top: top - drop, back: out - 0.02, front: out }, tint);
    }
  }
}

const doorFloor = (rows: WallSide["rows"]): number | undefined => rows.flatMap(({ openings }) => openings.flatMap(({ foot }) => (foot === undefined ? [] : [foot.bottom - THRESHOLD])))[0];

function writePosts(writers: Writers, recipe: Recipe, { sides, top, building }: Mass): void {
  const tint = tintOf(recipe.trim);
  for (const { from, to } of sides) {
    const frame = wallFrame(from, to);
    const posts = Math.max(1, Math.round(frame.length / 4));
    for (let post = 0; post < posts; post++) {
      const along = (post * frame.length) / posts + POST;
      writeBox(writers.paint, frame, { left: along, right: along + POST * 1.4, bottom: building.ground - 1, top, back: -POST * 2.4, front: -POST }, tint);
    }
  }
}

function writeStand(writers: Writers, recipe: Recipe, { sides, building }: Mass, roofAt: GroundHeight): void {
  const low = building.ground - FOUNDATION_METERS;
  const corners = sides.flatMap(({ from, to }) => divided(from, to));
  corners.forEach((to, index) => {
    const from = requirePresent(corners.at(index - 1), "previous stand corner");
    const { at, length } = wallFrame(from, to);
    const [toTop, fromTop] = [roofAt(to.x, to.z), roofAt(from.x, from.z)];
    writers[recipe.wall].quad([at(0, low, 0), at(length, low, 0), at(length, fromTop, 0), at(0, toTop, 0)], tintOf(recipe.tint), [0, low, length, (toTop + fromTop) / 2]);
  });
}

function divided(from: PlanPoint, to: PlanPoint): PlanPoint[] {
  const steps = Math.max(1, Math.round(Math.hypot(to.x - from.x, to.z - from.z) / STAND_STEP));
  return Array.from({ length: steps }, (_, step) => {
    const share = (step + 1) / steps;
    return { x: from.x + (to.x - from.x) * share, z: from.z + (to.z - from.z) * share };
  });
}

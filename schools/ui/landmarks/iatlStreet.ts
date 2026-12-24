import { cornersOf } from "../../../src/architecture/parapetBlock";
import { addBox } from "../../../src/architecture/facade";
import type { Kit } from "../../../src/architecture/facade";
import { facadeFrame } from "../../../src/architecture/parts";
import type { FacadeFrame, PlanPoint } from "../../../src/architecture/parts";
import { addSlantedBlock, flatAt } from "../../../src/architecture/slantedBlock";
import type { Ring } from "../../../src/world/rings";
import { LEVEL } from "./iatlPlan";

const KERB: readonly PlanPoint[] = [{ x: -134.6, z: -350 }, { x: -134.3, z: -330 }, { x: -134.4, z: -313 }, { x: -136, z: -300 }, { x: -138.4, z: -286 }, { x: -138.5, z: -269.3 }];
const KERB_TOP = -13.3;
const THICK = 0.35;
const RAMP_WALL = { thick: 0.35, east: -137.8, west: -158.5, slope: { at: { x: -138, z: 0 }, height: -12.45, rise: { x: 0.055, z: 0 } } } as const;
const RAMP_SIDES = [-269.4, -264.4] as const;
const rampOutline = (z: number): readonly PlanPoint[] => cornersOf({ x: [RAMP_WALL.west, RAMP_WALL.east], z: [z - RAMP_WALL.thick / 2, z + RAMP_WALL.thick / 2] });
const RAIL = { high: 0.95, every: 2.3, back: -0.2, front: -0.15 } as const;
const FIN = { x: [-136.1, -135.8], z: [-330.4, -329.5], top: -10.7 } as const;
const HYDRANTS = [-323.3, -324.2] as const;
const CALL_POST = -322.3;

const kerbFrames = (): readonly FacadeFrame[] => KERB.slice(1).map((south, index) => facadeFrame(KERB[index] ?? south, south));

const kerbRings: readonly Ring[] = KERB.slice(1).map((south, index) => {
  const north = KERB[index] ?? south;
  return [[north.x - THICK, north.z], [north.x, north.z], [south.x, south.z], [south.x - THICK, south.z]] as const;
});

export const kerbWalls: readonly Ring[] = [...kerbRings, ...RAMP_SIDES.map((z) => rampOutline(z).map((corner) => [corner.x, corner.z] as const))];

export function addStreetEdge(kit: Kit): void {
  for (const frame of kerbFrames()) {
    addBox(kit, frame, "formedConcrete", { x: frame.width / 2, bottom: LEVEL.foot, top: KERB_TOP, width: frame.width, back: -THICK, front: 0 });
    addRail(kit, frame);
  }
  addSlantedBlock(kit, { outline: cornersOf(FIN), foot: LEVEL.foot, slopes: [{ at: { x: 0, z: -330 }, height: FIN.top, rise: { x: 0, z: -0.35 } }], wall: "formedConcrete", roof: "formedConcrete" });
  for (const z of RAMP_SIDES) addSlantedBlock(kit, { outline: rampOutline(z), foot: LEVEL.foot, slopes: [RAMP_WALL.slope], wall: "formedConcrete", roof: "formedConcrete" });
  addPipes(kit);
}

function addRail(kit: Kit, frame: FacadeFrame): void {
  const spans = Math.max(1, Math.round(frame.width / RAIL.every));
  for (let index = 0; index <= spans; index++) addBox(kit, frame, "bronze", { x: (index * frame.width) / spans, bottom: KERB_TOP, top: KERB_TOP + RAIL.high, width: 0.06, back: RAIL.back - 0.01, front: RAIL.front + 0.01 });
  for (const share of [0.2, 0.4, 0.6, 0.8, 1]) {
    const top = KERB_TOP + RAIL.high * share;
    addBox(kit, frame, "bronze", { x: frame.width / 2, bottom: top - (share === 1 ? 0.05 : 0.02), top, width: frame.width, back: RAIL.back, front: RAIL.front });
  }
}

function addPipes(kit: Kit): void {
  const spot = (z: number, half: number) => facadeFrame({ x: -135.8, z: z - half }, { x: -135.8, z: z + half });
  for (const z of HYDRANTS) {
    addBox(kit, spot(z, 0.1), "steel", { x: 0.1, bottom: LEVEL.foot, top: -12.2, width: 0.2, back: -0.2, front: 0 });
    addBox(kit, spot(z, 0.4), "steel", { x: 0.4, bottom: -12.2, top: -12, width: 0.8, back: -0.2, front: 0 });
  }
  addBox(kit, spot(CALL_POST, 0.1), "steel", { x: 0.1, bottom: LEVEL.foot, top: -11.2, width: 0.2, back: -0.2, front: 0 });
  addBox(kit, spot(CALL_POST, 0.1), "awning", { x: 0.1, bottom: -11.2, top: -10.9, width: 0.22, back: -0.22, front: 0.02 });
}

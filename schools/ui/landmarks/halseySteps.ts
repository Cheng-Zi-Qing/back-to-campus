import { ExtrudeGeometry, Shape } from "three";
import { addBox } from "../../../src/architecture/facade";
import type { FacadeMaterial, Kit, Plot } from "../../../src/architecture/facade";
import { placedIn } from "../../../src/architecture/parts";
import type { FacadeFrame } from "../../../src/architecture/parts";
import type { Deck } from "../../../src/world/bridges";
import { ringOf } from "../../../src/architecture/facade";
import type { Ring } from "../../../src/world/rings";

export const HALSEY_MAIN: Plot = { x: [-90.3, -64.9], z: [-193.9, -150.4] };
export const HALSEY_DOOR = { x: (HALSEY_MAIN.x[1] - HALSEY_MAIN.x[0]) / 2, floor: -6 } as const;
const LANDING = { half: 1.6, deep: 2 } as const;
const STEP = { rise: 0.17, going: 0.3 } as const;
const FLIGHTS = [{ side: -1, risers: 16 }, { side: 1, risers: 10 }] as const;
const PARAPET = { thick: 0.32, high: 0.85, coping: 0.12, pier: 0.75 } as const;
const BURIED = 1.2;

const flightEnd = ({ side, risers }: (typeof FLIGHTS)[number]): Readonly<{ x: number; y: number }> => ({ x: HALSEY_DOOR.x + side * (LANDING.half + risers * STEP.going), y: HALSEY_DOOR.floor - risers * STEP.rise });
const [WEST_END, EAST_END] = [flightEnd(FLIGHTS[0]), flightEnd(FLIGHTS[1])];
const walkLine = HALSEY_MAIN.z[1] + LANDING.deep / 2;
const worldX = (x: number): number => HALSEY_MAIN.x[0] + x;

export const halseyDecks: readonly Deck[] = [{
  points: [{ x: worldX(WEST_END.x), y: WEST_END.y, z: walkLine }, { x: worldX(HALSEY_DOOR.x - LANDING.half), y: HALSEY_DOOR.floor, z: walkLine }, { x: worldX(HALSEY_DOOR.x + LANDING.half), y: HALSEY_DOOR.floor, z: walkLine }, { x: worldX(EAST_END.x), y: EAST_END.y, z: walkLine }],
  width: LANDING.deep, kind: "path",
}];

export const halseyStepWall: Ring = ringOf({ x: [worldX(WEST_END.x), worldX(EAST_END.x)], z: [HALSEY_MAIN.z[1] + LANDING.deep, HALSEY_MAIN.z[1] + LANDING.deep + PARAPET.thick] });

export function addHalseySteps(kit: Kit, frame: FacadeFrame, { wall, stone }: Readonly<{ wall: FacadeMaterial; stone: FacadeMaterial }>): void {
  const { x: middle, floor } = HALSEY_DOOR;
  const [back, front] = [LANDING.deep, LANDING.deep + PARAPET.thick];
  addBox(kit, frame, stone, { x: middle, bottom: floor - 4, top: floor, width: 2 * LANDING.half, back: 0, front: back });
  addBox(kit, frame, wall, { x: middle, bottom: floor - 4, top: floor + PARAPET.high, width: 2 * LANDING.half, back, front });
  addBox(kit, frame, stone, { x: middle, bottom: floor + PARAPET.high, top: floor + PARAPET.high + PARAPET.coping, width: 2 * LANDING.half, back: back - 0.06, front: front + 0.06 });
  for (const flight of FLIGHTS) {
    const { side, risers } = flight;
    const start = middle + side * LANDING.half;
    const end = flightEnd(flight);
    for (let step = 1; step < risers; step++) addBox(kit, frame, stone, { x: start + side * (step - 0.5) * STEP.going, bottom: end.y - BURIED, top: floor - step * STEP.rise, width: STEP.going, back: 0, front: back });
    const slope = (bottom: readonly [number, number], top: readonly [number, number]): Shape => new Shape().moveTo(start, bottom[0]).lineTo(end.x, bottom[1]).lineTo(end.x, top[1]).lineTo(start, top[0]).lineTo(start, bottom[0]);
    const [high, low] = [floor + PARAPET.high, end.y + PARAPET.high];
    kit.add(wall, new ExtrudeGeometry(slope([end.y - BURIED, end.y - BURIED], [high, low]), { depth: PARAPET.thick, bevelEnabled: false }), placedIn(frame, 0, 0, back));
    kit.add(stone, new ExtrudeGeometry(slope([high, low], [high + PARAPET.coping, low + PARAPET.coping]), { depth: PARAPET.thick + 0.12, bevelEnabled: false }), placedIn(frame, 0, 0, back - 0.06));
    const pier = { x: end.x + (side * PARAPET.pier) / 2, back: back - 0.22, front: front + 0.22 };
    addBox(kit, frame, wall, { ...pier, bottom: end.y - BURIED, top: low + 0.15, width: PARAPET.pier });
    addBox(kit, frame, stone, { x: pier.x, bottom: low + 0.15, top: low + 0.3, width: PARAPET.pier + 0.12, back: pier.back - 0.06, front: pier.front + 0.06 });
  }
}

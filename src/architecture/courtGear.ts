import { CylinderGeometry, ExtrudeGeometry, Matrix4, Quaternion, Shape, TorusGeometry, Vector3 } from "three";
import { BASKETBALL } from "./basketballMarks";
import { toWorld } from "./courtMarks";
import type { CourtPlace, Spot } from "./courtMarks";
import type { FacadeMaterial, Kit } from "./facade";
import { quadsGeometry } from "./parts";
import { PICKLEBALL } from "./pickleballMarks";

const POLE = { radius: 0.084, behindEnd: 0.35, straight: 2.35, bendSteps: 6, sides: 12 } as const;
export const FAN_BOARD = { wide: 1.37, high: 0.89, foot: 0.86, square: 0.36, thick: 0.04, belowRim: 0.15 } as const;
const RIM = { radius: 0.2286, tube: 0.011, away: 0.15 } as const;
const HOOP_NET = { long: 0.42, low: 0.13, cords: 12, thick: 0.004 } as const;
const COURT_NET = { post: 0.045, over: 0.04, clear: 0.03, tape: 0.05, tapeThick: 0.02 } as const;
const UP = new Vector3(0, 1, 0);

export type HoopSpot = Readonly<{ place: CourtPlace; long: number; end: -1 | 1; floor: number }>;
type Rod = Readonly<{ from: Vector3; to: Vector3; radius: number; material: FacadeMaterial }>;

function addRod(kit: Kit, { from, to, radius, material }: Rod): void {
  const along = to.clone().sub(from);
  const turn = new Quaternion().setFromUnitVectors(UP, along.clone().normalize());
  kit.add(material, new CylinderGeometry(radius, radius, along.length(), POLE.sides), new Matrix4().compose(from.clone().add(to).multiplyScalar(0.5), turn, new Vector3(1, 1, 1)));
}

export function addBasketballHoop(kit: Kit, { place, long, end, floor }: HoopSpot): void {
  const at = (fromEnd: number, aside: number, above: number): Vector3 => {
    const [x, z] = toWorld(place, [end * (long / 2 - fromEnd), aside]);
    return new Vector3(x, floor + above, z);
  };
  const [boardFrom, middle] = [BASKETBALL.boardFromEnd, BASKETBALL.rimHigh - FAN_BOARD.belowRim + FAN_BOARD.high / 2];
  const back = boardFrom - FAN_BOARD.thick;
  const bend = Array.from({ length: POLE.bendSteps + 1 }, (_, step) => (step * Math.PI) / 2 / POLE.bendSteps)
    .map((angle) => at(-POLE.behindEnd + (back + POLE.behindEnd) * (1 - Math.cos(angle)), 0, POLE.straight + (middle - POLE.straight) * Math.sin(angle)));
  const pole = [at(-POLE.behindEnd, 0, -0.1), ...bend];
  pole.slice(1).forEach((to, index) => { const from = pole[index]; if (from !== undefined) addRod(kit, { from, to, radius: POLE.radius, material: "steel" }); });

  const facing = place.turn + (end > 0 ? Math.PI : 0);
  kit.add("paleMetal", fanBoard(), new Matrix4().makeRotationY(Math.PI / 2 - facing).setPosition(at(back, 0, middle)));
  const rim = boardFrom + RIM.away + RIM.radius;
  kit.add("redDoor", new TorusGeometry(RIM.radius, RIM.tube, 6, 24).rotateX(Math.PI / 2), new Matrix4().setPosition(at(rim, 0, BASKETBALL.rimHigh)));
  addRod(kit, { from: at(boardFrom, 0, BASKETBALL.rimHigh), to: at(boardFrom + RIM.away, 0, BASKETBALL.rimHigh), radius: 0.03, material: "redDoor" });
  for (let cord = 0; cord < HOOP_NET.cords; cord++) for (const lean of [-1, 1]) {
    const [high, low] = [cord, cord + lean].map((step) => (step * 2 * Math.PI) / HOOP_NET.cords) as [number, number];
    const from = at(rim + RIM.radius * Math.cos(high), RIM.radius * Math.sin(high), BASKETBALL.rimHigh);
    const to = at(rim + HOOP_NET.low * Math.cos(low), HOOP_NET.low * Math.sin(low), BASKETBALL.rimHigh - HOOP_NET.long);
    addRod(kit, { from, to, radius: HOOP_NET.thick, material: "paleMetal" });
  }
}

function fanBoard(): ExtrudeGeometry {
  const { wide, high, foot, square, thick } = FAN_BOARD;
  const [half, low, top] = [wide / 2, -high / 2, high / 2];
  const shape = new Shape().moveTo(-foot / 2, low).lineTo(foot / 2, low);
  shape.bezierCurveTo(half * 0.85, low + square * 0.1, half, low + square * 0.5, half, low + square);
  shape.bezierCurveTo(half, top - 0.12, half * 0.5, top, 0, top);
  shape.bezierCurveTo(-half * 0.5, top, -half, top - 0.12, -half, low + square);
  shape.bezierCurveTo(-half, low + square * 0.5, -half * 0.85, low + square * 0.1, -foot / 2, low);
  return new ExtrudeGeometry(shape, { depth: thick, bevelEnabled: false, curveSegments: 10 });
}

export const hoopPole = ({ place, long, end }: Omit<HoopSpot, "floor">): Spot => toWorld(place, [end * (long / 2 + POLE.behindEnd), 0]);

export type CourtNet = Readonly<{ place: CourtPlace; floorAt: (x: number, z: number) => number }>;
export const netEnds = (place: CourtPlace): readonly [Spot, Spot] => [toWorld(place, [0, -PICKLEBALL.net.wide / 2]), toWorld(place, [0, PICKLEBALL.net.wide / 2])];

export function addCourtNet(kit: Kit, { place, floorAt }: CourtNet): void {
  const { atPosts, inMiddle } = PICKLEBALL.net;
  const [start, stop] = netEnds(place);
  const middle = toWorld(place, [0, 0]);
  const at = ([x, z]: Spot, above: number): Vector3 => new Vector3(x, floorAt(x, z) + above, z);
  for (const post of [start, stop]) addRod(kit, { from: at(post, -0.1), to: at(post, atPosts + COURT_NET.over), radius: COURT_NET.post, material: "bronze" });
  for (const [from, to, fromHigh, toHigh] of [[start, middle, atPosts, inMiddle], [middle, stop, inMiddle, atPosts]] as const) {
    const corners = [at(from, COURT_NET.clear), at(to, COURT_NET.clear), at(to, toHigh), at(from, fromHigh)].map(({ x, y, z }) => [x, y, z] as const);
    const [a, b, c, d] = corners;
    if (a !== undefined && b !== undefined && c !== undefined && d !== undefined) kit.add("chainLink", quadsGeometry([[a, b, c, d]]));
    addRod(kit, { from: at(from, fromHigh - COURT_NET.tape / 2), to: at(to, toHigh - COURT_NET.tape / 2), radius: COURT_NET.tapeThick, material: "paleMetal" });
  }
}

import { MathUtils, Vector3 } from "three";
import { turnBy } from "./poses";
import { WHEELS_AT } from "./skateboard";

type Place = Readonly<{ x: number; y: number; z: number }>;
type GroundAt = (x: number, z: number, fromY: number) => number;
export type BoardSeat = Readonly<{ pitch: number; across: number; above: number; height: number }>;
type Rolling = Readonly<{ spot: Place; facing: number; isGrounded: boolean; stepLeft: number; seconds: number }>;

const { damp } = MathUtils;
const EASE = { tilt: 22, above: 18 } as const;
const FELT_FROM_ABOVE = 0.4;
const BEYOND_THE_WHEELS = 0.36;

export function groundNear(groundUnder: GroundAt, spot: Place): (x: number, z: number) => number {
  return (x, z) => {
    const ground = groundUnder(x, z, spot.y + FELT_FROM_ABOVE);
    return Math.abs(ground - spot.y) > BEYOND_THE_WHEELS ? spot.y : ground;
  };
}

export function seatBoard(before: BoardSeat | undefined, { spot, facing, isGrounded, stepLeft, seconds }: Rolling, groundUnder: GroundAt): BoardSeat {
  const groundAt = groundNear(groundUnder, spot);
  const [right, back] = [new Vector3(1, 0, 0), new Vector3(0, 0, 1)].map((way) => way.applyQuaternion(turnBy(0, facing)));
  const slopeAlong = (way: Vector3 | undefined, half: number): number =>
    way === undefined || !isGrounded ? 0 : Math.atan2(groundAt(spot.x + way.x * half, spot.z + way.z * half) - groundAt(spot.x - way.x * half, spot.z - way.z * half), half * 2);
  const [aside, along] = [Math.max(...WHEELS_AT.map(([x]) => x)), Math.max(...WHEELS_AT.map(([, z]) => z))];
  const wanted = { pitch: -slopeAlong(back, along), across: slopeAlong(right, aside) };
  const pitch = before === undefined ? wanted.pitch : damp(before.pitch, wanted.pitch, EASE.tilt, seconds);
  const across = before === undefined ? wanted.across : damp(before.across, wanted.across, EASE.tilt, seconds);
  const turn = turnBy(0, facing).multiply(turnBy(pitch, 0, 0)).multiply(turnBy(0, 0, across));
  const lowest = Math.max(...WHEELS_AT.map(([x, z]) => {
    const wheel = new Vector3(x, 0, z).applyQuaternion(turn);
    return groundAt(spot.x + wheel.x, spot.z + wheel.z) - wheel.y;
  }));
  const wantedAbove = isGrounded ? lowest - spot.y : 0;
  const above = before === undefined ? wantedAbove : damp(before.above, wantedAbove, EASE.above, seconds);
  return { pitch, across, above, height: Math.max(lowest, spot.y + above + Math.max(0, stepLeft)) };
}

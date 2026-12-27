import { MathUtils } from "three";
import type { WalkerPosition } from "./walker";

type Trip = Readonly<{ spot: WalkerPosition; gaze: Readonly<{ heading: number; pitch: number }>; speed: number; seconds: number; isAirborne?: boolean; clearShare: (from: WalkerPosition, to: WalkerPosition) => number }>;
export type Boom = Readonly<{ place: (trip: Trip) => WalkerPosition; stepBack: (isBehind: boolean) => void; isBehind: () => boolean; away: () => number }>;

export const BOOM = { eyes: 1.7, behind: 4.4, above: 1.52, aside: 0.42, perSpeed: 0.09, fastest: 25 } as const;
const PACE = { step: 3.2, lengthen: 2.2, climb: 14 } as const;
const IN_THE_EYES = 0.004;
const LONGEST_STEP = 1;

export function createBoom(): Boom {
  let isBehind = false;
  let share = 0;
  let clear = 1;
  let height: number | undefined;
  let spotBefore = 0;
  let long: number = BOOM.behind;
  return {
    isBehind: () => isBehind,
    stepBack: (next) => { isBehind = next; },
    away: () => share * clear * long,
    place: ({ spot, gaze: { heading, pitch }, speed, seconds, isAirborne = false, clearShare }) => {
      const eased = MathUtils.damp(share, isBehind ? 1 : 0, PACE.step, seconds);
      share = !isBehind && eased < IN_THE_EYES ? 0 : eased;
      if (isAirborne && height !== undefined) height += spot.y - spotBefore;
      spotBefore = spot.y;
      height = share === 0 || height === undefined || Math.abs(spot.y - height) > LONGEST_STEP ? spot.y : MathUtils.damp(height, spot.y, PACE.climb, seconds);
      if (share === 0) return { x: spot.x, y: spot.y + BOOM.eyes, z: spot.z };
      long = MathUtils.damp(long, BOOM.behind + BOOM.perSpeed * Math.min(speed, BOOM.fastest), PACE.lengthen, seconds);
      const pivot = { x: spot.x, y: height + MathUtils.lerp(BOOM.eyes, BOOM.above, share), z: spot.z };
      const [level, side] = [Math.cos(pitch) * long * share, BOOM.aside * share];
      const wanted = { x: pivot.x + Math.sin(heading) * level + Math.cos(heading) * side, y: pivot.y - Math.sin(pitch) * long * share, z: pivot.z + Math.cos(heading) * level - Math.sin(heading) * side };
      const open = clearShare(pivot, wanted);
      clear = open < clear ? open : MathUtils.damp(clear, open, PACE.lengthen, seconds);
      return { x: MathUtils.lerp(pivot.x, wanted.x, clear), y: MathUtils.lerp(pivot.y, wanted.y, clear), z: MathUtils.lerp(pivot.z, wanted.z, clear) };
    },
  };
}

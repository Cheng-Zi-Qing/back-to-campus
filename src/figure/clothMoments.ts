import { BOARD } from "../motion/limits";
import { CROUCHES, LEANS, LOWEST } from "./clothMarks";
import walkClip from "./clips/walk.json";
import { poseLeaping, poseRiding, poseStanding } from "./poses";
import { createRecordedWalk } from "./recordedWalk";
import type { Pose } from "./skeleton";

type Moments = Readonly<{ poses: readonly Pose[]; isRound: boolean; loops: number; perSecond: number }>;

const LEVEL = { left: 0, right: 0 };
const KICKED_AT = 4;
const PER_SECOND = walkClip.frames.length / walkClip.seconds;
export const FRAMES = { walk: walkClip.frames.length, kick: Math.round(BOARD.kickSeconds * PER_SECOND), holds: LEANS.length * CROUCHES.length + 3 } as const;
const ridden = { speed: KICKED_AT * BOARD.kickSeconds, seconds: 0 };

export function clothMoments(): Readonly<Record<keyof typeof FRAMES, Moments>> {
  const walk = createRecordedWalk();
  const moved = walkClip.meters / walkClip.frames.length;
  const walked = Array.from({ length: FRAMES.walk }, (_, frame) => walk({ moved: frame === 0 ? 0 : moved, speed: walkClip.meters / walkClip.seconds, groundUnder: LEVEL }));
  const kicked = Array.from({ length: FRAMES.kick }, (_, frame) => poseRiding({ ...ridden, kick: frame / FRAMES.kick, sideways: 0, crouch: 0, lean: 0 }, BOARD.kickShare));
  const rolled = CROUCHES.flatMap((crouch) => LEANS.map((lean) => poseRiding({ ...ridden, kick: 0, sideways: 1, crouch, lean }, BOARD.kickShare)));
  return {
    walk: { poses: walked, isRound: true, loops: 2, perSecond: PER_SECOND },
    kick: { poses: kicked, isRound: true, loops: 4, perSecond: PER_SECOND },
    holds: { poses: [...rolled, poseLeaping(0), poseLeaping(1), poseStanding({ seconds: 0, groundUnder: LEVEL, crouch: LOWEST })], isRound: false, loops: 1, perSecond: PER_SECOND },
  };
}

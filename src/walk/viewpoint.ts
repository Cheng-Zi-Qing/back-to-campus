import { MathUtils } from "three";
import type { PerspectiveCamera } from "three";
import type { Sight } from "../inspect/sightlines";
import { createBoom } from "./boom";
import type { Travel, TravelInput } from "./travel";
import type { WalkerPosition } from "./walker";

export type Gaze = Readonly<{ heading: number; pitch: number }>;
type Standing = Gaze & Readonly<{ x: number; z: number }>;
type Sway = Readonly<{ lift: number; turn: number; roll: number }>;
type Steering = Readonly<{ gaze: () => Gaze; face: (gaze: Gaze) => void; steer: (seconds: number) => TravelInput }>;
export type Viewpoint = Readonly<{
  position: () => WalkerPosition;
  pose: () => Standing;
  goTo: (pose: Standing) => void;
  walk: (seconds: number) => void;
  lookFromEyes: (sway: Sway) => void;
  standAt: (sight: Sight | undefined) => void;
  stepBack: (isBehind: boolean) => void;
  other: () => void;
  away: () => number;
}>;

const AWAKE: Sway = { lift: 0, turn: 0, roll: 0 };

export function createViewpoint(camera: PerspectiveCamera, { travel, controls }: Readonly<{ travel: Travel; controls: Steering }>): Viewpoint {
  const boom = createBoom();
  let photoSight: Sight | undefined;
  let hasFigure = false;

  function look({ lift, turn, roll }: Sway, seconds: number): void {
    if (photoSight !== undefined) return lookLikePhoto(camera, photoSight);
    const { heading, pitch } = controls.gaze();
    const { way, velocity: { x: east, y: up, z: south }, isGrounded } = travel.motion();
    const sees = { leaves: way === "hawk" };
    const { x, y, z } = boom.place({ spot: travel.spot(), gaze: { heading, pitch }, speed: Math.hypot(east, up, south), seconds, isAirborne: !isGrounded, clearShare: (from, to) => travel.clearShare(from, to, sees) });
    camera.position.set(x, y, z);
    camera.rotation.set(pitch + lift, heading + turn, roll);
  }

  return {
    lookFromEyes: (sway) => look(sway, 0),
    stepBack: (isBehind) => {
      hasFigure = true;
      boom.stepBack(isBehind);
    },
    other: () => { if (hasFigure) boom.stepBack(!boom.isBehind()); },
    away: boom.away,
    position: travel.spot,
    pose: () => {
      const { x, z } = travel.spot();
      const { heading, pitch } = controls.gaze();
      return { x, z, heading, pitch };
    },
    goTo: ({ x, z, heading, pitch }) => {
      travel.goTo({ x, z });
      controls.face({ heading, pitch });
    },
    walk: (seconds) => {
      travel.step(controls.steer(seconds));
      look(AWAKE, seconds);
    },
    standAt: (sight) => { photoSight = sight; },
  };
}

function lookLikePhoto(camera: PerspectiveCamera, { eye, compass, pitch, fov }: Sight): void {
  camera.position.set(...eye);
  camera.rotation.set(MathUtils.degToRad(pitch), -MathUtils.degToRad(compass), 0);
  camera.fov = fov;
  camera.updateProjectionMatrix();
}

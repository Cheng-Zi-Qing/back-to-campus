import { MathUtils } from "three";
import type { PerspectiveCamera } from "three";
import type { Sight } from "../inspect/sightlines";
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
}>;

const EYE_HEIGHT = 1.7;
const AWAKE: Sway = { lift: 0, turn: 0, roll: 0 };

export function createViewpoint(camera: PerspectiveCamera, { travel, controls }: Readonly<{ travel: Travel; controls: Steering }>): Viewpoint {
  let photoSight: Sight | undefined;

  function lookFromEyes({ lift, turn, roll }: Sway): void {
    if (photoSight !== undefined) return lookLikePhoto(camera, photoSight);
    const { x, y, z } = travel.spot();
    const { heading, pitch } = controls.gaze();
    camera.position.set(x, y + EYE_HEIGHT, z);
    camera.rotation.set(pitch + lift, heading + turn, roll);
  }

  return {
    lookFromEyes,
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
      lookFromEyes(AWAKE);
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

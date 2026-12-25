import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from "three";
import type { BufferGeometry } from "three";
import type { GroundHeight } from "../world/buildings/massing";
import { SIGN_FACE, SIGN_SIZE } from "../world/signs/createSigns";
import type { Sign } from "../world/signs/placeSigns";

type Scene = Readonly<{ signs: readonly Sign[]; walls: readonly BufferGeometry[]; groundAt: GroundHeight }>;
type Ray = Readonly<{ from: Vector3; along: Vector3; far: number }>;

const CLEAR_IN_FRONT = 1.3;
const STEPS = 5;
const ABOVE_GROUND = 0.1;
const NEAR_METERS = 4;

export function signSightFaults({ signs, walls, groundAt }: Scene): string[] {
  const material = new MeshBasicMaterial({ side: DoubleSide });
  const meshes = walls.map((geometry) => {
    if (geometry.boundingBox === null) geometry.computeBoundingBox();
    return new Mesh(geometry, material);
  });
  return signs.flatMap((sign) => {
    const foot = new Vector3(sign.x, groundAt(sign.x, sign.z), sign.z);
    const near = meshes.filter(({ geometry }) => (geometry.boundingBox?.distanceToPoint(foot) ?? Infinity) < NEAR_METERS);
    const isStopped = ({ from, along, far }: Ray): boolean => new Raycaster(from, along, 0, far).intersectObjects(near, false).length > 0;
    const spot = `${sign.title}: the sign at ${sign.x.toFixed(1)},${sign.z.toFixed(1)}`;
    if (bodyRays(sign, foot).some(isStopped)) return [`${spot} is cut by a wall`];
    return faceRays(sign, foot).some(isStopped) ? [`${spot} has a wall right in front of its lettering`] : [];
  });
}

const steps = (from: number, to: number): number[] => Array.from({ length: STEPS }, (_, index) => from + ((to - from) * index) / (STEPS - 1));

function axesOf({ facing: [outX, outZ], scale }: Sign, foot: Vector3) {
  const [out, right] = [new Vector3(outX, 0, outZ).normalize(), new Vector3(outZ, 0, -outX).normalize()];
  const at = (across: number, high: number, front: number): Vector3 => foot.clone().addScaledVector(right, across * scale).addScaledVector(out, front * scale).setY(foot.y + high * scale);
  return { out, right, at };
}

function bodyRays(sign: Sign, foot: Vector3): Ray[] {
  const { out, right, at } = axesOf(sign, foot);
  const [halfWide, halfThick] = [SIGN_SIZE.width / 2, SIGN_SIZE.thick / 2];
  return steps(ABOVE_GROUND, SIGN_SIZE.low).flatMap((high) => [
    ...steps(-halfThick, halfThick).map((front) => ({ from: at(-halfWide, high, front), along: right, far: SIGN_SIZE.width * sign.scale })),
    ...steps(-halfWide, halfWide).map((across) => ({ from: at(across, high, -halfThick), along: out, far: SIGN_SIZE.thick * sign.scale })),
  ]);
}

function faceRays(sign: Sign, foot: Vector3): Ray[] {
  const { out, at } = axesOf(sign, foot);
  return steps(SIGN_FACE.bottom, SIGN_FACE.top).flatMap((high) =>
    steps(-SIGN_FACE.width / 2, SIGN_FACE.width / 2).map((across) => ({ from: at(across, high, SIGN_SIZE.thick / 2), along: out, far: CLEAR_IN_FRONT })),
  );
}

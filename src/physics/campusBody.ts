import RAPIER from "@dimforge/rapier3d-compat";
import type { Collider } from "@dimforge/rapier3d-compat";
import type { HeightGrid } from "../world/heightGrid";
import { createNearbySolids } from "./nearbySolids";
import { nextStride, STILL } from "./stride";
import type { Stride } from "./stride";
import type { Solid } from "./solids";

export type BodyInput = Readonly<{ forward: number; right: number; heading: number; isRunning: boolean; isJumping: boolean; seconds: number }>;
export type Spot = Readonly<{ x: number; y: number; z: number }>;
export type Footing = Readonly<{ speed: number; isGrounded: boolean; landedAt: number; depth: number }>;
export type CampusBody = Readonly<{ place: (spot: Spot) => Spot; step: (input: BodyInput) => Spot; footing: () => Footing; surfaceBelow: (spot: Spot) => number }>;
export type BodyWorld = Readonly<{ terrain: HeightGrid; solids: readonly Solid[]; waterLevel: number }>;

const RADIUS = 0.28;
const HEIGHT = 1.75;
const SKIN = 0.02;
const STEP_UP = 0.35;
const STEP_TREAD = 0.12;
const KEEPS_TO_GROUND = 0.4;
const STEEPEST = (50 * Math.PI) / 180;
const LONGEST_TICK = 1 / 60;
const FLOATS_AT = 1.25;
const FELL_THROUGH = 0.3;
const HIGHEST = 400;
const BLOCKED_SHARE = 0.3;
const TO_MIDDLE = HEIGHT / 2 + SKIN;

export async function createCampusBody({ terrain, solids, waterLevel }: BodyWorld): Promise<CampusBody> {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  const near = createNearbySolids(world, terrain, solids);
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
  const capsule = world.createCollider(RAPIER.ColliderDesc.capsule(HEIGHT / 2 - RADIUS, RADIUS), body);
  const controller = world.createCharacterController(SKIN);
  controller.enableAutostep(STEP_UP, STEP_TREAD, false);
  controller.setMaxSlopeClimbAngle(STEEPEST);
  controller.setMinSlopeSlideAngle(STEEPEST);
  let spot: Spot = { x: 0, y: 0, z: 0 };
  let stride: Stride = STILL;
  let landedAt = 0;
  let speed = 0;
  let leaving: Collider[] = [];

  function moveTo(next: Spot): void {
    spot = next;
    near.gather(next.x, next.z);
    body.setTranslation({ x: next.x, y: next.y + TO_MIDDLE, z: next.z }, false);
    capsule.setTranslation({ x: next.x, y: next.y + TO_MIDDLE, z: next.z });
  }

  function isOnlyOnSteep(): boolean {
    const touched = Array.from({ length: controller.numComputedCollisions() }, (_, index) => controller.computedCollision(index)?.normal1.y ?? 1);
    return touched.length > 0 && touched.every((up) => up > 0 && up < Math.cos(STEEPEST));
  }

  function tick(input: BodyInput, seconds: number): void {
    const depth = waterLevel - spot.y;
    const wanted = nextStride(stride, input, { seconds, depth: Math.max(0, depth) / FLOATS_AT });
    if (wanted.up > 0) controller.disableSnapToGround();
    else controller.enableSnapToGround(KEEPS_TO_GROUND);
    leaving = leaving.filter((wall) => near.isWithin(wall, spot, RADIUS + SKIN));
    const ignored = new Set(leaving.map(({ handle }) => handle));
    controller.computeColliderMovement(capsule, { x: wanted.x * seconds, y: wanted.up * seconds, z: wanted.z * seconds }, undefined, undefined, ({ handle }) => !ignored.has(handle));
    const moved = controller.computedMovement();
    const next = { x: spot.x + moved.x, y: spot.y + moved.y, z: spot.z + moved.z };
    const floor = Math.max(waterLevel - FLOATS_AT, terrain.heightAt(next.x, next.z) - FELL_THROUGH);
    const isHeld = next.y <= floor;
    const isGrounded = isHeld || (controller.computedGrounded() && wanted.up <= 0 && !isOnlyOnSteep());
    if (isGrounded && !stride.isGrounded) landedAt = -wanted.up;
    const [sideways, up] = [Math.hypot(moved.x, moved.z), wanted.up > 0 && moved.y < wanted.up * seconds * 0.5 ? 0 : wanted.up];
    const asked = Math.hypot(wanted.x, wanted.z) * seconds;
    const isBlocked = asked > 0 && (moved.x * wanted.x + moved.z * wanted.z) * seconds < asked * asked * BLOCKED_SHARE;
    speed = sideways / seconds;
    stride = { x: isBlocked ? moved.x / seconds : wanted.x, z: isBlocked ? moved.z / seconds : wanted.z, up: isGrounded ? 0 : up, isGrounded, rise: isGrounded && sideways > 0.001 ? stride.rise + (moved.y / sideways - stride.rise) * 0.2 : 0 };
    moveTo({ ...next, y: isHeld ? floor : next.y });
  }

  function surfaceBelow({ x, y, z }: Spot): number {
    near.gather(x, z);
    const from = Math.min(y, HIGHEST);
    const hit = world.castRay(new RAPIER.Ray({ x, y: from, z }, { x: 0, y: -1, z: 0 }), HIGHEST * 2, true, undefined, undefined, undefined, body, near.isUnderfoot);
    return Math.max(waterLevel - FLOATS_AT, hit === null ? terrain.heightAt(x, z) : from - hit.timeOfImpact);
  }

  return {
    surfaceBelow,
    place: (next) => {
      near.gather(next.x, next.z);
      moveTo({ ...near.clearOf(next, { radius: RADIUS + SKIN * 2, foot: next.y + STEP_UP, head: next.y + HEIGHT }), y: next.y });
      world.step();
      leaving = near.wallsAround(next.x, next.z);
      [stride, landedAt, speed] = [STILL, 0, 0];
      return spot;
    },
    step: (input) => {
      landedAt = 0;
      const ticks = Math.max(1, Math.ceil(input.seconds / LONGEST_TICK - 0.01));
      for (let count = 0; count < ticks; count++) tick(input, input.seconds / ticks);
      return spot;
    },
    footing: () => ({ speed, isGrounded: stride.isGrounded, landedAt, depth: Math.max(0, waterLevel - spot.y) }),
  };
}

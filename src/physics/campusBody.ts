import RAPIER from "@dimforge/rapier3d-compat";
import type { Collider } from "@dimforge/rapier3d-compat";
import type { HeightGrid } from "../world/heightGrid";
import { createNearbySolids } from "./nearbySolids";
import { BOARD, CHANGE, FOOT, GRAVITY, HAWK_ROOM } from "../motion/limits";
import { levelSpeed, nextMotion, RESTING, UNTOUCHED } from "../motion/motion";
import type { Movement } from "../motion/motion";
import type { Contact, Intent } from "../motion/ways";
import { keepOutside } from "../walk/flyer";
import type { Solid } from "./solids";

export type BodyInput = Readonly<{ forward: number; right: number; heading: number; isRunning: boolean; isJumping: boolean; isOnGrass?: boolean; up?: number; pitch?: number; transforms?: boolean; seconds: number }>;
export type Spot = Readonly<{ x: number; y: number; z: number }>;
export type Sees = Readonly<{ leaves: boolean }>;
export type Footing = Readonly<{ speed: number; isGrounded: boolean; landedAt: number; depth: number }>;
export type CampusBody = Readonly<{ learn?: (solids: readonly Solid[]) => void; place: (spot: Spot) => Spot; step: (input: BodyInput) => Spot; footing: () => Footing; surfaceBelow: (spot: Spot) => number; surfaceUnder: (spot: Spot) => number; clearShare?: (from: Spot, to: Spot, sees?: Sees) => number; movement: () => Movement }>;
export type BodyWorld = Readonly<{ terrain: HeightGrid; solids: readonly Solid[]; waterLevel: number; topAt?: (x: number, z: number, feet: number) => number }>;

const RADIUS = 0.28;
const HEIGHT = 1.75;
const SKIN = 0.02;
const STEP_UP = FOOT.stepUp;
const STEP_TREAD = 0.12;
const FOOTHOLD = 0.1;
const LEVEL_TREAD = 0.36;
const LOWEST_STEP = 0.03;
const CLEAR_SHARE = 0.8;
const STEEPEST = (50 * Math.PI) / 180;
const LONGEST_TICK = 1 / 60;
const FLOATS_AT = 1.25;
const FELL_THROUGH = 0.3;
const HIGHEST = 400;
const OVER_SEAM = 0.02;
const LEVEL_FLOOR = 0.9;
const BLOCKED_SHARE = 0.3;
const HINDERED_SHARE = 0.7;
const UPRIGHT = 0.35;
const HOP = { from: 0.04, steeperThan: 0.85 } as const;
const NO_BUILDINGS = (): number => Number.NEGATIVE_INFINITY;
const TO_MIDDLE = HEIGHT / 2 + SKIN;
const chestOf = ({ x, y, z }: Spot): Spot => ({ x, y: y + HAWK_ROOM.chest, z });

export async function createCampusBody({ terrain, solids, waterLevel, topAt = NO_BUILDINGS }: BodyWorld): Promise<CampusBody> {
  await RAPIER.init();
  const world = new RAPIER.World({ x: 0, y: -GRAVITY, z: 0 });
  const near = createNearbySolids(world, terrain, solids);
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased());
  const capsule = world.createCollider(RAPIER.ColliderDesc.capsule(HEIGHT / 2 - RADIUS, RADIUS), body);
  const wings = world.createCollider(RAPIER.ColliderDesc.ball(HAWK_ROOM.folded), body);
  const controller = world.createCharacterController(SKIN);
  controller.enableAutostep(STEP_UP, STEP_TREAD, false);
  controller.setMaxSlopeClimbAngle(STEEPEST);
  controller.setMinSlopeSlideAngle(STEEPEST);
  let spot: Spot = { x: 0, y: 0, z: 0 };
  let movement: Movement = RESTING;
  let contact: Contact = UNTOUCHED;
  let isOnRoof = false;
  let climbedSteps = 0;
  let landedAt = 0;
  let speed = 0;
  let leaving: Collider[] = [];
  let brushed = new Set<number>();

  function moveTo(next: Spot): void {
    spot = next;
    near.gather(next.x, next.z);
    body.setTranslation({ x: next.x, y: next.y + TO_MIDDLE, z: next.z }, false);
    capsule.setTranslation({ x: next.x, y: next.y + TO_MIDDLE, z: next.z });
    wings.setTranslation(chestOf(next));
  }

  function isOnlyOnSteep(): boolean {
    const touched = Array.from({ length: controller.numComputedCollisions() }, (_, index) => controller.computedCollision(index)?.normal1.y ?? 1);
    return touched.length > 0 && touched.every((up) => up > 0 && up < Math.cos(STEEPEST));
  }

  const isOwn = ({ handle }: Collider): boolean => handle === capsule.handle || handle === wings.handle;
  function moveFrom(from: Spot, by: Spot, ignored: ReadonlySet<number>): Spot {
    capsule.setTranslation({ x: from.x, y: from.y + TO_MIDDLE, z: from.z });
    controller.computeColliderMovement(capsule, by, undefined, undefined, (other) => !isOwn(other) && !near.isCrown(other) && !ignored.has(other.handle));
    const { x, y, z } = controller.computedMovement();
    return { x: from.x + x, y: from.y + y, z: from.z + z };
  }

  function touchesOnlyFloor(): boolean {
    const touched = Array.from({ length: controller.numComputedCollisions() }, (_, index) => controller.computedCollision(index)?.normal1.y ?? 0);
    return touched.length > 0 && touched.every((up) => up > LEVEL_FLOOR);
  }

  function moveOver(by: Spot, ignored: ReadonlySet<number>): Spot {
    const slid = moveFrom(spot, by, ignored);
    const asked = Math.hypot(by.x, by.z);
    const isCaughtOnSeam = Math.hypot(slid.x - spot.x, slid.z - spot.z) < asked * HINDERED_SHARE && touchesOnlyFloor();
    return isCaughtOnSeam ? moveFrom({ ...spot, y: spot.y + OVER_SEAM }, by, ignored) : slid;
  }

  function stepUp(ahead: Readonly<{ x: number; z: number }>, { ignored, highest }: Readonly<{ ignored: ReadonlySet<number>; highest: number }>): Spot | undefined {
    const reach = RADIUS + STEP_TREAD;
    const underAhead = (meters: number) => lookDown({ x: spot.x + ahead.x * meters, y: spot.y + STEP_UP * 2, z: spot.z + ahead.z * meters });
    const [tread, beyond] = [underAhead(reach), underAhead(reach + FOOTHOLD)];
    if (tread === undefined || beyond === undefined || near.isGround(tread.collider)) return undefined;
    const ledge = tread.y - spot.y;
    if (ledge < LOWEST_STEP || ledge > highest || beyond.y - tread.y > FOOTHOLD * LEVEL_TREAD) return undefined;
    controller.disableSnapToGround();
    const lifted = moveFrom(spot, { x: 0, y: STEP_UP, z: 0 }, ignored);
    const over = moveFrom(lifted, { x: ahead.x * STEP_TREAD, y: 0, z: ahead.z * STEP_TREAD }, ignored);
    if (Math.hypot(over.x - spot.x, over.z - spot.z) < STEP_TREAD * CLEAR_SHARE) return undefined;
    const stood = moveFrom(over, { x: 0, y: -STEP_UP, z: 0 }, ignored);
    return stood.y > spot.y && stood.y - spot.y <= STEP_UP && !isOnlyOnSteep() ? stood : undefined;
  }

  function isOnBareGround({ x, y, z }: Spot): boolean {
    const under = lookDown({ x, y: y + STEP_UP, z });
    return under === undefined || near.isGround(under.collider);
  }

  function wallsMet(velocity: Spot): Readonly<{ velocity: Spot; bump: number }> {
    const walls = Array.from({ length: controller.numComputedCollisions() }, (_, index) => controller.computedCollision(index)?.normal1).filter((normal) => normal !== undefined && normal !== null && Math.abs(normal.y) < UPRIGHT);
    return walls.reduce<Readonly<{ velocity: Spot; bump: number }>>((met, normal) => {
      if (normal === undefined || normal === null) return met;
      const long = Math.hypot(normal.x, normal.z) || 1;
      const [outX, outZ] = [normal.x / long, normal.z / long];
      const into = met.velocity.x * outX + met.velocity.z * outZ;
      return { velocity: { x: met.velocity.x - outX * into, y: met.velocity.y, z: met.velocity.z - outZ * into }, bump: Math.max(met.bump, Math.abs(into)) };
    }, { velocity, bump: 0 });
  }

  function overRoofs(next: Spot): Spot {
    const roof = topAt(next.x, next.z, next.y);
    const wasAbove = spot.y >= topAt(spot.x, spot.z, spot.y) - SKIN;
    const isUnderRoof = wasAbove && next.y <= roof;
    if (isUnderRoof && roof - spot.y > STEP_UP) return overRoofs({ ...spot, y: next.y });
    isOnRoof = isUnderRoof;
    return isUnderRoof ? { ...next, y: roof } : next;
  }

  const isBesideWings = (other: Collider, ignored: ReadonlySet<number>): boolean => !near.isUnderfoot(other) && !isOwn(other) && !ignored.has(other.handle) && !brushed.has(other.handle);

  function roomAround(ignored: ReadonlySet<number>): Readonly<{ meters: number; away: Spot }> {
    const chest = chestOf(spot);
    const nearest = () => world.projectPoint(chest, true, undefined, undefined, undefined, body, (other) => isBesideWings(other, ignored));
    brushed = new Set([...brushed].filter((handle) => isWithinLeaves(handle, chest)));
    let found = nearest();
    while (found !== null && found.isInside && near.isCrown(found.collider)) {
      brushed.add(found.collider.handle);
      found = nearest();
    }
    if (found === null) return { meters: Number.POSITIVE_INFINITY, away: { x: 0, y: 0, z: 0 } };
    const out = { x: chest.x - found.point.x, y: chest.y - found.point.y, z: chest.z - found.point.z };
    const meters = Math.hypot(out.x, out.y, out.z);
    return { meters, away: meters === 0 ? { x: 0, y: 0, z: 0 } : { x: out.x / meters, y: out.y / meters, z: out.z / meters } };
  }

  function isWithinLeaves(handle: number, chest: Spot): boolean {
    const leaves = world.getCollider(handle) as Collider | null;
    return leaves !== null && leaves.containsPoint(chest);
  }

  function moveOnWings(velocity: Spot, { seconds, ignored }: Readonly<{ seconds: number; ignored: ReadonlySet<number> }>): Readonly<{ slid: Spot; met: Spot; isTouching: boolean }> {
    const { meters, away } = roomAround(ignored);
    const radius = Math.min(HAWK_ROOM.folded, Math.max(HAWK_ROOM.least, meters - SKIN));
    const out = radius < HAWK_ROOM.folded ? HAWK_ROOM.pushedOut * seconds : 0;
    const by = { x: velocity.x * seconds + away.x * out, y: velocity.y * seconds + away.y * out, z: velocity.z * seconds + away.z * out };
    wings.setRadius(radius);
    wings.setTranslation(chestOf(spot));
    controller.computeColliderMovement(wings, by, undefined, undefined, (other) => isBesideWings(other, ignored));
    const met = wallsMet(velocity).velocity;
    const slid = moveFrom(spot, controller.computedMovement(), ignored);
    return { slid, met: wallsMet(met).velocity, isTouching: controller.computedGrounded() };
  }

  function fly(wanted: Movement, { seconds, ignored }: Readonly<{ seconds: number; ignored: ReadonlySet<number> }>): void {
    const { velocity } = wanted;
    controller.disableSnapToGround();
    controller.disableAutostep();
    const { slid, met, isTouching } = moveOnWings(velocity, { seconds, ignored });
    const { position } = keepOutside(spot, { position: slid, isFlying: true }, { groundAt: terrain.heightAt, topAt, reach: HAWK_ROOM.folded });
    const isHeldAside = Math.hypot(position.x - slid.x, position.z - slid.z) > SKIN;
    const ground = terrain.heightAt(position.x, position.z);
    const floor = Math.max(ground, waterLevel);
    const next = { ...position, y: Math.max(floor, position.y) };
    isOnRoof = next.y <= topAt(next.x, next.z, next.y) + SKIN;
    const isGrounded = isTouching || isOnRoof || next.y <= floor;
    contact = { ...UNTOUCHED, isGrounded, isOverWater: waterLevel > ground && next.y <= waterLevel + SKIN };
    const isStoppedDown = isGrounded && velocity.y < 0;
    const level = isHeldAside ? { x: (position.x - spot.x) / seconds, z: (position.z - spot.z) / seconds } : met;
    movement = { ...wanted, velocity: { x: level.x, y: isStoppedDown ? 0 : velocity.y, z: level.z } };
    speed = levelSpeed(movement.velocity);
    moveTo(next);
  }

  function keepFeetDown({ way, velocity }: Movement): void {
    const isRolling = way === "board" && levelSpeed(velocity) > BOARD.hopsFrom;
    if (velocity.y > 0) controller.disableSnapToGround();
    else controller.enableSnapToGround(isRolling ? BOARD.keepsToGround : FOOT.keepsToGround);
    controller.enableAutostep(way === "board" ? BOARD.hopsUp : STEP_UP, STEP_TREAD, false);
  }

  function tick(input: BodyInput, { seconds, isFirst }: Readonly<{ seconds: number; isFirst: boolean }>): void {
    const depth = Math.max(0, waterLevel - spot.y) / FLOATS_AT;
    const { forward, right, heading, isRunning, isJumping, isOnGrass = false, up = 0, pitch = 0, transforms = false } = input;
    const intent: Intent = { forward, right, up, heading, pitch, isFast: isRunning, isJumping, transforms: transforms && isFirst };
    const wanted = nextMotion(movement, intent, { ...contact, depth, isOnGrass }, seconds);
    leaving = leaving.filter((wall) => near.isWithin(wall, spot, RADIUS + SKIN));
    const ignored = new Set(leaving.map(({ handle }) => handle));
    if (wanted.way === "hawk") return fly(wanted, { seconds, ignored });
    keepFeetDown(wanted);
    const { velocity } = wanted;
    const slid = moveOver({ x: velocity.x * seconds, y: velocity.y * seconds, z: velocity.z * seconds }, ignored);
    const isStanding = controller.computedGrounded() && velocity.y <= 0 && !isOnlyOnSteep();
    const met = wallsMet(velocity);
    const asked = levelSpeed(velocity) * seconds;
    const progress = asked > 0 ? (((slid.x - spot.x) * velocity.x + (slid.z - spot.z) * velocity.z) * seconds) / (asked * asked) : 1;
    const mayStep = progress < HINDERED_SHARE && contact.isGrounded && velocity.y <= 0 && (wanted.way !== "board" || levelSpeed(velocity) > BOARD.hopsFrom);
    const stepped = mayStep ? stepUp({ x: (velocity.x * seconds) / asked, z: (velocity.z * seconds) / asked }, { ignored, highest: wanted.way === "board" ? BOARD.hopsUp : STEP_UP }) : undefined;
    const next = overRoofs(stepped ?? slid);
    const floor = Math.max(waterLevel - FLOATS_AT, terrain.heightAt(next.x, next.z) - FELL_THROUGH);
    settle(wanted, { next: { ...next, y: Math.max(floor, next.y) }, isGrounded: next.y <= floor || isOnRoof || isStanding || stepped !== undefined, isStepped: stepped !== undefined, progress, met, seconds });
  }

  type Arrival = Readonly<{ next: Spot; isGrounded: boolean; isStepped: boolean; progress: number; met: ReturnType<typeof wallsMet>; seconds: number }>;
  function settle(wanted: Movement, { next, isGrounded, isStepped, progress, met, seconds }: Arrival): void {
    const { velocity, way } = wanted;
    const moved = { x: next.x - spot.x, y: next.y - spot.y, z: next.z - spot.z };
    const sideways = Math.hypot(moved.x, moved.z);
    const isHop = way === "board" && contact.isGrounded && moved.y > HOP.from + sideways * HOP.steeperThan;
    climbedSteps = isOnBareGround(next) ? 0 : Math.max(0, climbedSteps + moved.y - sideways * CHANGE.rampSlope);
    const isOnStairs = climbedSteps > CHANGE.stairsRise;
    if (isGrounded && !contact.isGrounded) landedAt = Math.max(landedAt, -velocity.y);
    const isStopped = progress < BLOCKED_SHARE && !isStepped;
    const climbed = !isStepped && !isHop && sideways > 0.001 ? contact.rise + (moved.y / sideways - contact.rise) * 0.2 : contact.rise;
    contact = { ...contact, isGrounded, landedAt: isGrounded && !contact.isGrounded ? -velocity.y : 0, airborneFor: isGrounded ? 0 : contact.airborneFor + seconds, rise: isGrounded && sideways > 0.001 ? climbed : 0, bump: way === "board" && !isStepped && !isHop ? met.bump : 0, isAgainstWall: isStopped, isOnStairs };
    const level = levelAfter(velocity, { moved, isStopped, isHop, met, isOnBoard: way === "board", seconds });
    speed = isStepped ? levelSpeed(velocity) : sideways / seconds;
    movement = { ...wanted, velocity: { ...level, y: isGrounded || (velocity.y > 0 && moved.y < velocity.y * seconds * 0.5) ? 0 : velocity.y } };
    moveTo(next);
  }

  type Touch = Readonly<{ moved: Spot; isStopped: boolean; isHop: boolean; isOnBoard: boolean; met: ReturnType<typeof wallsMet>; seconds: number }>;
  function levelAfter(velocity: Spot, { moved, isStopped, isHop, isOnBoard, met, seconds }: Touch): Readonly<{ x: number; z: number }> {
    if (isHop) {
      const before = levelSpeed(velocity);
      const share = before > 0 ? Math.sqrt(Math.max(0, before * before - 2 * GRAVITY * moved.y)) / before : 0;
      return { x: velocity.x * share, z: velocity.z * share };
    }
    if (isOnBoard) return { x: met.velocity.x, z: met.velocity.z };
    return isStopped ? { x: moved.x / seconds, z: moved.z / seconds } : { x: velocity.x, z: velocity.z };
  }

  function lookDown({ x, y, z }: Spot): Readonly<{ y: number; collider: Collider }> | undefined {
    const from = Math.min(y, HIGHEST);
    const hit = world.castRay(new RAPIER.Ray({ x, y: from, z }, { x: 0, y: -1, z: 0 }), HIGHEST * 2, true, undefined, undefined, undefined, body, near.isUnderfoot);
    return hit === null ? undefined : { y: from - hit.timeOfImpact, collider: hit.collider };
  }

  function surfaceBelow(from: Spot): number {
    near.gather(from.x, from.z);
    return Math.max(waterLevel - FLOATS_AT, lookDown(from)?.y ?? terrain.heightAt(from.x, from.z));
  }

  function clearShare(from: Spot, to: Spot, sees: Sees = { leaves: false }): number {
    const way = { x: to.x - from.x, y: to.y - from.y, z: to.z - from.z };
    return world.castRay(new RAPIER.Ray(from, way), 1, true, undefined, undefined, undefined, body, (other) => near.hidesView(other) || (sees.leaves && near.isCrown(other) && !brushed.has(other.handle)))?.timeOfImpact ?? 1;
  }

  return {
    learn: near.learn,
    clearShare,
    surfaceBelow,
    surfaceUnder: (from) => lookDown(from)?.y ?? terrain.heightAt(from.x, from.z),
    place: (next) => {
      near.gather(next.x, next.z);
      moveTo({ ...near.clearOf(next, { radius: RADIUS + SKIN * 2, foot: next.y + STEP_UP, head: next.y + HEIGHT }), y: next.y });
      world.step();
      leaving = near.wallsAround(next.x, next.z);
      brushed = new Set();
      [movement, contact, landedAt, speed, isOnRoof, climbedSteps] = [RESTING, UNTOUCHED, 0, 0, false, 0];
      return spot;
    },
    step: (input) => {
      landedAt = 0;
      const ticks = Math.max(1, Math.ceil(input.seconds / LONGEST_TICK - 0.01));
      for (let count = 0; count < ticks; count++) tick(input, { seconds: input.seconds / ticks, isFirst: count === 0 });
      return spot;
    },
    movement: () => movement,
    footing: () => ({ speed, isGrounded: movement.way !== "hawk" && contact.isGrounded, landedAt, depth: Math.max(0, waterLevel - spot.y) }),
  };
}

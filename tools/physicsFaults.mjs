export const TICK = 1 / 60;
export const LIMITS = { walkFrom: 1.2, walkTo: 2.2, startShare: 0.5, stopTo: 1.2, jumpFrom: 0.25, jumpTo: 0.7, fallFrom: 0.6, fallTo: 1.0, step: 0.36, climb: 1.5, stepMs: 0.5, passedThrough: 0.01, stuck: 0 };
const STAND_OFF = 2.5;
const PUSH_SECONDS = 4;
const HILL_SECONDS = 4;
const STILL = { forward: 0, right: 0, heading: 0, isRunning: false, isJumping: false, seconds: TICK };
const DROP = 3;
const ARRIVED = 0.9;
const PATIENCE = 1.5;
const DETOURS = [0.9, -0.9, 1.6, -1.6];
const DETOUR_SECONDS = 1.2;
const PROGRESS = 0.25;

const headingTo = (from, to) => Math.atan2(from.x - to.x, from.z - to.z);
const apart = (from, to) => Math.hypot(from.x - to.x, from.z - to.z);
const ticks = (seconds) => Array.from({ length: Math.round(seconds / TICK) });

export function pushAgainst(body, { x, z, radius, turn = 0 }) {
  const reach = radius + STAND_OFF;
  const start = { x: x + Math.sin(turn) * reach, z: z + Math.cos(turn) * reach };
  let here = body.place(start);
  if (apart(here, start) > 0.5) return undefined;
  let nearest = apart(here, { x, z });
  for (const _ of ticks(PUSH_SECONDS)) {
    here = body.step({ ...STILL, forward: 1, heading: turn });
    nearest = Math.min(nearest, apart(here, { x, z }));
  }
  return nearest < radius;
}

export function measurePace(body, spot) {
  const from = body.place(spot);
  const first = body.step({ ...STILL, forward: 1 });
  let before = first;
  let here = first;
  for (const _ of ticks(2)) [before, here] = [here, body.step({ ...STILL, forward: 1 })];
  const speed = apart(before, here) / TICK;
  let rest = here;
  for (const _ of ticks(1)) rest = body.step(STILL);
  return { speed, startShare: apart(from, first) / TICK / speed, stop: apart(here, rest) };
}

export function measureJump(body, spot) {
  const from = body.place(spot);
  let highest = from.y;
  let here = from;
  for (const _ of ticks(0.1)) here = body.step({ ...STILL, isJumping: true });
  highest = Math.max(highest, here.y);
  for (const _ of ticks(2)) {
    here = body.step(STILL);
    highest = Math.max(highest, here.y);
  }
  return { rise: highest - from.y, landed: Math.abs(here.y - from.y) < 0.05 };
}

export function measureFall(body, spot) {
  const floor = body.place(spot).y;
  body.place({ ...spot, y: floor + DROP });
  const taken = ticks(3).findIndex(() => body.step(STILL).y < floor + 0.05);
  return taken < 0 ? Number.POSITIVE_INFINITY : (taken + 1) * TICK;
}

export function walkInto(body, { from, to }) {
  let here = body.place(from);
  const start = here;
  let jump = 0;
  for (const _ of ticks(HILL_SECONDS)) {
    const next = body.step({ ...STILL, forward: 1, heading: headingTo(here, to) });
    jump = Math.max(jump, next.y - here.y);
    here = next;
    if (apart(here, to) < 0.2) break;
  }
  return { jump, climbed: here.y - start.y, arrived: apart(here, to) < 0.5 };
}

export function followStretch(body, { from, to }) {
  const target = { x: to[0], z: to[1] };
  let here = body.place({ x: from[0], z: from[1] });
  let nearest = apart(here, target);
  let since = 0;
  let tried = 0;
  while (nearest > ARRIVED) {
    here = body.step({ ...STILL, forward: 1, isRunning: true, heading: headingTo(here, target) });
    const left = apart(here, target);
    since = left < nearest - PROGRESS ? 0 : since + TICK;
    if (since === 0 || left < ARRIVED) nearest = left;
    if (since <= PATIENCE) continue;
    if (tried === DETOURS.length) return { x: here.x, z: here.z };
    for (const _ of ticks(DETOUR_SECONDS)) here = body.step({ ...STILL, forward: 1, isRunning: true, heading: headingTo(here, target) + DETOURS[tried] });
    tried += 1;
    nearest = apart(here, target);
    since = 0;
  }
  return undefined;
}

const share = (part, all) => (all === 0 ? 0 : part / all);
const text = (value) => (Number.isFinite(value) ? value.toFixed(2) : "never");

export function physicsFaults({ pushes, pace, jump, fall, ledges, hills, stuck, stepMs }) {
  const outside = (value, from, to) => value < from || value > to;
  return [
    ...pushes.filter(({ through, tried }) => share(through, tried) > LIMITS.passedThrough).map(({ what, through, tried }) => `walks right through ${through} of ${tried} ${what}`),
    outside(pace.speed, LIMITS.walkFrom, LIMITS.walkTo) && `walks at ${text(pace.speed)} m/s, a person walks at ${LIMITS.walkFrom} to ${LIMITS.walkTo}`,
    pace.startShare > LIMITS.startShare && "is at full speed at once: no weight",
    outside(pace.stop, 0.02, LIMITS.stopTo) && `stops after ${text(pace.stop)} m, should be 0.02 to ${LIMITS.stopTo}`,
    (outside(jump.rise, LIMITS.jumpFrom, LIMITS.jumpTo) || !jump.landed) && `a jump rises ${text(jump.rise)} m${jump.landed ? "" : " and does not come down"}, should be ${LIMITS.jumpFrom} to ${LIMITS.jumpTo}`,
    outside(fall, LIMITS.fallFrom, LIMITS.fallTo) && `falls 3 m in ${text(fall)} s, gravity takes 0.78`,
    ledges.jumped > 0 && `is lifted more than ${LIMITS.step} m in one tick at ${ledges.jumped} of ${ledges.tried} edges`,
    hills.climbed > 0 && `walks up ${hills.climbed} of ${hills.tried} slopes too steep to stand on`,
    stuck.length > LIMITS.stuck && `gets stuck on ${stuck.length} stretches of the way to the places`,
    stepMs > LIMITS.stepMs && `one tick takes ${stepMs.toFixed(2)} ms, at most ${LIMITS.stepMs}`,
  ].filter(Boolean);
}

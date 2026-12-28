export const TICK = 1 / 60;
export const LIMITS = { walkFrom: 1.2, walkTo: 2.2, startShare: 0.5, stopTo: 1.2, jumpFrom: 0.25, jumpTo: 0.7, fallFrom: 0.6, fallTo: 1.0, step: 0.36, climb: 1.5, stepMs: 0.5, passedThrough: 0.01, stuck: 0 };
const STAND_OFF = 2.5;
const PUSH_SECONDS = 4;
const HILL_SECONDS = 4;
const STILL = { forward: 0, right: 0, heading: 0, isRunning: false, isJumping: false, seconds: TICK };
const DROP = 3;
const ARRIVED = 0.9;
const GETS_OFF_AFTER = 1.5;
const SETTLES_SECONDS = 0.2;
const PATIENCE = 5.25;
const SEARCH = { cell: 0.8, turns: 8, seconds: 0.75, most: 900, reach: 45 };
const PROGRESS = 0.25;
const BACK_ON_WALK = 0.8;
const PAST = 1.5;
const MOST_DETOURS = 12;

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

const TREAD = { least: 0.15, most: 1.5, area: 0.08, level: 0.97, sunk: 0.12, from: 2, seconds: 1.6 };
const sideOf = ([ax, az], [bx, bz], { x, z }) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
const isOnTread = ({ corners: [a, b, c] }, spot) => {
  const sides = [sideOf(a, b, spot), sideOf(b, c, spot), sideOf(c, a, spot)];
  return sides.every((side) => side >= 0) || sides.every((side) => side <= 0);
};

export function treadsOf({ corners }, groundAt) {
  return Array.from({ length: corners.length / 9 }, (_, face) => [0, 3, 6].map((at) => corners.slice(face * 9 + at, face * 9 + at + 3))).flatMap(([a, b, c]) => {
    const [u, v] = [b.map((value, axis) => value - a[axis]), c.map((value, axis) => value - a[axis])];
    const normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const long = Math.hypot(...normal);
    const [x, y, z] = [0, 1, 2].map((axis) => (a[axis] + b[axis] + c[axis]) / 3);
    const above = y - groundAt(x, z);
    return long / 2 >= TREAD.area && normal[1] / long > TREAD.level && above > TREAD.least && above < TREAD.most ? [{ x, y, z, slope: { x: -normal[0] / normal[1], z: -normal[2] / normal[1] }, corners: [a, b, c].map(([atX, , atZ]) => [atX, atZ]) }] : [];
  });
}

export function sinksInto(body, tread, turn) {
  const start = { x: tread.x + Math.sin(turn) * TREAD.from, z: tread.z + Math.cos(turn) * TREAD.from };
  if (apart(body.place(start), start) > 0.5) return undefined;
  return ticks(TREAD.seconds).some(() => {
    const here = body.step({ ...STILL, forward: 1, heading: turn });
    const top = tread.y + tread.slope.x * (here.x - tread.x) + tread.slope.z * (here.z - tread.z);
    return here.y < top - TREAD.sunk && isOnTread(tread, here);
  });
}

const FLY_TICKS = 100;
const FLY_TICK = 1 / 20;
const OUTSIDE = 12;
const HIGH_ABOVE = 25;
const UNDER_EAVES = 1;
const OFF_THE_GROUND = 2;

export function fliesInto(flyer, { building, isWithin, isWalled, groundAt }) {
  const [xs, zs] = [building.ring.map(([x]) => x), building.ring.map(([, z]) => z)];
  const [west, east, north, south] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  const [x, z] = [(west + east) / 2, (north + south) / 2];
  const still = { forward: 0, right: 0, up: 0, heading: 0, pitch: 0, isRunning: false, seconds: FLY_TICK };
  const isIn = (spot) => spot.y < building.eaves - UNDER_EAVES && isWithin(building, spot);
  const enters = (from, height, held) => {
    flyer.goTo(from);
    const lifted = Math.max(height, flyer.spot().y + OFF_THE_GROUND);
    for (let tick = 0; tick < FLY_TICKS * 4 && flyer.spot().y < lifted; tick++) flyer.step({ ...still, up: 1 });
    if (isIn(flyer.spot())) return false;
    return Array.from({ length: FLY_TICKS }).some(() => isIn(flyer.step({ ...still, ...held })));
  };
  const half = (groundAt(x, z) + building.eaves) / 2;
  const sides = [[x, south + OUTSIDE, 0], [east + OUTSIDE, z, Math.PI / 2], [x, north - OUTSIDE, Math.PI], [west - OUTSIDE, z, -Math.PI / 2]];
  return sides.filter(([fromX, fromZ]) => !isWalled(fromX, fromZ)).some(([fromX, fromZ, heading]) => enters({ x: fromX, z: fromZ }, half, { forward: 1, heading })) || enters({ x, z }, building.eaves + HIGH_ABOVE, { up: -1 });
}

const CHEST = 1.15;
const BESIDE_CROWN = 6;
const DEEP_IN_LEAVES = 0.8;
const CROWN_TICKS = 90;
const RING = 10;

function ringsOf({ x, z, corners }) {
  const all = corners();
  return Array.from({ length: all.length / RING }, (_, ring) => all.slice(ring * RING, (ring + 1) * RING)).map((ring) => ({
    y: ring.reduce((sum, [, y]) => sum + y, 0) / RING, wide: Math.min(...ring.map(([cornerX, , cornerZ]) => Math.hypot(cornerX - x, cornerZ - z))),
  }));
}

export function crownWidthAt(crown, height) {
  const rings = ringsOf(crown);
  const above = rings.findIndex(({ y }) => y >= height);
  if (above <= 0) return 0;
  const [low, high] = [rings[above - 1], rings[above]];
  return low.wide + ((high.wide - low.wide) * (height - low.y)) / (high.y - low.y);
}

export function fliesThroughCrown(flyer, { crown, groundAt, turn }) {
  const rings = ringsOf(crown);
  const middle = rings[0].y + (rings.at(-1).y - rings[0].y) * 0.4;
  const out = crown.radius + BESIDE_CROWN;
  const start = { x: crown.x + Math.sin(turn) * out, z: crown.z + Math.cos(turn) * out };
  const still = { forward: 0, right: 0, up: 0, heading: turn, pitch: 0, isRunning: false, seconds: TICK };
  flyer.goTo(start);
  const feet = Math.max(groundAt(start.x, start.z) + 0.5, middle - CHEST);
  for (const _ of ticks(6)) if (flyer.spot().y < feet) flyer.step({ ...still, up: 1 });
  if (Math.abs(flyer.spot().y - feet) > 1.5 || apart(flyer.spot(), start) > 1.5) return undefined;
  return Array.from({ length: CROWN_TICKS }).some(() => {
    const here = flyer.step({ ...still, forward: 1, isRunning: true });
    return apart(here, crown) < crownWidthAt(crown, here.y + CHEST) * DEEP_IN_LEAVES;
  });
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
  for (const _ of ticks(SETTLES_SECONDS)) here = body.step(STILL);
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

const cellOf = ({ x, y, z }) => `${Math.round(x / SEARCH.cell)},${Math.round(y / 2)},${Math.round(z / SEARCH.cell)}`;

function alongStretch({ from, to }, { x, z }) {
  const [east, south] = [to[0] - from[0], to[1] - from[1]];
  const long = Math.hypot(east, south) || 1;
  const along = ((x - from[0]) * east + (z - from[1]) * south) / long;
  return { along, aside: Math.abs((x - from[0]) * south - (z - from[1]) * east) / long, long };
}

function wayAround(body, blockedAt, stretch) {
  const target = { x: stretch.to[0], z: stretch.to[1] };
  const reached = alongStretch(stretch, blockedAt).along;
  const isPast = (spot) => {
    const { along, aside, long } = alongStretch(stretch, spot);
    return apart(spot, target) < ARRIVED || (aside < BACK_ON_WALK && along > reached + PAST && along < long);
  };
  const seen = new Set([cellOf(blockedAt)]);
  const open = [blockedAt];
  while (open.length > 0 && seen.size < SEARCH.most) {
    const nearest = open.reduce((best, spot, index) => (apart(spot, target) < apart(open[best], target) ? index : best), 0);
    const [here] = open.splice(nearest, 1);
    for (let turn = 0; turn < SEARCH.turns; turn++) {
      let next = body.place(here);
      for (const _ of ticks(SEARCH.seconds)) next = body.step({ ...STILL, forward: 1, heading: (turn * 2 * Math.PI) / SEARCH.turns });
      if (isPast(next)) return next;
      if (seen.has(cellOf(next)) || apart(next, blockedAt) > SEARCH.reach) continue;
      seen.add(cellOf(next));
      open.push(next);
    }
  }
  return undefined;
}

function walkOn(body, from, target) {
  let here = body.place(from);
  let nearest = apart(here, target);
  let since = 0;
  while (nearest > ARRIVED && since <= PATIENCE) {
    here = body.step({ ...STILL, forward: 1, isRunning: since < GETS_OFF_AFTER, heading: headingTo(here, target) });
    const left = apart(here, target);
    since = left < nearest - PROGRESS ? 0 : since + TICK;
    if (since === 0 || left < ARRIVED) nearest = left;
  }
  return { here, hasArrived: nearest <= ARRIVED };
}

export function followStretch(body, stretch) {
  const target = { x: stretch.to[0], z: stretch.to[1] };
  let from = { x: stretch.from[0], z: stretch.from[1] };
  for (let detour = 0; detour < MOST_DETOURS; detour++) {
    const { here, hasArrived } = walkOn(body, from, target);
    if (hasArrived) return undefined;
    from = wayAround(body, here, stretch);
    if (from === undefined || apart(from, target) < ARRIVED) return from === undefined ? { x: here.x, z: here.z } : undefined;
  }
  return { x: from.x, z: from.z };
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

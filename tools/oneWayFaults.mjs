import { TICK } from "./physicsFaults.mjs";

export const ONE_WAY = "free in one direction only";
export const BUILDING_DECK = "deck of a building";
export const TERRACE_EDGE = "edge of a terrace with another way up";
const TRIED = new Set(["footway", "path", "steps", "pedestrian", "cycleway", "service"]);
const STRIDE = 0.1;
const EDGE = { strides: 3, rise: 0.2 };
const RUN_UP = 25;
const STILL_PAST_EDGE = RUN_UP / 2;
const SHORTEST = 6;
const GATHERED = 8;
const EYE_REACH = 1.4;
const ONTO = 0.5;
const PAST_DECK = 4;
const WELL_ON_DECK = 3;
const SHOULDER = 0.35;
const LANES = [0, -0.5, 0.5, -1, 1];
const PUSHED_ASIDE = 0.05;
const REACHED = 0.35;
const BODY_WIDTH = 0.6;
const SAME_FLOOR = 1;
const PATIENCE = 1.5;
const PROGRESS = 0.05;
const SEARCH = { cell: 0.8, floor: 0.3, turns: 8, ticks: 32, most: 3000, reach: 45, climb: 2 };
const TERRACE = 0.75;
const FOOT_LIFTS = 0.35;
const STILL = { forward: 0, right: 0, heading: 0, isRunning: false, isJumping: false, seconds: TICK };
const LOOKS_AHEAD = 7;
const FAR_AWAY = 200;
const COMPASS = ["north", "northeast", "east", "southeast", "south", "southwest", "west", "northwest"];

const apart = (from, to) => Math.hypot(from.x - to.x, from.z - to.z);

export function bothWays({ lines, decks }) {
  const mapped = lines.filter(({ kind, tunnel }) => TRIED.has(kind) && !tunnel).map(({ kind, width, points }) => ({ what: kind, width, points: points.map(([x, z]) => ({ x, z })) }));
  const built = decks.filter(({ kind, isBed, points }) => isBed !== true && kind !== "rail" && points.length > 1).map(({ width, points }) => ({ what: BUILDING_DECK, width, isDeck: true, startY: points[0].y, points: [beyond(points[1], points[0]), ...points, beyond(points.at(-2), points.at(-1))], leadIn: PAST_DECK }));
  return [...mapped, ...built];
}

function beyond(inner, end) {
  const long = apart(inner, end) || 1;
  return { x: end.x + ((end.x - inner.x) / long) * PAST_DECK, z: end.z + ((end.z - inner.z) / long) * PAST_DECK };
}

function stridesOf(points) {
  return points.slice(1).flatMap((to, index) => {
    const from = points[index];
    const long = apart(from, to);
    if (long === 0) return [];
    const count = Math.max(1, Math.round(long / STRIDE));
    const aside = { x: -(to.z - from.z) / long, z: (to.x - from.x) / long };
    return Array.from({ length: count }, (_, step) => ({ x: from.x + ((to.x - from.x) * (step + 1)) / count, z: from.z + ((to.z - from.z) * (step + 1)) / count, aside }));
  });
}

function surfaceFrom(body, { x, z }, feet) {
  const from = feet + EYE_REACH;
  const y = body.surfaceUnder({ x, y: from, z });
  return y >= from ? feet : y;
}

function withFeet(body, strides, { startY, startAt }) {
  let gathered;
  const footed = Array(strides.length);
  const follow = (order) => {
    let feet = startY;
    for (const index of order) {
      const spot = strides[index];
      if (gathered === undefined || apart(gathered, spot) > GATHERED) gathered = body.place({ ...spot, y: feet });
      feet = surfaceFrom(body, spot, feet);
      footed[index] = { ...spot, y: feet };
    }
  };
  follow(strides.map((_, index) => index).filter((index) => index >= startAt));
  follow(strides.map((_, index) => index).filter((index) => index < startAt).reverse());
  return footed;
}

function floorsOf(world, { points, startY, leadIn = 0 }) {
  const strides = stridesOf(points);
  const startAt = Math.min(Math.floor(strides.length / 2), Math.round(leadIn / STRIDE) + (leadIn > 0 ? WELL_ON_DECK : 0));
  if (strides.length === 0) return [];
  if (startY !== undefined) return [withFeet(world.body, strides, { startY, startAt })];
  const [first, low] = [strides[0], world.groundAt(strides[0].x, strides[0].z)];
  const top = world.body.place({ x: first.x, z: first.z }).y;
  return (top - low > SAME_FLOOR ? [low, top] : [top]).map((from) => withFeet(world.body, strides, { startY: from, startAt }));
}

function piecesOf(feet) {
  return feet.reduce((pieces, { y }, index) => {
    const next = feet[Math.min(feet.length - 1, index + EDGE.strides)];
    if (Math.abs(next.y - y) <= EDGE.rise) return pieces;
    const [from, to] = [Math.max(0, index - RUN_UP), Math.min(feet.length - 1, index + EDGE.strides + RUN_UP)];
    const last = pieces.at(-1);
    return last !== undefined && from <= last.to ? [...pieces.slice(0, -1), { from: last.from, to }] : [...pieces, { from, to }];
  }, []).map(({ from, to }) => feet.slice(from, to + 1));
}

function outdoorPartsOf(piece, isWalledAt) {
  return piece.reduce((parts, spot) => (isWalledAt(spot) ? [...parts, []] : [...parts.slice(0, -1), [...parts.at(-1), spot]]), [[]]).filter((part) => part.length > SHORTEST);
}

function untilWalls(feet, { leadIn = 0 }, isWalledAt) {
  const led = Math.round(leadIn / STRIDE);
  if (led === 0) return feet;
  const [first, last] = [feet.findLastIndex((spot, index) => index < led && isWalledAt(spot)), feet.findIndex((spot, index) => index >= feet.length - led && isWalledAt(spot))];
  return feet.slice(first + 1, last < 0 ? feet.length : last);
}

const startOn = (body, { x, y, z }) => ({ x, y: body.surfaceUnder({ x, y: y + ONTO, z }), z });
const isInside = (body, { x, y, z }) => body.surfaceUnder({ x, y: y + ONTO, z }) >= y + ONTO;
const canStand = (body, spot) => !isInside(body, spot) && apart(body.place(startOn(body, spot)), spot) < PUSHED_ASIDE;

function betweenWalls(body, lane) {
  const [first, last] = [lane.findIndex((spot) => canStand(body, spot)), lane.findLastIndex((spot) => canStand(body, spot))];
  return { spots: first < 0 ? [] : lane.slice(first, last + 1), cut: Math.max(first, lane.length - 1 - last) };
}

const isBesideEnd = (here, reached, spots) => reached > spots.length - 1 - (2 * BODY_WIDTH) / STRIDE && apart(here, spots.at(-1)) < BODY_WIDTH && Math.abs(here.y - spots.at(-1).y) < FOOT_LIFTS;

function walkAlong(body, spots) {
  let here = body.place(startOn(body, spots[0]));
  let [reached, nearest, since] = [0, Number.POSITIVE_INFINITY, 0];
  while (since <= PATIENCE) {
    while (reached < spots.length - 1 && apart(here, spots[reached]) < REACHED) [reached, nearest] = [reached + 1, Number.POSITIVE_INFINITY];
    const target = spots[reached];
    const left = apart(here, target);
    if (reached === spots.length - 1 && left < REACHED) return { hasArrived: Math.abs(here.y - target.y) < SAME_FLOOR, reached, here, spots };
    if (isBesideEnd(here, reached, spots)) return { hasArrived: true, reached, here, spots };
    since = left < nearest - PROGRESS ? 0 : since + TICK;
    if (since === 0) nearest = left;
    here = body.step({ ...STILL, forward: 1, heading: Math.atan2(here.x - target.x, here.z - target.z) });
  }
  return { hasArrived: false, reached, here, spots };
}

function farthest(body, lanes) {
  let best;
  for (const spots of lanes) {
    const walked = walkAlong(body, spots);
    if (walked.hasArrived) return walked;
    if (best === undefined || walked.reached > best.reached) best = walked;
  }
  return best;
}

const cellOf = ({ x, y, z }) => `${Math.round(x / SEARCH.cell)},${Math.round(y / SEARCH.floor)},${Math.round(z / SEARCH.cell)}`;

function hasAnotherWay(body, from, target) {
  const far = (spot) => apart(spot, target) + Math.abs(spot.y - target.y) * SEARCH.climb;
  const seen = new Set([cellOf(from)]);
  const open = [from];
  while (open.length > 0 && seen.size < SEARCH.most) {
    const nearest = open.reduce((best, spot, index) => (far(spot) < far(open[best]) ? index : best), 0);
    const [here] = open.splice(nearest, 1);
    for (let turn = 0; turn < SEARCH.turns; turn++) {
      let next = body.place(here);
      for (let tick = 0; tick < SEARCH.ticks; tick++) next = body.step({ ...STILL, forward: 1, heading: (turn * 2 * Math.PI) / SEARCH.turns });
      if (apart(next, target) < SEARCH.cell && Math.abs(next.y - target.y) < ONTO) return true;
      if (seen.has(cellOf(next)) || apart(next, from) > SEARCH.reach) continue;
      seen.add(cellOf(next));
      open.push(next);
    }
  }
  return false;
}

const compassOf = (from, to) => COMPASS[Math.round(((Math.atan2(to.x - from.x, from.z - to.z) * 4) / Math.PI + 8)) % 8];

function stepBefore(body, { here, reached, spots }) {
  const target = spots[Math.min(spots.length - 1, reached + LOOKS_AHEAD)];
  const long = apart(here, target) || 1;
  const ahead = Array.from({ length: LOOKS_AHEAD + 1 }, (_, step) => step * STRIDE).reduce((feet, meters) => [...feet, surfaceFrom(body, { x: here.x + ((target.x - here.x) / long) * meters, z: here.z + ((target.z - here.z) / long) * meters }, feet.at(-1) ?? here.y)], []);
  const route = spots.slice(reached, reached + LOOKS_AHEAD).map(({ y }) => y);
  const lip = Math.max(steepestIn(ahead), steepestIn(route));
  return lip > FOOT_LIFTS ? lip : Math.max(lip, Math.max(...ahead, ...route) - here.y);
}

const steepestIn = (heights) => Math.max(0, ...heights.slice(1).map((y, index) => y - heights[index]));

function faultOn(body, { what, width, isDeck = false }, spots) {
  const cleared = LANES.filter((lane) => lane === 0 || Math.abs(lane) <= width / 2 - SHOULDER)
    .map((lane) => spots.map(({ x, y, z, aside }) => ({ x: x + aside.x * lane, y, z: z + aside.z * lane })))
    .map((lane) => betweenWalls(body, lane)).filter(({ spots: open }) => open.length > SHORTEST);
  if (cleared.length === 0) return [];
  const past = cleared.filter(({ cut }) => cut <= STILL_PAST_EDGE);
  const lanes = (past.length > 0 ? past : cleared).map(({ spots: open }) => open);
  for (const spot of [{ x: spots[0].x + FAR_AWAY, z: spots[0].z }, spots[0]]) body.place(spot);
  const [there, back] = [farthest(body, lanes), farthest(body, lanes.map((lane) => lane.toReversed()))];
  if (there.hasArrived === back.hasArrived) return [];
  const stopped = there.hasArrived ? back : there;
  const heading = ({ spots: walked, reached }) => compassOf(walked[Math.max(0, Math.min(reached, walked.length - 1) - RUN_UP)], walked[Math.min(walked.length - 1, reached + EDGE.strides)]);
  const opposite = COMPASS[(COMPASS.indexOf(heading(stopped)) + 4) % 8];
  const step = stepBefore(body, stopped);
  const isTerraceEdge = isDeck && step > TERRACE && hasAnotherWay(body, stopped.here, stopped.spots.at(-1));
  return [{ x: stopped.here.x, z: stopped.here.z, kind: isTerraceEdge ? TERRACE_EDGE : ONE_WAY, detail: `${what}, walking ${heading(stopped)} stops before ${step.toFixed(2)} m up, walking ${opposite} is free` }];
}

const faultsIn = (found) => found.filter(({ kind }) => kind === ONE_WAY).length;

export function oneWayFaults({ body, groundAt, isWalledAt = () => false, waterLevel = Number.NEGATIVE_INFINITY }, routes) {
  const isClosedAt = (spot) => spot.y < waterLevel || isWalledAt(spot);
  return routes.flatMap((route) => floorsOf({ body, groundAt }, route)
    .map((feet) => piecesOf(untilWalls(feet, route, isClosedAt)).flatMap((piece) => outdoorPartsOf(piece, isClosedAt)).flatMap((spots) => faultOn(body, route, spots)))
    .reduce((fewest, faults) => (fewest === undefined || faultsIn(faults) < faultsIn(fewest) ? faults : fewest), undefined) ?? []);
}

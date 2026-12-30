export const TICK = 1 / 60;
const ARRIVED = 0.5;
const LEVEL = 0.35;
const ON_THE_SPOT = 0.1;
const SLOWEST = 0.6;
const PATIENCE = 4;
const PUSH_SECONDS = 4;
const CAME_THROUGH = 0.4;
const FEWEST_WAYS = 1;

const apart = (from, to) => Math.hypot(to.x - from.x, to.z - from.z);
export const headingTo = (from, to) => Math.atan2(from.x - to.x, from.z - to.z);
const towards = (from, to) => ({ forward: 1, right: 0, heading: headingTo(from, to), isRunning: false, isJumping: false, seconds: TICK });
const shown = ({ x, y, z }) => [x, y, z].map((value) => value.toFixed(1)).join(",");

const isLevel = (here, stop) => Math.abs(here.y - stop.y) <= LEVEL;
const hasReached = (here, stop) => apart(here, stop) <= (isLevel(here, stop) ? ARRIVED : ON_THE_SPOT);

export function walkWay(body, path) {
  const [start, ...stops] = path;
  let here = body.place(start);
  for (const [index, stop] of stops.entries()) {
    const ticks = (apart(here, stop) / SLOWEST + PATIENCE) / TICK;
    for (let tick = 0; tick < ticks && !hasReached(here, stop); tick++) here = body.step(towards(here, stop));
    if (apart(here, stop) > ARRIVED) return { stop: index + 1, here, why: "stopped" };
    if (!isLevel(here, stop)) return { stop: index + 1, here, why: "level" };
  }
  return undefined;
}

export function comesThrough(body, { from, to }) {
  let here = body.place(from);
  for (let tick = 0; tick < PUSH_SECONDS / TICK; tick++) here = body.step(towards(here, to));
  const long = apart(from, to);
  const along = ((here.x - from.x) * (to.x - from.x) + (here.z - from.z) * (to.z - from.z)) / long;
  return along > long - CAME_THROUGH;
}

export function interiorFaults(body, interiors) {
  return interiors.flatMap(({ building, ways = [], closed = [] }) => [
    ...(ways.length < FEWEST_WAYS ? [`${building} has no way in to walk`] : []),
    ...[...ways, ...closed].filter(({ evidence }) => !evidence).map(({ name }) => `${building}, ${name}: no evidence given`),
    ...ways.flatMap(({ name, path }) => [...haltOn(body, `${building}, ${name}`, path), ...haltOn(body, `${building}, ${name}, on the way back`, path.toReversed())]),
    ...closed.filter((wall) => comesThrough(body, wall)).map(({ name }) => `${building}, ${name}: one walks right through the wall`),
  ]);
}

function haltOn(body, way, path) {
  const halt = walkWay(body, path);
  if (halt === undefined) return [];
  const stop = path[halt.stop];
  return [halt.why === "level" ? `${way}: stands at ${shown(halt.here)}, the floor there is ${stop.y}` : `${way}: gets no further than ${shown(halt.here)} on the way to ${shown(stop)}`];
}

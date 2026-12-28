import { feelFaults, keysFrom, LIMITS, strayFaults, TICK, wheelFaults } from "./motionFaults.mjs";
import { openCampus } from "./physicsCampus.mjs";

const [schoolId, wanted] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm motion <school> [walks]");
const WALKS = Number(wanted ?? 300);
const PRESSES = 12;
const SHOWN = 30;
const UNDER_EAVES = 1;
const ON_THE_BOARD = 0.95;
const FELT_FROM_ABOVE = 0.4;
const STILL = { forward: 0, right: 0, up: 0, pitch: 0, heading: 0, isRunning: false, isJumping: false, transforms: false, seconds: TICK };

const { map, createMovement, wheelsOf, body, terrain, isWithin, isWalled, isWalledAt, isInside, close } = await openCampus(schoolId);
const starts = map.places.filter((place) => isInside(place) && !isWalled(place.x, place.z) && terrain.heightAt(place.x, place.z) > map.waterLevel);
const OPEN_BELOW = ["canopy", "skywalk", "shelter"];
const boxes = map.buildings.filter(({ type }) => !OPEN_BELOW.includes(type)).map((building) => ({ building, west: Math.min(...building.ring.map(([x]) => x)), east: Math.max(...building.ring.map(([x]) => x)), north: Math.min(...building.ring.map(([, z]) => z)), south: Math.max(...building.ring.map(([, z]) => z)) }));
const buildingAt = ({ x, y, z }) => boxes.find(({ building, west, east, north, south }) => x > west && x < east && z > north && z < south && y < building.eaves - UNDER_EAVES && isWalledAt({ x, y, z }) && isWithin(building, { x, y, z }))?.building;

function seeded(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

const groundUnder = (x, z, y) => body.surfaceUnder({ x, y, z });
function wheelsInGround(follow, spot, heading) {
  const stance = follow({ motion: { ...body.movement(), ...body.footing() }, spot, heading, seconds: TICK });
  if (stance.riding < ON_THE_BOARD) return [];
  return wheelFaults(wheelsOf(stance), { spot, groundUnder: (x, z) => groundUnder(x, z, spot.y + FELT_FROM_ABOVE) });
}

function wander(seed) {
  const follow = createMovement(groundUnder);
  const random = seeded(seed * 7919 + 1);
  const start = starts[seed % starts.length];
  let before = { ...body.place(start), way: "foot" };
  let within = buildingAt(before);
  const seen = [];
  const ways = new Set();
  for (let press = 0; press < PRESSES; press++) {
    const { ticks, transforms, isJumping, ...keys } = keysFrom(random);
    for (let tick = 0; tick < ticks; tick++) {
      const asked = transforms && tick === 0;
      const after = { ...body.step({ ...STILL, ...keys, isJumping: isJumping && tick === 0, transforms: asked }), way: body.movement().way };
      if (!isInside(after)) return { seen, ways };
      const now = buildingAt(after);
      ways.add(`${before.way} to ${after.way}`);
      for (const what of [...wheelsInGround(follow, after, keys.heading), ...strayFaults(before, after, { asked, ground: terrain.heightAt(after.x, after.z), isInBuilding: now !== undefined, wasInBuilding: within !== undefined })]) seen.push({ what, seed, x: after.x, y: after.y, z: after.z, way: after.way, beside: now?.name ?? "" });
      [before, within] = [after, now];
    }
  }
  return { seen, ways };
}

const speedOf = () => Math.hypot(body.movement().velocity.x, body.movement().velocity.z);
function feel() {
  const flat = starts[0];
  const hold = (seconds, keys) => { let here; for (let tick = 0; tick < seconds / TICK; tick++) here = body.step({ ...STILL, ...keys }); return here; };
  const headings = [0, 1, 2, 3, 4, 5].map((turn) => {
    body.place(flat);
    hold(0.3, {});
    const keys = { forward: 1, isRunning: true, heading: turn };
    hold(LIMITS.boardWithin, keys);
    const boardAfter = speedOf();
    const from = hold(3, keys);
    const boardTop = speedOf();
    const to = hold(5, { forward: -1, isRunning: true, heading: turn });
    return { boardAfter, boardTop, stop: Math.hypot(to.x - from.x, to.z - from.z) };
  });
  const best = headings.reduce((one, other) => (other.boardTop > one.boardTop ? other : one));
  const ground = body.place(flat).y;
  hold(0.3, {});
  let jump = 0;
  for (let tick = 0; tick < 40; tick++) jump = Math.max(jump, body.step({ ...STILL, up: 1, isJumping: tick === 0 }).y - ground);
  body.place(flat);
  body.step({ ...STILL, transforms: true });
  hold(4, { up: 1 });
  hold(9, { forward: 1, isRunning: true, pitch: 0.3 });
  return { ...best, jump, hawk: Math.hypot(speedOf(), body.movement().velocity.y) };
}

const walks = Array.from({ length: WALKS }, (_, seed) => wander(seed));
const felt = feel();
await close();
const say = (text) => process.stdout.write(`${text}\n`);
const strays = walks.flatMap(({ seen }) => seen.slice(0, 1));
const changes = [...new Set(walks.flatMap(({ ways }) => [...ways]))].filter((change) => new Set(change.split(" to ")).size > 1).toSorted();
say(`${WALKS} walks of ${PRESSES} random key presses; changes seen: ${changes.join(", ")}`);
say(`board ${felt.boardAfter.toFixed(1)} m/s after ${LIMITS.boardWithin} s, at most ${felt.boardTop.toFixed(1)}, stops in ${felt.stop.toFixed(1)} m; jump ${felt.jump.toFixed(2)} m; hawk ${felt.hawk.toFixed(1)} m/s`);
const faults = [...feelFaults(felt), ...strays.map(({ what, seed, x, y, z, way, beside }) => `${what} at ${x.toFixed(1)},${z.toFixed(1)}, ${y.toFixed(1)} m high, ${way} (walk ${seed}${beside && `, ${beside}`})`)];
for (const fault of faults.slice(0, SHOWN)) say(`  FAULT ${fault}`);
if (faults.length > SHOWN) say(`  and ${faults.length - SHOWN} more`);
say(faults.length > 0 ? "NOT PASSED" : "PASSED");
process.exitCode = faults.length > 0 ? 1 : 0;

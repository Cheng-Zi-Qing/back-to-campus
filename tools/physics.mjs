import { readSchool, startLoader } from "./craftedParts.mjs";
import { followStretch, measureFall, measureJump, measurePace, physicsFaults, pushAgainst, TICK, walkInto } from "./physicsFaults.mjs";
import { stretchesTo, walksFrom } from "./walkRoutes.mjs";

const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm physics <school>");
const TREES = 240;
const SLOPES = 120;
const TOO_STEEP = Math.tan((55 * Math.PI) / 180);
const LOW_EDGE = 0.5;
const HIGH_EDGE = 1.4;
const SHOWN = 15;
const BESIDE_DECK = 1.2;

const server = await startLoader();
const load = (path) => server.ssrLoadModule(`/src/${path}.ts`);
const { loadLandmarks } = await load("app/schoolLandmarks");
const { destinationsOf } = await load("app/destinations");
const { openCampusWalk } = await load("walk/openCampusWalk");
const { isInsideRing } = await load("world/rings");
const { map, terrain: heights } = readSchool(schoolId);
const crafted = await loadLandmarks(schoolId);
const { body, terrain, decks, posts, walls } = await openCampusWalk(map, { heights, crafted });
const area = map.areaMeters;
const evenly = (all, count) => all.filter((_, index) => index % Math.max(1, Math.floor(all.length / count)) === 0).slice(0, count);
const isInside = ({ x, z }) => x > area.west + 5 && x < area.east - 5 && z > area.north + 5 && z < area.south - 5;
const isDry = ({ x, z }) => terrain.heightAt(x, z) > map.waterLevel + 0.3;
const isOpen = ({ x, z }) => isInside({ x, z }) && isDry({ x, z }) && !walls.some((ring) => isInsideRing(ring, x, z));

function push(what, spots) {
  const seen = spots.filter(isOpen).map((spot) => {
    for (const turn of [0, 1.57, 3.14, 4.71]) {
      const passed = pushAgainst(body, { ...spot, turn });
      if (passed !== undefined) return passed;
    }
    return undefined;
  }).filter((passed) => passed !== undefined);
  return { what, tried: seen.length, through: seen.filter(Boolean).length };
}

function edgesOfDecks() {
  const edges = decks.flatMap(({ points, width }) => points.slice(1).map((to, index) => {
    const from = points[index];
    const long = Math.hypot(to.x - from.x, to.z - from.z) || 1;
    const [x, z] = [(from.x + to.x) / 2, (from.z + to.z) / 2];
    const [outX, outZ] = [-(to.z - from.z) / long, (to.x - from.x) / long];
    const reach = width / 2 + BESIDE_DECK;
    return { from: { x: x + outX * reach, z: z + outZ * reach }, to: { x, z }, top: (from.y + to.y) / 2 };
  }));
  return edges.filter(({ from, top }) => {
    const rise = top - terrain.heightAt(from.x, from.z);
    return isOpen(from) && rise > LOW_EDGE && rise < HIGH_EDGE;
  });
}

function steepSlopes() {
  const found = [];
  for (let x = Math.ceil(area.west) + 6; x < area.east - 6; x += 3) {
    for (let z = Math.ceil(area.north) + 6; z < area.south - 6; z += 3) {
      const [east, south] = [(terrain.heightAt(x + 1, z) - terrain.heightAt(x - 1, z)) / 2, (terrain.heightAt(x, z + 1) - terrain.heightAt(x, z - 1)) / 2];
      const steep = Math.hypot(east, south);
      if (steep > TOO_STEEP) found.push({ from: { x: x - (east / steep) * 3, z: z - (south / steep) * 3 }, to: { x: x + (east / steep) * 2, z: z + (south / steep) * 2 } });
    }
  }
  return found.filter(({ from, to }) => isOpen(from) && isOpen(to));
}

const start = crafted.start ?? map.places[0] ?? { x: 0, z: 0 };
const flat = { x: map.places[0]?.x ?? 0, z: map.places[0]?.z ?? 0 };
const say = (text) => process.stdout.write(`${text}\n`);

const pushes = [
  push("trees", evenly(posts.filter(({ what }) => what === "tree"), TREES)),
  push("lamps", posts.filter(({ what }) => what === "lamp")),
];
for (const { what, tried, through } of pushes) say(`${what}: pushed against ${tried}, went through ${through}`);
const [pace, jump, fall] = [measurePace(body, flat), measureJump(body, flat), measureFall(body, flat)];
say(`walks ${pace.speed.toFixed(2)} m/s, stops after ${pace.stop.toFixed(2)} m, jumps ${jump.rise.toFixed(2)} m, falls 3 m in ${fall.toFixed(2)} s`);
const ledgeWalks = evenly(edgesOfDecks(), SLOPES).map((edge) => ({ ...edge, ...walkInto(body, edge) }));
const lifted = ledgeWalks.filter(({ jump: up }) => up > 0.36);
say(`edges 0.5 to 1.4 m high: ${ledgeWalks.length}, lifted onto ${lifted.length}`);
const hillWalks = evenly(steepSlopes(), SLOPES).map((hill) => ({ ...hill, ...walkInto(body, hill) }));
const climbed = hillWalks.filter(({ climbed: up }) => up > 1.5);
say(`slopes over 55 degrees: ${hillWalks.length}, walked up ${climbed.length}`);

const targets = destinationsOf(map.places, map.buildings).filter(({ middle }) => isInside(middle)).map(({ name, middle }) => ({ name, spot: [middle.x, middle.z] }));
const { stretches, cutOff } = stretchesTo(targets, walksFrom([start.x, start.z], map.lines));
const began = performance.now();
let steps = 0;
const counted = { place: body.place, step: (input) => { steps += 1; return body.step(input); } };
const stuck = stretches.map((stretch) => followStretch(counted, stretch)).filter(Boolean);
const stepMs = (performance.now() - began) / Math.max(1, steps);
say(`${targets.length} places, ${stretches.length} stretches of walk, ${Math.round(steps * TICK / 60)} minutes on foot: stuck ${stuck.length} times, ${stepMs.toFixed(3)} ms a tick`);
for (const { x, z } of stuck.slice(0, SHOWN)) say(`  stuck at ${x.toFixed(1)},${z.toFixed(1)}`);
if (cutOff.length > 0) say(`no walk on the map leads to ${cutOff.join(", ")}`);
await server.close();

const faults = physicsFaults({ pushes, pace, jump, fall, ledges: { tried: ledgeWalks.length, jumped: lifted.length }, hills: { tried: hillWalks.length, climbed: climbed.length }, stuck, stepMs });
for (const fault of faults) say(`  FAULT ${fault}`);
say(faults.length > 0 ? "NOT PASSED" : "PASSED");
if (faults.length > 0) process.exitCode = 1;

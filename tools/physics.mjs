import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { openCampus } from "./physicsCampus.mjs";
import { fliesInto, fliesThroughCrown, measureFall, measureJump, measurePace, physicsFaults, pushAgainst, sinksInto, TICK, walkInto } from "./physicsFaults.mjs";

const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm physics <school>");
const TREES = 240;
const SLOPES = 120;
const BUILDINGS = 300;
const CROWNS = 300;
const TREADS = 400;
const LOWEST_FLOWN_AT = 3;
const TOO_STEEP = Math.tan((55 * Math.PI) / 180);
const LOW_EDGE = 0.5;
const HIGH_EDGE = 1.4;
const SHOWN = 40;
const WALKERS = 4;
const WALKER = fileURLToPath(new URL("./physicsWalker.mjs", import.meta.url));
const BESIDE_DECK = 1.2;
const BARE = 0.25;

const walkers = Promise.all(Array.from({ length: WALKERS }, (_, part) => sendWalker(part)));
const { map, body, treads, terrain, decks, posts, crowns, isInside, isWalled, isWithin, flyer, routes, close } = await openCampus(schoolId);
const area = map.areaMeters;
const evenly = (all, count) => all.filter((_, index) => index % Math.max(1, Math.floor(all.length / count)) === 0).slice(0, count);
const isDry = ({ x, z }) => terrain.heightAt(x, z) > map.waterLevel + 0.3;
const isOpen = ({ x, z }) => isInside({ x, z }) && isDry({ x, z }) && !isWalled(x, z);

function sendWalker(part) {
  return new Promise((resolve, reject) => {
    const walker = fork(WALKER, [schoolId, String(part), String(WALKERS)]);
    let report;
    walker.on("message", (message) => { report = message; });
    walker.on("error", reject);
    walker.on("exit", (code) => (code === 0 && report !== undefined ? resolve(report) : reject(new Error(`physics.walkerFailed: part ${part} ended with ${code}`))));
  });
}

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

const isBare = ({ from, to }) => [0.3, 0.5, 0.7].every((share) => {
  const [x, z] = [from.x + (to.x - from.x) * share, from.z + (to.z - from.z) * share];
  return Math.abs(body.place({ x, z }).y - terrain.heightAt(x, z)) < BARE;
});

function steepSlopes() {
  const found = [];
  for (let x = Math.ceil(area.west) + 6; x < area.east - 6; x += 3) {
    for (let z = Math.ceil(area.north) + 6; z < area.south - 6; z += 3) {
      const [east, south] = [(terrain.heightAt(x + 1, z) - terrain.heightAt(x - 1, z)) / 2, (terrain.heightAt(x, z + 1) - terrain.heightAt(x, z - 1)) / 2];
      const steep = Math.hypot(east, south);
      if (steep > TOO_STEEP) found.push({ from: { x: x - (east / steep) * 3, z: z - (south / steep) * 3 }, to: { x: x + (east / steep) * 2, z: z + (south / steep) * 2 } });
    }
  }
  return found.filter(({ from, to }) => isOpen(from) && isOpen(to)).filter(isBare);
}

const flat = { x: map.places[0]?.x ?? 0, z: map.places[0]?.z ?? 0 };
const say = (text) => process.stdout.write(`${text}\n`);

const pushes = [
  push("trees", evenly(posts.filter(({ what }) => what === "tree"), TREES)),
  push("lamps", posts.filter(({ what }) => what === "lamp")),
];
const flownAt = evenly(map.buildings.filter(({ type, eaves, ring }) => type === "campus" || (type !== "skywalk" && type !== "canopy" && type !== "shelter" && eaves - terrain.heightAt(...ring[0]) > LOWEST_FLOWN_AT)), BUILDINGS);
const flownInto = flownAt.filter((building) => fliesInto(flyer, { building, isWithin, isWalled, groundAt: terrain.heightAt }));
say(`buildings: flown against ${flownAt.length} from four sides and from above, came into ${flownInto.length}`);
for (const { name, id } of flownInto.slice(0, SHOWN)) say(`  flown into ${name ?? id}`);
const flownAtCrowns = evenly(crowns.filter(isOpen), CROWNS).map((crown) => fliesThroughCrown(flyer, { crown, groundAt: terrain.heightAt, turn: 0 }) ?? fliesThroughCrown(flyer, { crown, groundAt: terrain.heightAt, turn: 2 })).filter((passed) => passed !== undefined);
pushes.push({ what: "crowns of trees, flying", tried: flownAtCrowns.length, through: flownAtCrowns.filter(Boolean).length });
const SIDES = [[0, 2], [2, 0], [0, -2], [-2, 0]];
const stepped = evenly(treads().filter(isOpen), TREADS).map((tread) => {
  const open = SIDES.map(([x, z], side) => ({ x: tread.x + x, z: tread.z + z, turn: (side * Math.PI) / 2 })).filter(({ x, z }) => !isWalled(x, z));
  return { tread, sunk: open.map(({ turn }) => sinksInto(body, tread, turn)).filter((passed) => passed !== undefined) };
}).filter(({ sunk }) => sunk.length > 0);
const sunkInto = stepped.filter(({ sunk }) => sunk.some(Boolean));
pushes.push({ what: "steps and platforms", tried: stepped.length, through: sunkInto.length });
for (const { what, tried, through } of pushes) say(`${what}: pushed against ${tried}, went through ${through}`);
for (const { tread: { x, y, z } } of sunkInto.slice(0, SHOWN)) say(`  sank into a step at ${x.toFixed(1)},${z.toFixed(1)}, ${y.toFixed(1)} high`);
const [pace, jump, fall] = [measurePace(body, flat), measureJump(body, flat), measureFall(body, flat)];
say(`walks ${pace.speed.toFixed(2)} m/s, stops after ${pace.stop.toFixed(2)} m, jumps ${jump.rise.toFixed(2)} m, falls 3 m in ${fall.toFixed(2)} s`);
const ledgeWalks = evenly(edgesOfDecks(), SLOPES).map((edge) => ({ ...edge, ...walkInto(body, edge) }));
const lifted = ledgeWalks.filter(({ jump: up }) => up > 0.36);
say(`edges 0.5 to 1.4 m high: ${ledgeWalks.length}, lifted onto ${lifted.length}`);
const hillWalks = evenly(steepSlopes(), SLOPES).map((hill) => ({ ...hill, ...walkInto(body, hill) }));
const climbed = hillWalks.filter(({ climbed: up }) => up > 1.5);
say(`slopes over 55 degrees: ${hillWalks.length}, walked up ${climbed.length}`);

const { targets, cutOff, outdoors } = routes();
await close();
const reports = await walkers;
const total = (key) => reports.reduce((sum, report) => sum + report[key], 0);
const halted = reports.flatMap((report) => report.stuck);
const stuck = halted.filter(({ through }) => through === undefined);
const stepMs = total("spent") / Math.max(1, total("steps"));
say(`${targets.length} places, ${outdoors.length} stretches of walk outdoors, ${Math.round(total("steps") * TICK / 60)} minutes on foot: stuck ${stuck.length} times, ${stepMs.toFixed(3)} ms a tick`);
for (const { x, z, to, beside } of stuck.slice(0, SHOWN)) say(`  stuck at ${x.toFixed(1)},${z.toFixed(1)} on the way to ${to.map((at) => at.toFixed(1)).join(",")} (${beside})`);
for (const { x, z, through } of halted.filter(({ through }) => through !== undefined)) say(`the map draws a walk through ${through}, so one stops at ${x.toFixed(1)},${z.toFixed(1)}`);
if (cutOff.length > 0) say(`no walk on the map leads to ${cutOff.join(", ")}`);

const faults = physicsFaults({ pushes: [...pushes, { what: "buildings, flying", tried: flownAt.length, through: flownInto.length }], pace, jump, fall, ledges: { tried: ledgeWalks.length, jumped: lifted.length }, hills: { tried: hillWalks.length, climbed: climbed.length }, stuck, stepMs });
for (const fault of faults) say(`  FAULT ${fault}`);
say(faults.length > 0 ? "NOT PASSED" : "PASSED");
if (faults.length > 0) process.exitCode = 1;

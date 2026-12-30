import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { loadCrafted, readSchool, startLoader } from "./craftedParts.mjs";
import { piecesOf } from "./craftedPieces.mjs";
import { partIds } from "./placeArea.mjs";

const [schoolId, ...rest] = process.argv.slice(2);
const shotsAt = rest.findIndex((word) => word === "--shots");
const shotsFolder = shotsAt < 0 ? undefined : rest[shotsAt + 1];
const [wanted] = shotsAt < 0 ? rest : rest.slice(0, shotsAt);
if (!schoolId || (shotsAt >= 0 && (!shotsFolder || !wanted))) throw new Error('usage: pnpm building:check <school> ["<building or place id>" [--shots <folder outside the project>]]');
const BESIDE_DOOR = [0, -0.8, 0.8, -1.6, 1.6];
const OUTSIDE = 1;
const REACH = 3;
const SAME_DOOR = 1;
const VIEW = { near: 11, least: 16, share: 0.62 };

const { map, terrain } = readSchool(schoolId);
const { places } = JSON.parse(readFileSync(`schools/${schoolId}/places.json`, "utf8"));
const { unseenDoors = [] } = JSON.parse(readFileSync(`schools/${schoolId}/school.json`, "utf8"));
const placeOf = ({ id }) => places.find((place) => partIds(place).includes(id));
const isWanted = (building) => building.isLandmark && (building.name !== null || placeOf(building) !== undefined) && (wanted === undefined || [String(building.id), building.name, placeOf(building)?.id].includes(wanted));
const chosen = map.buildings.filter(isWanted);
if (chosen.length === 0) throw new Error(`no crafted building called ${wanted}`);

const server = await startLoader();
const load = (path) => server.ssrLoadModule(path);
const [checks, { createHeightGrid }, { createOpeningProbe }, { placeSigns }, { isInsideRing }] = await Promise.all(["/src/world/buildingChecks.ts", "/src/world/heightGrid.ts", "/src/architecture/openingProbe.ts", "/src/world/signs/placeSigns.ts", "/src/world/rings.ts"].map(load));
const { heightAt } = createHeightGrid(map.areaMeters, terrain);
const { built, walls, decks } = await loadCrafted(load, schoolId, heightAt);
const signOf = new Map(placeSigns(map).map((sign) => [sign.building, sign]));

const boundsOf = (points) => ({ west: Math.min(...points.map(([x]) => x)), east: Math.max(...points.map(([x]) => x)), north: Math.min(...points.map(([, z]) => z)), south: Math.max(...points.map(([, z]) => z)) });
const pieces = piecesOf(built);
for (const { geometry } of pieces) geometry.computeBoundingBox();

function partsAround(ring) {
  const { west, east, north, south } = boundsOf(ring);
  const isNear = ({ boundingBox: { min, max } }) => min.x < east + REACH && max.x > west - REACH && min.z < south + REACH && max.z > north - REACH;
  return new Map(pieces.filter(({ geometry }) => isNear(geometry)).map(({ name, geometry }) => [name, geometry]));
}

function signNote({ id }) {
  const sign = signOf.get(id);
  if (sign === undefined) return "";
  return walls.some((ring) => isInsideRing(ring, sign.x, sign.z)) ? `, SIGN INSIDE A WALL at ${at(sign)}` : "";
}

const at = ({ x, z }) => `${x.toFixed(1)},${z.toFixed(1)}`;

function inspect(building) {
  const { ring } = building;
  const parts = partsAround(ring);
  const probe = createOpeningProbe(parts);
  const probesAt = (spot, along = 0) => {
    const { x, z, inward: [inX, inZ] } = checks.inwardAt(ring, spot);
    const [standX, standZ] = [x - inX * OUTSIDE, z - inZ * OUTSIDE];
    return checks.floorsAt(decks, { x: standX, z: standZ, ground: heightAt(standX, standZ) }).map((floor) => {
      const found = probe({ x: x + inZ * along, z: z - inX * along, inward: [inX, inZ], floor });
      return { ...found, material: found.material?.split("#")[0] ?? null };
    });
  };
  const people = [...map.entrances.filter((entrance) => { const wall = checks.inwardAt(ring, entrance); return Math.hypot(wall.x - entrance.x, wall.z - entrance.z) < 1 && !checks.leadsIndoors(map.lines, entrance); }), ...checks.walksIntoWall(map.lines, ring)];
  const doors = people.filter((spot, index) => !people.slice(0, index).some((other) => Math.hypot(other.x - spot.x, other.z - spot.z) < SAME_DOOR));
  const lanes = checks.lanesIntoWall(map.lines, ring);
  const entries = [
    ...lanes.map((spot) => ({ spot, kind: "driveway", fault: checks.laneFault(BESIDE_DOOR.flatMap((along) => probesAt(spot, along))) })),
    ...doors.map((spot) => { const fault = checks.doorFault(BESIDE_DOOR.flatMap((along) => probesAt(spot, along))); const excuse = fault === null ? null : checks.excuseFor(unseenDoors, spot); return { spot, kind: "door", fault: excuse === null ? fault : null, excuse }; }),
  ];
  const checklist = `schools/${schoolId}/references/${placeOf(building)?.id}.md`;
  const text = existsSync(checklist) ? readFileSync(checklist, "utf8") : null;
  return { building, isBuilt: parts.size > 0, entries, sign: signNote(building), open: text === null ? null : checks.openStates(text), gaps: text === null ? [] : checks.checklistFaults(text) };
}

const say = (text) => process.stdout.write(`${text}\n`);
const reports = chosen.map(inspect);
for (const { building, isBuilt, entries, sign, open, gaps } of reports) {
  const faults = entries.filter(({ fault }) => fault !== null);
  const unseen = entries.filter(({ excuse }) => (excuse ?? null) !== null);
  const count = (state) => open?.filter((part) => part.state === state).length ?? 0;
  say(`${building.name ?? `${placeOf(building)?.name}, part ${building.id}`}: ${isBuilt ? `${entries.length - faults.length - unseen.length} of ${entries.length} mapped ways in are open${unseen.length === 0 ? "" : `, ${unseen.length} not seen on any picture`}` : "NOT CHECKED, no build function"}${sign}, ${open === null ? "no checklist" : `simplified ${count("simplified")}, guessed ${count("guessed")}, missing ${count("missing")}`}`);
  if (isBuilt) for (const { spot, kind, fault } of faults) say(`  ${kind} ${at(spot)}  ${fault}`);
  for (const gap of gaps) say(`  checklist  ${gap}`);
  if (wanted !== undefined) for (const { spot, excuse } of unseen) say(`  not seen ${at(spot)}  ${excuse}`);
  if (wanted !== undefined) for (const { side, part, state, missing } of open ?? []) say(`  ${state}  ${side} ${part}  ${missing}`);
}
const todo = reports.map(({ building, open }) => ({ place: placeOf(building), parts: checks.unfinishedParts(open ?? []) })).filter(({ place, parts }) => place !== undefined && parts.length > 0);
const unfinished = [...new Map(todo.map(({ place, parts }) => [place.id, `${place.name}: ${parts.length} parts still to do: ${parts.map(({ side, part }) => `${side} ${part}`).join("; ")}`])).values()];
for (const line of unfinished) say(`UNFINISHED ${line}`);
const isPassed = wanted === undefined || (unfinished.length === 0 && reports.every(({ isBuilt, entries, sign, open, gaps }) => isBuilt && open !== null && gaps.length === 0 && sign === "" && entries.every(({ fault }) => fault === null)));
say(isPassed ? "PASSED" : "NOT PASSED");
if (!isPassed) process.exitCode = 1;
await server.close();
if (shotsFolder !== undefined) await takeShots(reports[0]);

async function takeShots({ building: { ring }, entries }) {
  const { launch, openMap, moveTo, turnTo } = await import("./openMap.mjs");
  const { west, east, north, south } = boundsOf(ring);
  const [middleX, middleZ] = [(west + east) / 2, (north + south) / 2];
  const back = (length) => Math.max(VIEW.least, length * VIEW.share);
  const sides = { east: [east + back(south - north), middleZ, Math.PI / 2], west: [west - back(south - north), middleZ, -Math.PI / 2], south: [middleX, south + back(east - west), 0], north: [middleX, north - back(east - west), Math.PI] };
  const ways = entries.map(({ spot, kind }, index) => {
    const { x, z, inward: [inX, inZ] } = checks.inwardAt(ring, spot);
    return [`${kind}-${index + 1}`, [x - inX * VIEW.near, z - inZ * VIEW.near, Math.atan2(-inX, -inZ)]];
  });
  mkdirSync(shotsFolder, { recursive: true });
  const browser = await launch();
  const shots = [...Object.entries(sides), ...ways].map(([name, [x, z, heading]]) => [name, `${x},${z},${heading},0.08`]);
  const page = await openMap(browser, { pose: shots[0][1], schoolId });
  await turnTo(page, "day");
  for (const [name, pose] of shots) {
    await moveTo(page, pose);
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${shotsFolder}/${name}.png` });
  }
  await browser.close();
  say(`${shots.length} pictures in ${shotsFolder}`);
}

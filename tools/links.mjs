import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "vite";

const [schoolId, ...wanted] = process.argv.slice(2);
if (!schoolId || wanted.length === 1) throw new Error('usage: pnpm links <school> ["<building>" "<building>"]');
const LOW = 1.6;
const ENTRANCE_PART = /door|glass|curtain/i;
const folder = `public/schools/${schoolId}`;
const map = JSON.parse(readFileSync(`${folder}/map.json`, "utf8"));
const bytes = readFileSync(`${folder}/terrain.i16`);

const server = await createServer({ configFile: false, assetsInclude: ["**/*.i16"], server: { middlewareMode: true, hmr: false, ws: false }, logLevel: "silent", appType: "custom", optimizeDeps: { noDiscovery: true } });
const load = (path) => server.ssrLoadModule(path);
const [links, { createHeightGrid }, { planBuilding }, { doorsOf }, { wallFrame }] = await Promise.all(["links", "heightGrid", "buildings/massing", "buildings/sideDoors", "buildings/meshWriter"].map((name) => load(`/src/world/${name}.ts`)));
const { heightAt } = createHeightGrid(map.areaMeters, new Int16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)));

const spotOn = ({ from, to }, along) => { const [x, , z] = wallFrame(from, to).at(along, 0, 0); return { x, z }; };
const plannedDoors = (building) => planBuilding(building, heightAt).masses.flatMap(({ sides }) => sides.flatMap((side) => [
  ...doorsOf(side).map(({ along }) => spotOn(side, along)),
  ...side.rows.flatMap(({ openings }) => openings.filter(({ foot, kind }) => foot !== undefined || kind === "shopDoor").map(({ left, right }) => spotOn(side, (left + right) / 2))),
]));

const lowSpots = (parts) => [...parts].filter(([material]) => ENTRANCE_PART.test(material)).flatMap(([material, geometry]) => {
  const place = geometry.getAttribute("position");
  return Array.from({ length: place.count }, (_, index) => ({ x: place.getX(index), y: place.getY(index), z: place.getZ(index) })).filter(({ x, y, z }) => material === "door" || y - heightAt(x, z) < LOW);
});

async function craftedDoors() {
  const home = `schools/${schoolId}/landmarks`;
  const files = readdirSync(home, { withFileTypes: true }).filter((file) => file.isFile() && file.name.endsWith(".ts") && !file.name.endsWith(".test.ts") && file.name !== "index.ts").map(({ name }) => name);
  const modules = await Promise.all(files.map(async (name) => ({ name, module: await load(`/${home}/${name}`) })));
  const built = modules.flatMap(({ name, module }) => Object.entries(module).filter(([key, value]) => key.startsWith("build") && typeof value === "function").map(([key, build]) => {
    try {
      return { spots: lowSpots(build(heightAt)) };
    } catch (error) {
      return { spots: [], skipped: `${name} ${key}: ${error.message}` };
    }
  }));
  const extra = modules.flatMap(({ module }) => (module.ENTRANCE_DOORS === undefined ? [] : [...module.ENTRANCE_DOORS.values()].flat()));
  return { spots: [...extra, ...built.flatMap(({ spots }) => spots)], skipped: built.flatMap(({ skipped }) => skipped ?? []) };
}

const crafted = await craftedDoors().catch((error) => { if (error.code !== "ENOENT") throw error; return { spots: [], skipped: [] }; });
const ordinary = map.buildings.filter(({ isLandmark }) => !isLandmark);
const planned = new Map(ordinary.map((building) => [building.id, plannedDoors(building)]));
const doors = [...crafted.spots, ...[...planned.values()].flat()];
const say = (text) => process.stdout.write(`${text}\n`);
const nameOf = ({ id, name }) => name ?? String(id);
const at = ({ x, z }) => `${x.toFixed(1)},${z.toFixed(1)}`;

function reportCampus() {
  const missing = links.entrancesWithoutDoor(map.entrances, doors);
  say(`entrances on the public map without a door: ${missing.length} of ${map.entrances.length}`);
  for (const spot of missing) say(`  ${at(spot)}`);
  const known = map.buildings.filter(({ isOpenRoof }) => !isOpenRoof);
  const blind = links.pathsIntoWalls(map.lines, known, doors);
  say(`walks that end at a wall without a door: ${blind.length}`);
  for (const { building, ...spot } of blind) say(`  ${at(spot)}  ${nameOf(building)}${building.isLandmark ? "  crafted" : ""}`);
  const through = links.pathsThroughBuildings(map.lines, known);
  say(`lines drawn through a building: ${through.length}`);
  for (const { building, line, meters } of through) say(`  ${meters.toFixed(0)} m of ${line.kind} at ${at({ x: line.points[0][0], z: line.points[0][1] })}  ${nameOf(building)}`);
  const lonely = map.buildings.filter(({ isUniversity, id }) => isUniversity && planned.has(id)).flatMap((building) => links.doorsOffThePaths(planned.get(building.id), map.lines).map((spot) => ({ building, spot })));
  say(`university doors with no path near: ${lonely.length}`);
  for (const { building, spot } of lonely) say(`  ${at(spot)}  ${nameOf(building)}`);
}

function reportPair() {
  const pair = wanted.map((text) => {
    const found = map.buildings.find(({ id, name }) => String(id) === text || name === text);
    if (found === undefined) throw new Error(`no building called ${text}`);
    return found;
  });
  const reach = pair.map((building) => (planned.get(building.id) ?? []).concat(crafted.spots.filter(({ x, z }) => building.ring.some(([cornerX, cornerZ]) => Math.hypot(cornerX - x, cornerZ - z) < 12))));
  for (const [index, building] of pair.entries()) say(`${nameOf(building)}: ${planned.get(building.id)?.map(at).join("  ") ?? "crafted by hand"}`);
  say("between them:");
  for (const line of links.linesBetween(pair, map.lines)) say(`  ${line.kind}  ${line.width} m  ${line.surface ?? "surface GUESSED"}  ${line.name ?? ""}  ${line.points.map(([x, z]) => at({ x, z })).join(" > ")}`);
  const [from = [], to = []] = reach.map((spots) => spots.filter((spot, index) => !spots.slice(0, index).some((other) => Math.hypot(other.x - spot.x, other.z - spot.z) < 3)));
  const routes = from.flatMap((start) => to.map((end) => ({ start, end, meters: links.routeBetween(start, end, map.lines) }))).filter(({ meters }) => meters !== null).sort((a, b) => a.meters - b.meters);
  say(routes[0] === undefined ? "NO ROUTE from door to door along mapped paths" : `shortest door to door: ${routes[0].meters.toFixed(0)} m, ${at(routes[0].start)} to ${at(routes[0].end)}`);
}

if (wanted.length === 0) reportCampus();
else reportPair();
for (const reason of crafted.skipped) say(`not checked: ${reason}`);
await server.close();

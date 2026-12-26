import { Box3, Mesh } from "three";
import { brokenAmong, loadCrafted, readSchool, startLoader } from "./craftedParts.mjs";
import { picturesOf, scanAround } from "./scanAround.mjs";

const [schoolId, wanted = ""] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm paper <school> [part of a file name]");
const { map, terrain } = readSchool(schoolId);
const server = await startLoader();
const SEEN_FROM = 9;
const BESIDE = 0.2;
const MOST_PICTURES = 12;
const WITHOUT_WALLS = ["canopy", "shelter"];
const say = (text) => process.stdout.write(`${text}\n`);

try {
  const [{ createHeightGrid }, { paperEdges }, { bodyOfTemplate }] = await Promise.all(["/src/world/heightGrid.ts", "/src/inspect/paperEdges.ts", "/src/inspect/templateBodies.ts"].map((path) => server.ssrLoadModule(path)));
  const { heightAt } = createHeightGrid(map.areaMeters, terrain);
  const { built } = await loadCrafted((path) => server.ssrLoadModule(path), schoolId, heightAt);
  const isWanted = (name) => name.toLowerCase().includes(wanted.toLowerCase());
  for (const { skipped } of built) if (skipped && isWanted(skipped)) say(`  not looked at: ${skipped}`);
  const broken = brokenAmong(built).filter(({ name }) => isWanted(name));
  for (const { name } of broken) say(`  BROKEN ${name}: it cannot be built, so nothing about it was checked`);
  const placedHouse = (name, painted) => ({ name, painted, bounds: painted.reduce((box, { geometry }) => box.expandByObject(new Mesh(geometry)), new Box3()).expandByScalar(BESIDE) });
  const placed = built.filter(({ parts }) => parts instanceof Map).map(({ name, parts }) => placedHouse(name, [...parts].map(([material, geometry]) => ({ material, geometry }))));
  const fromTemplate = map.buildings.filter(({ isLandmark, isOpenRoof, type }) => !isLandmark && !isOpenRoof && !WITHOUT_WALLS.includes(type)).map((house) => placedHouse(house.name ?? `${house.id}`, bodyOfTemplate(house)));
  const chosen = placed.filter(({ name }) => isWanted(name));
  if (chosen.length === 0) throw new Error(`no building made by hand called ${wanted}`);
  const faults = chosen.flatMap((house) => {
    const nextDoor = [...placed, ...fromTemplate].filter((other) => other !== house && other.bounds.intersectsBox(house.bounds)).flatMap(({ painted }) => painted);
    return paperEdges(house.painted, heightAt, { nextDoor }).map((fault) => ({ name: house.name, ...fault }));
  });
  const total = faults.reduce((sum, { open }) => sum + open, 0);
  say(`${faults.length} sheets in ${chosen.length} buildings show a paper-thin edge, ${total.toFixed(0)} m in all`);
  for (const { name, material, open, x, y, z, view: [toX, toY, toZ] } of faults.toSorted((a, b) => b.open - a.open)) say(`  FAULT ${name}: ${material}, ${open.toFixed(1)} m open, around ${x.toFixed(1)},${z.toFixed(1)} at height ${y.toFixed(1)}, seen from ${(x + toX * SEEN_FROM).toFixed(1)},${(z + toZ * SEEN_FROM).toFixed(1)} at height ${(y + toY * SEEN_FROM).toFixed(1)}`);
  if (faults.length > 0 && faults.length <= MOST_PICTURES) say(`to look at them: ${picturesOf(schoolId, faults, SEEN_FROM)}`);
  if (faults.length > 0) say(`before closing an edge with a wall, see how high the roof is there, such as: ${scanAround(schoolId, faults[0])}`);
  const isClean = faults.length + broken.length === 0;
  say(isClean ? "PASSED" : "NOT PASSED");
  process.exitCode = isClean ? 0 : 1;
} finally {
  await server.close();
}

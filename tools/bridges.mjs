import { existsSync } from "node:fs";
import { bridgeEndFaults } from "./bridgeFaults.mjs";
import { readSchool, startLoader } from "./craftedParts.mjs";

const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm bridges <school>");
const AT_THE_WALL = 1.5;
const { map, terrain } = readSchool(schoolId);
const server = await startLoader();
const load = (path) => server.ssrLoadModule(path);
const say = (text) => process.stdout.write(`${text}\n`);

try {
  const [{ outsideOwned, readDecks }, { createHeightGrid }, { createWalkWorld }, { distanceToRing }, { isInsideRing }] = await Promise.all(["bridges", "heightGrid", "surface", "segments", "rings"].map((name) => load(`/src/world/${name}.ts`)));
  const home = `schools/${schoolId}/landmarks/index.ts`;
  const { ownedAreas, decks: craftedDecks } = existsSync(home) ? (await load(`/${home}`)).landmarks : { ownedAreas: [], decks: [] };
  const grid = createHeightGrid(map.areaMeters, terrain);
  const decks = readDecks({ ...map, lines: outsideOwned(map.lines, ownedAreas) }, grid);
  const surfaceBeyond = ({ x, z, fromY, index }) => createWalkWorld(grid, [], [...decks.filter((_, other) => other !== index), ...craftedDecks]).surfaceAt(x, z, fromY);
  const isAtBuilding = ({ x, z }) => map.buildings.some(({ ring }) => isInsideRing(ring, x, z) || distanceToRing(ring, [x, z]) < AT_THE_WALL);
  const [atDoors, faults] = [true, false].map((wanted) => bridgeEndFaults(decks, surfaceBeyond).filter((fault) => isAtBuilding(fault) === wanted).toSorted((a, b) => Math.abs(b.step) * b.width - Math.abs(a.step) * a.width));
  say(`${faults.length} of ${decks.length * 2} bridge ends do not meet the ground`);
  for (const { kind, x, z, width, step } of faults) say(`  FAULT ${kind} ${width.toFixed(1)} m wide at ${x.toFixed(0)},${z.toFixed(0)}: ${Math.abs(step).toFixed(1)} m ${step > 0 ? "above the ground beyond it" : "below the ground beyond it"}`);
  if (atDoors.length > 0) say(`  ${atDoors.length} more end at a building, not counted: ${atDoors.map(({ x, z }) => `${x.toFixed(0)},${z.toFixed(0)}`).join("  ")}`);
  process.exitCode = faults.length === 0 ? 0 : 1;
} finally {
  await server.close();
}

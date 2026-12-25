import { existsSync, readFileSync } from "node:fs";
import { readSchool, startLoader } from "./craftedParts.mjs";
import { lampFaults } from "./lampFaults.mjs";

const WALKS = new Set(["footway", "path", "pedestrian", "cycleway"]);
const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm lamps <school>");
const { map } = readSchool(schoolId);
const goldenPath = `schools/${schoolId}/golden/lamps.json`;
const { cases } = existsSync(goldenPath) ? JSON.parse(readFileSync(goldenPath, "utf8")) : { cases: [] };
const drawn = await drawnLamps();
const walks = map.lines.filter(({ kind, tunnel, bridge }) => WALKS.has(kind) && !tunnel && !bridge);
const faults = lampFaults({ drawn, cases, walks });
process.stdout.write(`${drawn.length} lamps drawn, ${cases.flatMap(({ lamps }) => lamps).length} seen in photos (${goldenPath})\n`);
for (const fault of faults) process.stdout.write(`  FAULT ${fault}\n`);
process.stdout.write(faults.length > 0 ? "NOT PASSED\n" : "PASSED\n");
process.exitCode = faults.length > 0 ? 1 : 0;

async function drawnLamps() {
  const home = `/schools/${schoolId}/landmarks/index.ts`;
  if (!existsSync(`.${home}`)) return [];
  const server = await startLoader();
  try {
    const { landmarks } = await server.ssrLoadModule(home);
    return landmarks.lamps ?? [];
  } finally {
    await server.close();
  }
}

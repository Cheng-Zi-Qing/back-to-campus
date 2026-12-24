import { existsSync, readFileSync } from "node:fs";
import { readSchool, startLoader } from "./craftedParts.mjs";
import { brokenCases, goldenFaults, repeatedCases, unprovenSigns } from "./signFaults.mjs";

const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm signs <school>");

const { map } = readSchool(schoolId);
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const { signs: records = [] } = readJson(`schools/${schoolId}/school.json`);
const goldenPath = `schools/${schoolId}/golden/signs.json`;
const { cases } = existsSync(goldenPath) ? readJson(goldenPath) : { cases: [] };
const server = await startLoader();
const { placeSigns } = await server.ssrLoadModule("/src/world/signs/placeSigns.ts");
const shown = placeSigns(map);
await server.close();

const unproven = unprovenSigns(shown, records).map(({ title, x, z }) => `${title}: the sign at ${Math.round(x)},${Math.round(z)} has no photograph or street view behind it`);
const faults = [...repeatedCases(cases), ...brokenCases(cases), ...goldenFaults(cases, shown), ...unproven];
process.stdout.write(`${shown.length} signs shown, ${cases.length} golden cases compared, ${unproven.length} signs without evidence\n`);
for (const fault of faults) process.stdout.write(`  FAULT ${fault}\n`);
process.stdout.write(faults.length > 0 ? "NOT PASSED\n" : "PASSED\n");
process.exitCode = faults.length > 0 ? 1 : 0;

import { existsSync, readFileSync } from "node:fs";
import { interiorFaults } from "./interiorFaults.mjs";
import { openCampus } from "./physicsCampus.mjs";

const [schoolId, wanted] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm interiors <school> [building]");
const path = `schools/${schoolId}/golden/interiors.json`;
const { interiors } = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : { interiors: [] };
const chosen = interiors.filter(({ building }) => wanted === undefined || building === wanted);
const { body, close } = await openCampus(schoolId);
const faults = interiorFaults(body, chosen);
await close();
process.stdout.write(`${chosen.length} buildings one can walk into, ${chosen.flatMap(({ ways = [] }) => ways).length} ways walked, ${chosen.flatMap(({ closed = [] }) => closed).length} closed walls pushed\n`);
for (const fault of faults) process.stdout.write(`  FAULT ${fault}\n`);
process.stdout.write(faults.length > 0 ? "NOT PASSED\n" : "PASSED\n");
if (faults.length > 0) process.exitCode = 1;

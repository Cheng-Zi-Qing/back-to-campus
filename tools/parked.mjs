import { readSchool } from "./craftedParts.mjs";
import { parkedBoxes } from "./parkedBoxes.mjs";

const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm parked <school>");
const { map } = readSchool(schoolId);
const faults = parkedBoxes(map.buildings);
const say = (text) => process.stdout.write(`${text}\n`);
for (const { building, x, z, high, area } of faults) say(`  FAULT ${building}: a box of ${area} m2, only ${high} m high, at ${x},${z} on a parking deck is a car, not a room`);
say(`${map.buildings.filter(({ type }) => type === "ramp").length} parking ramps looked at`);
say(faults.length === 0 ? "PASSED" : "NOT PASSED");
process.exitCode = faults.length === 0 ? 0 : 1;

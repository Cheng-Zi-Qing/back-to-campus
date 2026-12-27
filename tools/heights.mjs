import { readSchool, startLoader } from "./craftedParts.mjs";
import { heightTable, readBox } from "./heightTable.mjs";

const [schoolId, corners, step = "2"] = process.argv.slice(2);
if (!schoolId || !corners || !(Number(step) > 0)) throw new Error("usage: pnpm heights <school> <west,north,east,south> [step in meters]");

const box = readBox(corners);
const { map, terrain } = readSchool(schoolId);
const server = await startLoader();
const [{ createHeightGrid }, { drapedHeight }] = await Promise.all(["/src/world/heightGrid.ts", "/src/world/streets/drape.ts"].map((path) => server.ssrLoadModule(path)));
await server.close();
const grid = createHeightGrid(map.areaMeters, terrain);
process.stdout.write(`${heightTable({ box, step: Number(step), drawnAt: drapedHeight(grid), mapAt: grid.heightAt }).join("\n")}\n! the drawn ground is more than 0.3 m from the heights of the map here\n`);

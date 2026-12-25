import { existsSync, readFileSync } from "node:fs";
import { loadCrafted, readSchool, startLoader } from "./craftedParts.mjs";
import { piecesOf } from "./craftedPieces.mjs";
import { brokenCases, goldenFaults, repeatedCases, unprovenSigns } from "./signFaults.mjs";

const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm signs <school>");

const { map, terrain } = readSchool(schoolId);
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const { signs: records = [] } = readJson(`schools/${schoolId}/school.json`);
const goldenPath = `schools/${schoolId}/golden/signs.json`;
const { cases } = existsSync(goldenPath) ? readJson(goldenPath) : { cases: [] };
const server = await startLoader();
const { placeSigns } = await server.ssrLoadModule("/src/world/signs/placeSigns.ts");
const shown = placeSigns(map);
const hidden = await signsAgainstWalls((path) => server.ssrLoadModule(path));
await server.close();

const unproven = unprovenSigns(shown, records).map(({ title, x, z }) => `${title}: the sign at ${Math.round(x)},${Math.round(z)} has no photograph or street view behind it`);
const faults = [...repeatedCases(cases), ...brokenCases(cases), ...goldenFaults(cases, shown), ...unproven, ...hidden];
process.stdout.write(`${shown.length} signs shown, ${cases.length} golden cases compared, ${unproven.length} signs without evidence, ${hidden.length} faults where walls meet signs or each other\n`);
for (const fault of faults) process.stdout.write(`  FAULT ${fault}\n`);
process.stdout.write(faults.length > 0 ? "NOT PASSED\n" : "PASSED\n");
process.exitCode = faults.length > 0 ? 1 : 0;

async function signsAgainstWalls(load) {
  const [{ createHeightGrid }, { withFilledGround, retainingWallMasonry }, { signSightFaults }, { openCorners }] = await Promise.all(["/src/world/heightGrid.ts", "/src/world/retainingWalls.ts", "/src/inspect/signSight.ts", "/src/inspect/wallCorners.ts"].map(load));
  const retaining = map.retainingWalls ?? [];
  const { heightAt } = withFilledGround(createHeightGrid(map.areaMeters, terrain), retaining);
  const { built } = await loadCrafted(load, schoolId, heightAt);
  const pieces = piecesOf(built);
  const walls = [...pieces.map(({ geometry }) => geometry), ...retainingWallMasonry(retaining)];
  const corners = openCorners(pieces, heightAt).map(({ x, z, piece }) => `${piece}: the low wall has an open corner at ${x.toFixed(1)},${z.toFixed(1)}`);
  return [...signSightFaults({ signs: shown, walls, groundAt: heightAt }), ...new Set(corners)];
}

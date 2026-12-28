import { existsSync, readFileSync } from "node:fs";
import { loadCrafted, readSchool, startLoader } from "./craftedParts.mjs";
import { interiorFaults } from "./interiorFaults.mjs";
import { openCampus } from "./physicsCampus.mjs";

const [schoolId, wanted] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm interiors <school> [building]");
const path = `schools/${schoolId}/golden/interiors.json`;
const { interiors } = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : { interiors: [] };
const chosen = interiors.filter(({ building }) => wanted === undefined || building === wanted);
const { body, close } = await openCampus(schoolId);
const walked = interiorFaults(body, chosen);
await close();
const faults = [...walked, ...await seenThroughRoofs()];
process.stdout.write(`${chosen.length} buildings one can walk into, ${chosen.flatMap(({ ways = [] }) => ways).length} ways walked, ${chosen.flatMap(({ closed = [] }) => closed).length} closed walls pushed\n`);
for (const fault of faults) process.stdout.write(`  FAULT ${fault}\n`);
process.stdout.write(faults.length > 0 ? "NOT PASSED\n" : "PASSED\n");
if (faults.length > 0) process.exitCode = 1;

async function seenThroughRoofs() {
  const server = await startLoader();
  try {
    const load = (file) => server.ssrLoadModule(file);
    const [{ FrontSide }, { facadeMaterials }, { openRoofs, spotsAlong }, { createHeightGrid }] = await Promise.all(["three", "/src/architecture/facadeMaterials.ts", "/src/inspect/openRoofs.ts", "/src/world/heightGrid.ts"].map(load));
    const { map, terrain } = readSchool(schoolId);
    const { built } = await loadCrafted(load, schoolId, createHeightGrid(map.areaMeters, terrain).heightAt);
    const shared = facadeMaterials({});
    const parts = built.flatMap(({ parts: painted }) => (painted === undefined ? [] : [...painted].map(([material, geometry]) => ({ material, geometry, isOneSided: shared[material]?.side === FrontSide }))));
    return chosen.flatMap(({ building, ways = [] }) => {
      const spots = ways.flatMap(({ path }) => spotsAlong(path));
      const near = parts.filter(({ geometry }) => {
        geometry.computeBoundingBox();
        const { min, max } = geometry.boundingBox;
        return spots.some(({ x, z }) => x > min.x && x < max.x && z > min.z && z < max.z);
      });
      return openRoofs(near, spots).map(({ material, x, y, z, from, looks }) => `${building}: the sky shows through ${material} at ${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)}, looking up from ${from.x.toFixed(1)},${from.y.toFixed(1)},${from.z.toFixed(1)} (${looks} looks)`);
    });
  } finally {
    await server.close();
  }
}

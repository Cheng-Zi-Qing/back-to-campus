import { loadCrafted, readSchool, startLoader } from "./craftedParts.mjs";

const [schoolId, wanted = ""] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm flicker <school> [part of a file name]");
const { map, terrain } = readSchool(schoolId);
const server = await startLoader();
const say = (text) => process.stdout.write(`${text}\n`);

try {
  const [{ createHeightGrid }, { doubleFaces }, { isInsideRing }] = await Promise.all(["/src/world/heightGrid.ts", "/src/inspect/doubleFaces.ts", "/src/world/rings.ts"].map((path) => server.ssrLoadModule(path)));
  const { heightAt } = createHeightGrid(map.areaMeters, terrain);
  const { built, walls } = await loadCrafted((path) => server.ssrLoadModule(path), schoolId, heightAt);
  const isIndoors = (x, z) => walls.some((ring) => isInsideRing(ring, x, z));
  const chosen = built.filter(({ name, parts }) => parts instanceof Map && name.toLowerCase().includes(wanted.toLowerCase()));
  const broken = built.filter(({ skipped }) => skipped?.toLowerCase().includes(wanted.toLowerCase()));
  for (const { skipped } of broken) say(`  not looked at: ${skipped}`);
  if (chosen.length === 0) throw new Error(`no building made by hand called ${wanted}`);
  const faults = chosen.flatMap(({ name, parts }) => doubleFaces([...parts].map(([material, geometry]) => ({ material, geometry })), heightAt, isIndoors).map((fault) => ({ name, ...fault })));
  say(`${faults.length} places in ${chosen.length} buildings where two materials lie in one plane and flicker`);
  for (const { name, materials, area, x, y, z } of faults.toSorted((a, b) => b.area - a.area)) say(`  FAULT ${name}: ${materials.join(" and ")}, ${area.toFixed(1)} m2, around ${x.toFixed(1)},${z.toFixed(1)} at height ${y.toFixed(1)}`);
  const isClean = faults.length === 0;
  say(isClean ? "PASSED" : "NOT PASSED");
  process.exitCode = isClean ? 0 : 1;
} finally {
  await server.close();
}

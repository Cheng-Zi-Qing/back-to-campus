import { loadCrafted, readSchool, startLoader } from "./craftedParts.mjs";

const [schoolId, wanted = ""] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm paper <school> [part of a file name]");
const { map, terrain } = readSchool(schoolId);
const server = await startLoader();
const say = (text) => process.stdout.write(`${text}\n`);

try {
  const [{ createHeightGrid }, { paperEdges }] = await Promise.all(["/src/world/heightGrid.ts", "/src/inspect/paperEdges.ts"].map((path) => server.ssrLoadModule(path)));
  const { heightAt } = createHeightGrid(map.areaMeters, terrain);
  const { built } = await loadCrafted((path) => server.ssrLoadModule(path), schoolId, heightAt);
  const isWanted = (name) => name.toLowerCase().includes(wanted.toLowerCase());
  for (const { skipped } of built) if (skipped && isWanted(skipped)) say(`  not looked at: ${skipped}`);
  const chosen = built.filter(({ name, parts }) => parts instanceof Map && isWanted(name));
  if (chosen.length === 0) throw new Error(`no building made by hand called ${wanted}`);
  const faults = chosen.flatMap(({ name, parts }) => paperEdges([...parts].map(([material, geometry]) => ({ material, geometry })), heightAt).map((fault) => ({ name, ...fault })));
  const total = faults.reduce((sum, { open }) => sum + open, 0);
  say(`${faults.length} sheets in ${chosen.length} buildings show a paper-thin edge, ${total.toFixed(0)} m in all`);
  for (const { name, material, open, x, y, z } of faults.toSorted((a, b) => b.open - a.open)) say(`  FAULT ${name}: ${material}, ${open.toFixed(1)} m open, around ${x.toFixed(1)},${z.toFixed(1)} at height ${y.toFixed(1)}`);
  say(faults.length === 0 ? "PASSED" : "NOT PASSED");
  process.exitCode = faults.length === 0 ? 0 : 1;
} finally {
  await server.close();
}

import { brokenAmong, loadCrafted, readSchool, startLoader } from "./craftedParts.mjs";

const [schoolId, wanted = ""] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm flicker <school> [part of a file name]");
const { map, terrain } = readSchool(schoolId);
const server = await startLoader();
const say = (text) => process.stdout.write(`${text}\n`);

try {
  const [{ createHeightGrid }, { faultyFaces }, { isInsideRing }] = await Promise.all(["/src/world/heightGrid.ts", "/src/inspect/doubleFaces.ts", "/src/world/rings.ts"].map((path) => server.ssrLoadModule(path)));
  const { heightAt } = createHeightGrid(map.areaMeters, terrain);
  const { built, walls } = await loadCrafted((path) => server.ssrLoadModule(path), schoolId, heightAt);
  const isIndoors = (x, z) => walls.some((ring) => isInsideRing(ring, x, z));
  const chosen = built.filter(({ name, parts }) => parts instanceof Map && name.toLowerCase().includes(wanted.toLowerCase()));
  const unseen = built.filter(({ skipped }) => skipped?.toLowerCase().includes(wanted.toLowerCase()));
  for (const { skipped } of unseen) say(`  not looked at: ${skipped}`);
  const broken = brokenAmong(unseen);
  for (const { name } of broken) say(`  BROKEN ${name}: it cannot be built, so nothing about it was checked`);
  if (chosen.length === 0) throw new Error(`no building made by hand called ${wanted}`);
  const looked = chosen.map(({ name, parts }) => ({ name, ...faultyFaces([...parts].map(([material, geometry]) => ({ material, geometry })), heightAt, isIndoors) }));
  const faults = looked.flatMap(({ name, double }) => double.map((fault) => ({ name, ...fault })));
  say(`${faults.length} places in ${chosen.length} buildings where two materials lie in one plane and flicker`);
  for (const { name, materials, area, x, y, z } of faults.toSorted((a, b) => b.area - a.area)) say(`  FAULT ${name}: ${materials.join(" and ")}, ${area.toFixed(1)} m2, around ${x.toFixed(1)},${z.toFixed(1)} at height ${y.toFixed(1)}`);
  const buried = looked.flatMap(({ name, buried: places }) => places.map((fault) => ({ name, ...fault })));
  const swallowed = buried.reduce((sum, { area }) => sum + area, 0);
  say(`${buried.length} places, ${swallowed.toFixed(0)} m2, stand so little in front of a wall that it swallows them from afar, but only in a browser without EXT_clip_control`);
  const isClean = faults.length + broken.length === 0;
  say(isClean ? "PASSED" : "NOT PASSED");
  process.exitCode = isClean ? 0 : 1;
} finally {
  await server.close();
}

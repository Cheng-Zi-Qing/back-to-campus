import { launch, openMap } from "./openMap.mjs";
import { readSchool, startLoader } from "./craftedParts.mjs";
import { shotsFolder, takeFaultShots } from "./faultShots.mjs";
import { entrancesOf, knownWays, openWays } from "./openWays.mjs";

const [schoolId, ...rest] = process.argv.slice(2);
const { folder } = shotsFolder(rest);
if (!schoolId) throw new Error("usage: pnpm walkways <school> [--shots <folder outside the project>]");
const NEAR_BUILDING = 25;
const { map } = readSchool(schoolId);
const browser = await launch();
const page = await openMap(browser, { schoolId, pose: "0,0,0,0", isInspected: true });
const seen = await page.evaluate(() => window.campusInspector.walkways());
await browser.close();

const say = (text) => process.stdout.write(`${text}\n`);
const once = openWays(seen, knownWays(schoolId), entrancesOf(map), map.areaMeters);
const besides = ({ x, z }) => map.buildings.filter(({ name }) => name).map(({ name, ring }) => ({ name, meters: Math.min(...ring.map(([cornerX, cornerZ]) => Math.hypot(cornerX - x, cornerZ - z))) })).filter(({ meters }) => meters < NEAR_BUILDING).sort((a, b) => a.meters - b.meters)[0]?.name ?? "";
for (const kind of [...new Set(once.map((fault) => fault.kind))]) {
  const same = once.filter((fault) => fault.kind === kind);
  say(`${kind}: ${same.length}`);
  for (const fault of same) say(`  FAULT ${fault.x.toFixed(1)},${fault.z.toFixed(1)}  ${fault.detail}  ${besides(fault)}`);
}
say(once.length === 0 ? "PASSED" : "NOT PASSED");
process.exitCode = once.length === 0 ? 0 : 1;
if (folder !== undefined && once.length > 0) {
  const server = await startLoader();
  const { isInsideRing } = await server.ssrLoadModule("/src/world/rings.ts");
  await server.close();
  await takeFaultShots(once.map((fault) => ({ ...fault, label: `${fault.kind} ${besides(fault)}` })), { folder, schoolId, map, isInsideRing });
}

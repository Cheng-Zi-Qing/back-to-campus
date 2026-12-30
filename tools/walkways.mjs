import { launch, openMap } from "./openMap.mjs";
import { readSchool, startLoader } from "./craftedParts.mjs";
import { shotsFolder, takeFaultShots } from "./faultShots.mjs";
import { loadingDocksOf } from "./loadingDocks.mjs";
import { ONE_WAY, TERRACE_EDGE } from "./oneWayFaults.mjs";
import { entrancesOf, knownWays, openWays, withoutSeenEdges } from "./openWays.mjs";
import { sendWalkers } from "./walkers.mjs";

const [schoolId, ...rest] = process.argv.slice(2);
const { folder } = shotsFolder(rest);
if (!schoolId) throw new Error("usage: pnpm walkways <school> [--shots <folder outside the project>]");
const NEAR_BUILDING = 25;
const { map } = readSchool(schoolId);
const walkers = sendWalkers("./oneWayWalker.mjs", schoolId);
const browser = await launch();
const page = await openMap(browser, { schoolId, pose: "0,0,0,0", isInspected: true });
const seen = await page.evaluate(() => window.campusInspector.walkways());
await browser.close();

const say = (text) => process.stdout.write(`${text}\n`);
const walked = await walkers;
const bothWays = walked.flatMap(({ found }) => found);
const once = openWays([...seen, ...withoutSeenEdges(bothWays.filter(({ kind }) => kind === ONE_WAY), loadingDocksOf(schoolId))], knownWays(schoolId), entrancesOf(map), map.areaMeters);
const besides = ({ x, z }) => map.buildings.filter(({ name }) => name).map(({ name, ring }) => ({ name, meters: Math.min(...ring.map(([cornerX, cornerZ]) => Math.hypot(cornerX - x, cornerZ - z))) })).filter(({ meters }) => meters < NEAR_BUILDING).sort((a, b) => a.meters - b.meters)[0]?.name ?? "";
for (const kind of [...new Set(once.map((fault) => fault.kind))]) {
  const same = once.filter((fault) => fault.kind === kind);
  say(`${kind}: ${same.length}`);
  for (const fault of same) say(`  FAULT ${fault.x.toFixed(1)},${fault.z.toFixed(1)}  ${fault.detail}  ${besides(fault)}`);
}
const edges = openWays(bothWays.filter(({ kind }) => kind === TERRACE_EDGE), []);
say(`${walked.reduce((sum, { routes }) => sum + routes, 0)} routes walked both ways; ${edges.length} open edges of terraces with another way up, no faults${edges.length === 0 ? "" : `: ${edges.map(({ x, z }) => `${x.toFixed(1)},${z.toFixed(1)}`).join("  ")}`}`);
say(once.length === 0 ? "PASSED" : "NOT PASSED");
process.exitCode = once.length === 0 ? 0 : 1;
if (folder !== undefined && once.length > 0) {
  const server = await startLoader();
  const { isInsideRing } = await server.ssrLoadModule("/src/world/rings.ts");
  await server.close();
  await takeFaultShots(once.map((fault) => ({ ...fault, label: `${fault.kind} ${besides(fault)}` })), { folder, schoolId, map, isInsideRing });
}

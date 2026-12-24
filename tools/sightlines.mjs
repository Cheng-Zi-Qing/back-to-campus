import { existsSync, readFileSync } from "node:fs";
import { launch, openMap } from "./openMap.mjs";
import { brokenViews, sightlineFaults } from "./sightlineFaults.mjs";

const [schoolId, placeId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm sightlines <school> [place id]");
const file = `schools/${schoolId}/golden/sightlines.json`;
const say = (text) => process.stdout.write(`${text}\n`);
const views = (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).views : []).filter(({ place }) => placeId === undefined || place === placeId);
if (views.length === 0) throw new Error(`no view to compare: measure edges in a photo or Street View and write them into ${file}, see docs/BUILDING.md`);

const broken = brokenViews(views);
const browser = await launch();
const results = [];
for (const view of views) {
  const page = await openMap(browser, { schoolId, pose: `${view.sight.eye[0]},${view.sight.eye[2]},0,0`, isInspected: true });
  await page.waitForFunction(() => window.campusInspector !== undefined);
  const seen = await page.evaluate((asked) => window.campusInspector.edges(asked), { sight: view.sight, lines: view.lines });
  results.push({ view, faults: sightlineFaults(view, seen) });
  await page.close();
}
await browser.close();

for (const { view, faults } of results) {
  say(`${view.place}, ${view.name}: ${view.lines.flatMap(({ edges }) => edges).length} edges compared, ${faults.length} off`);
  for (const fault of faults) say(`  FAULT ${fault}`);
}
for (const fault of broken) say(`  FAULT ${fault}`);
const isPassed = broken.length + results.flatMap(({ faults }) => faults).length === 0;
say(isPassed ? "PASSED" : "NOT PASSED");
process.exitCode = isPassed ? 0 : 1;

import { mkdir } from "node:fs/promises";
import { saveContactSheet } from "./contactSheet.mjs";
import { loadCrafted, readSchool, startLoader } from "./craftedParts.mjs";
import { launch, openMap } from "./openMap.mjs";
import { aboveGround, isBuried, misplacedSight, pictureSize, roofAbove, sightOf, spotsOf } from "./sightList.mjs";

const FIRST_LOAD_MS = 20000;
const SETTLE_MS = 1300;
const ONLY_THE_CAMPUS = "body>*:not(#stage){display:none!important}";
const [schoolId, folder, ...words] = process.argv.slice(2);
const [SIZE, spots] = [pictureSize(words), spotsOf(words)];
if (!schoolId || !folder || spots.length === 0) throw new Error("usage: pnpm sights <school> <folder> name=x,y,z,compass[,pitch[,width of view]] or name=x,y,z@x,y,z[,width of view], y as +2 for 2 m above the ground ... [size=1310x772]");

const { map, terrain } = readSchool(schoolId);
const loader = await startLoader();
const { createHeightGrid } = await loader.ssrLoadModule("/src/world/heightGrid.ts");
const { heightAt } = createHeightGrid(map.areaMeters, terrain);
const { built } = await loadCrafted((path) => loader.ssrLoadModule(path), schoolId, heightAt);
await loader.close();
const sights = spots.map((words) => sightOf(aboveGround(words, heightAt)));
for (const sight of sights) {
  const fault = roofAbove(sight, { built, buildings: map.buildings }) ?? misplacedSight(sight, { groundAt: heightAt, buildings: map.buildings });
  if (fault !== undefined) process.stderr.write(`camera ${sight.name} stands ${fault}\n`);
}
if (sights.some((sight) => isBuried(sight, heightAt))) throw new Error("no picture taken: write the height as +2 for 2 m above the ground, as in name=x,+2,z@x,+5,z");
await mkdir(folder, { recursive: true });
const browser = await launch();
try {
  const [x, , z] = sights[0].eye;
  const page = await openMap(browser, { schoolId, pose: `${x},${z},0,0`, isInspected: true });
  await page.addStyleTag({ content: ONLY_THE_CAMPUS });
  await page.setViewportSize(SIZE);
  await page.waitForTimeout(FIRST_LOAD_MS);
  const shots = [];
  for (const { name, ...sight } of sights) {
    await page.evaluate((view) => window.campusInspector.standAt(view), { size: [SIZE.width, SIZE.height], ...sight });
    await page.waitForTimeout(SETTLE_MS);
    shots.push({ label: name, image: await page.screenshot({ path: `${folder}/${name}.png` }) });
  }
  await saveContactSheet(browser, shots, `${folder}/sheet.jpg`);
} finally {
  await browser.close();
}
process.stdout.write(`${sights.length} pictures in ${folder}, all on sheet.jpg\n`);

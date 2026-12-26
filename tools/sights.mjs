import { mkdir } from "node:fs/promises";
import { saveContactSheet } from "./contactSheet.mjs";
import { launch, openMap } from "./openMap.mjs";
import { sightOf } from "./sightList.mjs";

const SIZE = { width: 1200, height: 800 };
const FIRST_LOAD_MS = 20000;
const SETTLE_MS = 1300;
const ONLY_THE_CAMPUS = "body>*:not(#stage){display:none!important}";
const [schoolId, folder, ...spots] = process.argv.slice(2);
if (!schoolId || !folder || spots.length === 0) throw new Error("usage: pnpm sights <school> <folder> name=x,y,z,compass[,pitch[,width of view]] ...");

const sights = spots.map(sightOf);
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

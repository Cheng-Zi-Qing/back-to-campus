import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { besidePairs } from "./besideViews.mjs";
import { saveContactSheet } from "./contactSheet.mjs";
import { launch, moveTo, openMap, turnTo } from "./openMap.mjs";

const SETTLE_MS = 1500;
const ONLY_THE_CAMPUS = "body>*:not(#stage):not(canvas){visibility:hidden!important}#stage,#stage *{visibility:visible!important}";
const [schoolId, placeId, folder] = process.argv.slice(2);
if (!schoolId || !placeId || !folder) throw new Error("usage: pnpm beside <school> <place id> <folder>");
const say = (text) => process.stdout.write(`${text}\n`);
const golden = `schools/${schoolId}/golden/sightlines.json`;
const photoFolder = `data/raw/photos/${schoolId}/${placeId}/beside`;
const views = existsSync(golden) ? JSON.parse(readFileSync(golden, "utf8")).views : [];
const pairs = besidePairs(views, { placeId, files: existsSync(photoFolder) ? readdirSync(photoFolder) : [] });
if (pairs.length === 0) throw new Error(`no solved camera for ${placeId} in ${golden}, see docs/BUILDING.md`);

await mkdir(folder, { recursive: true });
const browser = await launch();
const startOf = ({ sight: { eye, compass } }) => `${eye[0]},${eye[2]},${(-compass * Math.PI) / 180},0`;
const page = await openMap(browser, { schoolId, pose: startOf(pairs[0].view), isInspected: true });
await page.waitForFunction(() => window.campusInspector !== undefined);
await page.addStyleTag({ content: ONLY_THE_CAMPUS });
await turnTo(page, "day");
const shots = [];
for (const { view, name, photo } of pairs) {
  const [width, height] = view.sight.size;
  await page.setViewportSize({ width, height });
  await moveTo(page, startOf(view));
  await page.evaluate((sight) => window.campusInspector.standAt(sight), view.sight);
  await page.waitForTimeout(SETTLE_MS);
  const ours = await page.screenshot({ path: `${folder}/${name}.png` });
  if (photo) shots.push({ label: `${view.name}, photo ${view.month}`, image: readFileSync(`${photoFolder}/${photo}`) });
  shots.push({ label: `${view.name}, ours`, image: ours });
  if (!photo) say(`no photo: save the Street View picture ${view.streetView} as ${photoFolder}/${name}.png`);
}
await saveContactSheet(browser, shots, `${folder}/sheet.jpg`);
await browser.close();
say(`${pairs.length} views from the camera of their photo: ${folder}/sheet.jpg`);

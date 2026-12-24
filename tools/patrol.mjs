import { mkdir, readFile } from "node:fs/promises";
import { saveContactSheet } from "./contactSheet.mjs";
import { launch, moveTo, openMap } from "./openMap.mjs";
import { pickViews } from "./patrolViews.mjs";

const SETTLE_MS = 1800;
const COUNT = 10;
const [school, seedText, folder] = process.argv.slice(2);
const seed = Number(seedText);
if (!school || !Number.isInteger(seed) || !folder) throw new Error("usage: pnpm patrol <school> <seed> <folder>");

const { buildings } = JSON.parse(await readFile(`public/schools/${school}/map.json`, "utf8"));
const views = pickViews(buildings, { seed, count: COUNT });
await mkdir(folder, { recursive: true });
const browser = await launch();
const page = await openMap(browser, { pose: views[0].pose, schoolId: school });
await page.keyboard.press("Space");
const shots = [];
for (const [index, { name, pose }] of views.entries()) {
  await moveTo(page, pose);
  await page.waitForTimeout(SETTLE_MS);
  const shot = await page.screenshot({ path: `${folder}/${index + 1}.png` });
  shots.push({ label: `${index + 1}. ${name}`, image: shot });
  process.stdout.write(`${index + 1}. ${name}  #${pose}\n`);
}
await saveContactSheet(browser, shots, `${folder}/sheet.jpg`);
await browser.close();

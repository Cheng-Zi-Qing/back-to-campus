import { mkdir, readFile } from "node:fs/promises";
import { saveContactSheet } from "./contactSheet.mjs";
import { launch, moveTo, openMap } from "./openMap.mjs";
import { isInside } from "./patrolViews.mjs";
import { schoolViews } from "./schoolViews.mjs";

const SETTLE_MS = 1800;
const PASSABLE = ["skywalk", "shelter"];
const TIMES = { sunset: ["sunset"], day: ["day"], both: ["sunset", "day"] };
const LOOKS = { real: ["real"], drawn: ["drawn"], both: ["real", "drawn"] };
const ZOOM = Number(process.env.ZOOM ?? 1);
const SCHOOL_ID = process.env.SCHOOL_ID ?? "ui";
const [folder, light, ...spots] = process.argv.slice(2);
const times = TIMES[light];
const looks = LOOKS[process.env.LOOK ?? "real"];
if (!folder || !times || !looks) throw new Error("usage: [LOOK=real|drawn|both] pnpm shots <folder> <day|sunset|both> [name=x,z,heading,pitch ...]");

await mkdir(folder, { recursive: true });
const { buildings, places } = JSON.parse(await readFile(`public/schools/${SCHOOL_ID}/map.json`, "utf8"));
const views = spots.length === 0 ? schoolViews(places) : spots.map((spot) => { const [name, pose] = spot.split("="); return { name, pose }; });
for (const { name, pose } of views) {
  const around = buildings.find(({ ring, type }) => !PASSABLE.includes(type) && isInside(pose.split(",").map(Number), ring));
  if (around !== undefined) process.stderr.write(`camera stands inside a building: ${name} is in ${around.name ?? around.id}\n`);
}
const browser = await launch();
const taken = (await Promise.all(looks.map(shootLook))).flat();
const order = ({ time, name }) => times.indexOf(time) * views.length + views.findIndex((view) => view.name === name);
await saveContactSheet(browser, taken.toSorted((a, b) => order(a) - order(b)), `${folder}/sheet.jpg`);
await browser.close();

async function shootLook(look) {
  const page = await openMap(browser, { pose: views[0].pose, schoolId: SCHOOL_ID, look });
  const { width, height } = page.viewportSize();
  const clip = { x: ((ZOOM - 1) * width) / 2, y: ((ZOOM - 1) * height) / 2, width, height };
  if (ZOOM !== 1) await page.setViewportSize({ width: ZOOM * width, height: ZOOM * height });
  const shots = [];
  for (const time of times) {
    if (time === "day") {
      await page.keyboard.press("Space");
      await page.waitForFunction(() => document.body.dataset.lighting === "day");
    }
    for (const { name, pose } of views) {
      await moveTo(page, pose);
      await page.waitForTimeout(SETTLE_MS);
      const label = [name, times.length > 1 && time, looks.length > 1 && look].filter(Boolean).join("-");
      shots.push({ name, time, label, image: await page.screenshot({ path: `${folder}/${label}.png`, clip }) });
    }
  }
  return shots;
}

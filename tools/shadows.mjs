import { readFileSync } from "node:fs";
import { spreadOut } from "./frameFaults.mjs";
import { launch, moveTo, openMap, turnTo } from "./openMap.mjs";
import { shadowFaults } from "./shadowFaults.mjs";

const [schoolId, placeName] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm shadows <school> [place]");
const APART = 160;
const HEADINGS = [0, 1.57, 3.14, 4.71];
const METERS_AHEAD = [150, 300];
const SETTLE_MS = 250;
const SHOWN = 8;
const everyPlace = JSON.parse(readFileSync(`public/schools/${schoolId}/map.json`, "utf8")).places;
const places = placeName === undefined ? spreadOut(everyPlace, APART) : everyPlace.filter(({ name }) => name === placeName);
const say = (text) => process.stdout.write(`${text}\n`);

const browser = await launch();
const lookAt = async (time) => {
  const page = await openMap(browser, { schoolId, pose: "0,0,0,0", isInspected: true });
  await turnTo(page, time);
  const views = [];
  for (const { name, x, z } of places) {
    for (const heading of HEADINGS) {
      await moveTo(page, `${x},${z},${heading},0`);
      await page.waitForTimeout(SETTLE_MS);
      for (const meters of METERS_AHEAD) views.push({ place: `${name} (${x},${z},${heading})`, time, meters, late: await page.evaluate((ahead) => window.campusInspector.lateShadows(ahead), meters) });
    }
  }
  return views;
};
const views = (await Promise.all(["day", "sunset"].map(lookAt))).flat().toSorted((one, other) => other.late - one.late);
await browser.close();
say(`${views.length} looks at ${places.length} places; the latest shadows:`);
for (const { place, time, meters, late } of views.slice(0, SHOWN)) say(`  ${(late * 100).toFixed(2).padStart(6)}%  ${meters} m ahead, ${time}, ${place}`);
const faults = shadowFaults(views);
say(`${faults.length} of ${views.length} looks are faults`);
for (const fault of faults.slice(0, SHOWN)) say(`  FAULT ${fault}`);
say(faults.length > 0 ? "NOT PASSED" : "PASSED");
if (faults.length > 0) process.exitCode = 1;

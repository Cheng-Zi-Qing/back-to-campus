import { mkdir, writeFile } from "node:fs/promises";
import { readFileSync } from "node:fs";
import { spreadOut } from "./frameFaults.mjs";
import { launch, moveTo, openMap, turnTo } from "./openMap.mjs";
import { pixelsIn } from "./pixelsIn.mjs";
import { middleView, seenIn, visibilityFaults } from "./visibilityFaults.mjs";

const args = process.argv.slice(2);
const [schoolId, folder] = args;
if (!schoolId) throw new Error("usage: [LOOK=real|drawn] [TIME=day|sunset] pnpm visibility <school> [folder for the darkest pictures]");
const only = (wanted, all) => (wanted === undefined ? all : all.filter((name) => name === wanted));
const LOOKS = only(process.env.LOOK, ["real", "drawn"]);
const TIMES = only(process.env.TIME, ["day", "sunset"]);
const FACING = { north: 0, west: Math.PI / 2, south: Math.PI, east: -Math.PI / 2 };
const LEAST_MIDDLE = { real: { day: 40, sunset: 18 }, drawn: { day: 40, sunset: 25 } };
const APART = 320;
const SETTLE_MS = 900;
const SIZE = { width: 1440, height: 810 };
const UNDER_THE_SKY = { x: 0, y: 324, width: 1440, height: 486 };
const SHRUNK = { width: 144, height: 48 };
const KEPT = 6;
const ONLY_THE_CAMPUS = "body>*:not(#stage):not(canvas){visibility:hidden!important}#stage,#stage *{visibility:visible!important}";
const say = (text) => process.stdout.write(`${text}\n`);

const places = spreadOut(JSON.parse(readFileSync(`public/schools/${schoolId}/map.json`, "utf8")).places, APART);
const browser = await launch();

async function viewsOf(page) {
  const views = [];
  for (const { name, x, z } of places) {
    for (const [facing, heading] of Object.entries(FACING)) {
      await moveTo(page, `${x},${z},${heading},0`);
      await page.waitForTimeout(SETTLE_MS);
      const image = await page.screenshot({ clip: UNDER_THE_SKY });
      const bytes = await pixelsIn(page, image, SHRUNK);
      const pixels = Array.from({ length: SHRUNK.width * SHRUNK.height }, (_, pixel) => [...bytes.slice(pixel * 4, pixel * 4 + 3)]);
      views.push({ place: name, facing, image, ...seenIn(pixels) });
    }
  }
  return views;
}

async function lookAround(look) {
  const page = await openMap(browser, { schoolId, pose: `${places[0].x},${places[0].z},0,0`, look, isInspected: true });
  await page.setViewportSize(SIZE);
  await page.addStyleTag({ content: ONLY_THE_CAMPUS });
  const seen = [];
  for (const time of TIMES) {
    await turnTo(page, time);
    seen.push({ look, time, views: await viewsOf(page) });
  }
  await page.close();
  return seen;
}

const seen = (await Promise.all(LOOKS.map(lookAround))).flat();
await browser.close();
if (folder) await mkdir(folder, { recursive: true });
const faults = [];
for (const { look, time, views } of seen) {
  const { dark, middle } = middleView(views);
  say(`${look} ${time}: ${views.length} views under the sky, lightness ${middle.toFixed(1)} in the middle, ${Math.round(dark * 100)}% too dark to make out`);
  faults.push(...visibilityFaults(views, { look, time, leastMiddle: LEAST_MIDDLE[look][time] }));
  const darkest = views.toSorted((one, other) => other.dark - one.dark).slice(0, KEPT);
  if (folder) await Promise.all(darkest.map(({ place, facing, image }) => writeFile(`${folder}/${look}-${time}-${place.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${facing}.png`, image)));
}
for (const fault of faults) say(`  FAULT ${fault}`);
say(faults.length > 0 ? "NOT PASSED" : "PASSED");
if (faults.length > 0) process.exitCode = 1;

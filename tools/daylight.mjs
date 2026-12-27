import { existsSync, readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { photoName } from "./besideViews.mjs";
import { daylightFaults, daylightOf, sunsetLightFaults, sunShare, warmShift } from "./daylightFaults.mjs";
import { launch, moveTo, openMap, turnTo } from "./openMap.mjs";

const [schoolId, folder] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm daylight <school> [folder for the pictures]");
const SETTLE_MS = 4000;
const REDRAW_MS = 500;
const ONLY_THE_CAMPUS = "body>*:not(#stage):not(canvas){visibility:hidden!important}#stage,#stage *{visibility:visible!important}";
const golden = (name) => `schools/${schoolId}/golden/${name}.json`;
const say = (text) => process.stdout.write(`${text}\n`);
if (!existsSync(golden("daylight"))) throw new Error(`no ${golden("daylight")}, see docs/MATERIALS.md`);
const { pairs, eveningWalls = [] } = JSON.parse(readFileSync(golden("daylight"), "utf8"));
const { views } = JSON.parse(readFileSync(golden("sightlines"), "utf8"));
const withCamera = (pair) => {
  const view = views.find(({ place, name }) => place === pair.place && name === pair.view);
  if (view === undefined) throw new Error(`no solved camera for ${pair.place}, ${pair.view}`);
  return { ...pair, sight: view.sight };
};
const patches = pairs.filter(({ ours }) => ours).map(withCamera);
const evening = eveningWalls.map(withCamera);

const startOf = ({ sight: { eye, compass } }) => `${eye[0]},${eye[2]},${(-compass * Math.PI) / 180},0`;
if (folder) await mkdir(folder, { recursive: true });
const browser = await launch();
const page = await openMap(browser, { schoolId, pose: startOf(patches[0]), isInspected: true });
await page.waitForFunction(() => window.campusInspector !== undefined);
await page.addStyleTag({ content: ONLY_THE_CAMPUS });

const middleColor = ([data, [left, top, right, bottom]]) => (async () => {
  const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
  const { width, height } = image;
  const context = new OffscreenCanvas(width, height).getContext("2d");
  context.drawImage(image, 0, 0);
  const box = [left * width, top * height, (right - left) * width, (bottom - top) * height].map((value) => Math.round(value / 100));
  const { data: bytes } = context.getImageData(...box);
  const linear = (value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  const channel = (index) => Array.from({ length: bytes.length / 4 }, (_, pixel) => linear(bytes[pixel * 4 + index] / 255)).sort((a, b) => a - b);
  return [0, 1, 2].map((index) => channel(index)[Math.floor(bytes.length / 8)]);
})();

async function colorWith(share, { ours, place, view }, time) {
  await page.evaluate((sun) => window.campusInspector.shineSun(sun), share);
  await page.waitForTimeout(REDRAW_MS);
  const path = folder ? `${folder}/${place}-${photoName({ name: view })}-${time}-${share ? "sun" : "shade"}.png` : undefined;
  const picture = await page.screenshot({ path });
  return page.evaluate(middleColor, [picture.toString("base64"), ours]);
}

async function measuredAt(time, wanted) {
  await turnTo(page, time);
  const measured = [];
  for (const patch of wanted) {
    const [width, height] = patch.sight.size;
    await page.setViewportSize({ width, height });
    await moveTo(page, startOf(patch));
    await page.evaluate((sight) => window.campusInspector.standAt(sight), patch.sight);
    await page.waitForTimeout(SETTLE_MS);
    const shade = await colorWith(0, patch, time);
    const sun = await colorWith(1, patch, time);
    measured.push({ ...patch, sun, shade });
  }
  return measured;
}

const measured = await measuredAt("day", patches);
const inEvening = await measuredAt("sunset", evening);
await browser.close();

const line = (pair) => `${sunShare(pair).toFixed(1).padStart(5)} times  ${warmShift(pair).toFixed(2)} warmer  ${pair.place}, ${pair.material}`;
say("Sunlit beside shade, photos:");
for (const pair of pairs) say(line(pair));
say("Ours, the same patch with and without the sun:");
for (const pair of measured) say(line(pair));
const spread = ({ low, middle, high }) => `${middle.toFixed(2)} (${low.toFixed(2)} to ${high.toFixed(2)})`;
for (const [name, set] of [["photos", pairs], ["ours", measured]]) say(`${name}: brighter ${spread(daylightOf(set).share)}, warmer ${spread(daylightOf(set).shift)}`);
if (evening.length > 0) say("Ours at sunset, walls the sun falls on, with and without it:");
for (const wall of inEvening) say(line(wall));
const faults = [...daylightFaults(pairs, measured), ...(evening.length > 0 ? sunsetLightFaults(inEvening) : [])];
for (const fault of faults) say(`  FAULT ${fault}`);
say(faults.length > 0 ? "NOT PASSED" : "PASSED");
if (faults.length > 0) process.exitCode = 1;

import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { aerialBox, asPicture, blocksOf, pictureFrom, turnToDay } from "./fromAbove.mjs";
import { bandingOf, grassFaults, openLawnSpots } from "./grassFaults.mjs";
import { launch, openMap } from "./openMap.mjs";
import { isInside } from "./patrolViews.mjs";
import { patchLook } from "./waterFaults.mjs";

const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm grass <school>");
const SPOT_COUNT = 5;
const CANDIDATES = 14;
const MOST_AERIAL_BLOTCH = 6;
const MOST_AERIAL_STRIPES = 1.5;
const CELL_METERS = 2;
const GRASS_BELOW = 118;
const STRIPS = 48;
const BLOCKS = 8;
const PATCH_METERS = 60;
const FROM_HIGH = { pitch: -1.5, meters: 100, clip: { x: 501, y: 186, width: 438, height: 438 } };
const FROM_LOW = { pitch: -1.5, meters: 30, clip: { x: 0, y: 0, width: 1440, height: 810 } };
const UNDER = { left: 660 / 1440, right: 780 / 1440, top: 345 / 810, bottom: 465 / 810 };
const EDGE = { ...UNDER, left: 879 / 1440, right: 999 / 1440 };
const BEYOND = { ...UNDER, left: 1196 / 1440, right: 1316 / 1440 };
const EAST_OF_VIEWER_METERS = { edge: 9, beyond: 22 };
const RING_PATCH_METERS = 6;

const base = `public/schools/${schoolId}`;
const goldenFile = `schools/${schoolId}/golden/lawns.json`;
const golden = existsSync(goldenFile) ? JSON.parse(await readFile(goldenFile, "utf8")) : undefined;
const inSeason = golden === undefined ? undefined : { season: golden.season, color: golden.cases[0].color, isOtherLight: golden.cases[0].light !== "sun" };
const { areaMeters: area, aerialMeters: aerial, waterLevel, trees, buildings } = JSON.parse(await readFile(`${base}/map.json`, "utf8"));
const [columns, rows] = [(area.east - area.west) / CELL_METERS, (area.south - area.north) / CELL_METERS].map(Math.floor);
const heights = await readFile(`${base}/terrain.i16`);
const centimeters = new Int16Array(heights.buffer, heights.byteOffset, heights.length / 2);
const isDry = (cell) => centimeters[Math.floor(cell / columns) * CELL_METERS * (area.east - area.west) + (cell % columns) * CELL_METERS] > waterLevel * 100;

const browser = await launch();
const page = await openMap(browser, { schoolId, pose: "0,0,0,0", isInspected: true });
await turnToDay(page);
const covered = await page.evaluate(async ([data, width, height, below]) => {
  const image = await createImageBitmap(await (await fetch(data)).blob());
  const context = new OffscreenCanvas(width, height).getContext("2d");
  context.drawImage(image, 0, 0, width, height);
  const { data: bytes } = context.getImageData(0, 0, width, height);
  return Array.from({ length: width * height }, (_, pixel) => (bytes[pixel * 4] < below && bytes[pixel * 4 + 1] < below && bytes[pixel * 4 + 2] < below ? 1 : 0)).join("");
}, [asPicture(await readFile(`${base}/ground.png`)), columns, rows, GRASS_BELOW]);
const lawn = Uint8Array.from(covered, (letter, cell) => (letter === "1" && isDry(cell) ? 1 : 0));
const spots = openLawnSpots({ lawn, columns, rows, cellMeters: CELL_METERS, area, trees, buildings }, CANDIDATES).filter(({ x, z }) => !buildings.some(({ ring }) => isInside([x, z], ring)));
if (spots.length === 0) process.stdout.write("no lawn wide enough to judge\n");

const aerialPicture = asPicture(await readFile(`${base}/aerial.jpg`), "jpeg");
const stripsOf = async (picture, box) => {
  const blocks = await blocksOf(page, picture, STRIPS, box);
  return { ...patchLook(blocks), banding: bandingOf(blocks) };
};
let judged = 0;
for (const spot of spots) {
  if (judged === SPOT_COUNT) break;
  const at = `${Math.round(spot.x)},${Math.round(spot.z)}`;
  const box = aerialBox(aerial, spot, PATCH_METERS);
  const fromTheAir = await stripsOf(aerialPicture, box);
  const coarse = patchLook(await blocksOf(page, aerialPicture, BLOCKS, box));
  if (coarse.blotch > MOST_AERIAL_BLOTCH) {
    process.stdout.write(`${at}: skipped, the aerial shows a shadow, a path or a tree here (blotch ${coarse.blotch.toFixed(1)})\n`);
    continue;
  }
  if (fromTheAir.banding > MOST_AERIAL_STRIPES) {
    process.stdout.write(`${at}: skipped, the aerial shows a pattern here, a sports field or painted turf (stripes ${fromTheAir.banding.toFixed(1)})\n`);
    continue;
  }
  judged += 1;
  const low = await pictureFrom(page, spot, FROM_LOW);
  const [under, edge, beyond] = await Promise.all([UNDER, EDGE, BEYOND].map(async (part) => patchLook(await blocksOf(page, low, BLOCKS, part))));
  const [aerialUnder, aerialEdge, aerialBeyond] = await Promise.all([0, EAST_OF_VIEWER_METERS.edge, EAST_OF_VIEWER_METERS.beyond].map(async (east) => patchLook(await blocksOf(page, aerialPicture, BLOCKS, aerialBox(aerial, { x: spot.x + east, z: spot.z }, RING_PATCH_METERS)))));
  const aerialSteps = [aerialUnder, aerialEdge].map(({ lightness }) => lightness - aerialBeyond.lightness);
  const seen = { spot, aerialSteps, inSeason, aerial: fromTheAir, down: await stripsOf(await pictureFrom(page, spot, FROM_HIGH)), under, edge, beyond };
  const faults = grassFaults(seen);
  process.stdout.write(`${at}: aerial ${seen.aerial.color} (stripes ${seen.aerial.banding.toFixed(1)}), from above ${seen.down.color} (stripes ${seen.down.banding.toFixed(1)}); from 30 m up: under the viewer ${under.color}, where the blades end ${edge.color}, beyond ${beyond.color}\n`);
  for (const fault of faults) process.stdout.write(`  FAULT ${fault}\n`);
  if (faults.length > 0) process.exitCode = 1;
}
await browser.close();
if (inSeason !== undefined) process.stdout.write(`lawn color judged against ${inSeason.color}, seen in ${inSeason.season} (${goldenFile}), not against the aerial\n`);
process.stdout.write(process.exitCode ? "NOT PASSED\n" : "PASSED\n");

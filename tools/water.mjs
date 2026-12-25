import { readFile } from "node:fs/promises";
import { launch, moveTo, openMap } from "./openMap.mjs";
import { openWaterSpots, patchLook, waterFaults } from "./waterFaults.mjs";

const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm water <school>");
const SPOT_COUNT = 5;
const CANDIDATES = 12;
const MOST_AERIAL_BLOTCH = 3;
const BLOCKS = 8;
const AERIAL_PATCH_METERS = 40;
const HIGH_METERS = 60;
const LOW_METERS = 8;
const RISE_MS = 15_000;
const SETTLE_MS = 1200;
const LOOK_DOWN = -1.5;
const LOOK_FLAT = -0.1;
const LOOK_AT_SKY = 0.5;
const MIDDLE = { x: 480, y: 165, width: 480, height: 480 };
const FAR_WATER = { x: 600, y: 372, width: 240, height: 36 };

const base = `public/schools/${schoolId}`;
const { areaMeters: area, aerialMeters: aerial, waterLevel } = JSON.parse(await readFile(`${base}/map.json`, "utf8"));
const heights = await readFile(`${base}/terrain.i16`);
const [columns, rows] = [area.east - area.west, area.south - area.north];
const spots = openWaterSpots({ centimeters: new Int16Array(heights.buffer, heights.byteOffset, heights.length / 2), columns, rows, area, waterLevel }, CANDIDATES);
if (spots.length === 0) {
  process.stdout.write("no open water wide enough to judge\nPASSED\n");
  process.exit(0);
}

const browser = await launch();
const page = await openMap(browser, { schoolId, pose: poseOf(spots[0], LOOK_DOWN), isInspected: true });
await page.waitForFunction(() => window.campusInspector !== undefined);
if (await page.evaluate(() => document.body.dataset.lighting !== "day")) await page.keyboard.press("KeyT");
await page.waitForFunction(() => document.body.dataset.lighting === "day");

function poseOf({ x, z, heading }, pitch) {
  return [x, z, heading, pitch].join(",");
}

async function blocksOf(encoded, box) {
  return page.evaluate(async ([data, { left, top, right, bottom }, count]) => {
    const image = await createImageBitmap(await (await fetch(data)).blob());
    const context = new OffscreenCanvas(count, count).getContext("2d");
    context.drawImage(image, left * image.width, top * image.height, (right - left) * image.width, (bottom - top) * image.height, 0, 0, count, count);
    const { data: bytes } = context.getImageData(0, 0, count, count);
    return Array.from({ length: count * count }, (_, pixel) => [...bytes.slice(pixel * 4, pixel * 4 + 3)]);
  }, [encoded, box, BLOCKS]);
}

async function seenFrom(spot, pitch, meters, clip) {
  await moveTo(page, poseOf(spot, pitch));
  await page.waitForFunction((height) => window.campusInspector.haze().height < height, meters, { timeout: RISE_MS });
  await page.keyboard.down("Space");
  await page.waitForFunction((height) => window.campusInspector.haze().height > height, meters, { timeout: RISE_MS });
  await page.keyboard.up("Space");
  await page.waitForTimeout(SETTLE_MS);
  const picture = await page.screenshot({ clip });
  return patchLook(await blocksOf(`data:image/png;base64,${picture.toString("base64")}`, { left: 0, top: 0, right: 1, bottom: 1 }));
}

function aerialBox({ x, z }) {
  const across = (meters) => (meters - aerial.west) / (aerial.east - aerial.west);
  const along = (meters) => (meters - aerial.north) / (aerial.south - aerial.north);
  const half = AERIAL_PATCH_METERS / 2;
  return { left: across(x - half), right: across(x + half), top: along(z - half), bottom: along(z + half) };
}

const aerialPicture = `data:image/jpeg;base64,${(await readFile(`${base}/aerial.jpg`)).toString("base64")}`;
let judged = 0;
for (const spot of spots) {
  if (judged === SPOT_COUNT) break;
  const fromTheAir = patchLook(await blocksOf(aerialPicture, aerialBox(spot)));
  if (fromTheAir.blotch > MOST_AERIAL_BLOTCH) {
    process.stdout.write(`${Math.round(spot.x)},${Math.round(spot.z)}: skipped, the aerial shows a bridge, a boat or a shadow here (blotch ${fromTheAir.blotch.toFixed(1)})\n`);
    continue;
  }
  judged += 1;
  const seen = {
    spot,
    aerial: fromTheAir,
    down: await seenFrom(spot, LOOK_DOWN, HIGH_METERS, MIDDLE),
    far: await seenFrom(spot, LOOK_FLAT, LOW_METERS, FAR_WATER),
    sky: await seenFrom(spot, LOOK_AT_SKY, LOW_METERS, MIDDLE),
  };
  const faults = waterFaults(seen);
  process.stdout.write(`${Math.round(spot.x)},${Math.round(spot.z)}: aerial ${seen.aerial.color} (blotch ${seen.aerial.blotch.toFixed(1)}), from above ${seen.down.color} (blotch ${seen.down.blotch.toFixed(1)}), far water ${seen.far.color}, sky ${seen.sky.color}\n`);
  for (const fault of faults) process.stdout.write(`  FAULT ${fault}\n`);
  if (faults.length > 0) process.exitCode = 1;
}
await browser.close();
process.stdout.write(process.exitCode ? "NOT PASSED\n" : "PASSED\n");

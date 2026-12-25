import { readFile } from "node:fs/promises";
import { aerialBox, asPicture, blocksOf, pictureFrom, turnToDay } from "./fromAbove.mjs";
import { launch, openMap } from "./openMap.mjs";
import { openWaterSpots, patchLook, waterFaults } from "./waterFaults.mjs";

const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm water <school>");
const SPOT_COUNT = 5;
const CANDIDATES = 12;
const MOST_AERIAL_BLOTCH = 3;
const BLOCKS = 8;
const AERIAL_PATCH_METERS = 40;
const MIDDLE = { x: 480, y: 165, width: 480, height: 480 };
const FAR_WATER = { x: 600, y: 372, width: 240, height: 36 };
const FROM_ABOVE = { pitch: -1.5, meters: 60, clip: MIDDLE };
const FLAT = { pitch: -0.1, meters: 8, clip: FAR_WATER };
const AT_THE_SKY = { pitch: 0.5, meters: 8, clip: MIDDLE };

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
const page = await openMap(browser, { schoolId, pose: `${spots[0].x},${spots[0].z},0,0`, isInspected: true });
await turnToDay(page);
const aerialPicture = asPicture(await readFile(`${base}/aerial.jpg`), "jpeg");
const lookOf = async (spot, view) => patchLook(await blocksOf(page, await pictureFrom(page, spot, view), BLOCKS));
let judged = 0;
for (const spot of spots) {
  if (judged === SPOT_COUNT) break;
  const fromTheAir = patchLook(await blocksOf(page, aerialPicture, BLOCKS, aerialBox(aerial, spot, AERIAL_PATCH_METERS)));
  const at = `${Math.round(spot.x)},${Math.round(spot.z)}`;
  if (fromTheAir.blotch > MOST_AERIAL_BLOTCH) {
    process.stdout.write(`${at}: skipped, the aerial shows a bridge, a boat or a shadow here (blotch ${fromTheAir.blotch.toFixed(1)})\n`);
    continue;
  }
  judged += 1;
  const seen = { spot, aerial: fromTheAir, down: await lookOf(spot, FROM_ABOVE), far: await lookOf(spot, FLAT), sky: await lookOf(spot, AT_THE_SKY) };
  const faults = waterFaults(seen);
  process.stdout.write(`${at}: aerial ${seen.aerial.color} (blotch ${seen.aerial.blotch.toFixed(1)}), from above ${seen.down.color} (blotch ${seen.down.blotch.toFixed(1)}), far water ${seen.far.color}, sky ${seen.sky.color}\n`);
  for (const fault of faults) process.stdout.write(`  FAULT ${fault}\n`);
  if (faults.length > 0) process.exitCode = 1;
}
await browser.close();
process.stdout.write(process.exitCode ? "NOT PASSED\n" : "PASSED\n");

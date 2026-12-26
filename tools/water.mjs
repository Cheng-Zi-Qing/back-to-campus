import { readFile } from "node:fs/promises";
import { aerialBox, asPicture, blocksOf, patchesOf, pictureFrom, turnToDay } from "./fromAbove.mjs";
import { launch, openMap, turnTo } from "./openMap.mjs";
import { glareShare, headingToward, hueTurn, isSunBlocked, mirroredPairs, sunsetFaults } from "./sunsetWater.mjs";
import { bankFaults, openWaterSpots, patchLook, waterFaults } from "./waterFaults.mjs";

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
const ACROSS = [-Math.PI / 2, Math.PI / 2];
const LOW_OVER_WATER_METERS = 2;
const CROSSING_FIELD_OF_VIEW = 58;
const SETTLING_PICTURES = 70;
const acrossTheMiddle = (top, bottom) => ({ left: 0.2, right: 0.8, top, bottom });
const CROSSING = { bank: acrossTheMiddle(0.42, 0.47), water: acrossTheMiddle(0.56, 0.62), sky: acrossTheMiddle(0.02, 0.14) };

const SUNSET_SUN = { azimuthDegrees: 257, elevationDegrees: 3 };
const SUNSET_SPOTS = 3;
const SUNSET_TURNS = [0, 0.6];
const SUNSET_BLOCKS = 40;
const LEVEL = { pitch: 0, meters: 5, clip: { x: 315, y: 0, width: 810, height: 810 } };
const WATER_AHEAD_METERS = [0, 20, 40, 60, 80];

const base = `public/schools/${schoolId}`;
const { buildings, trees, areaMeters: area, aerialMeters: aerial, waterLevel } = JSON.parse(await readFile(`${base}/map.json`, "utf8"));
const heights = await readFile(`${base}/terrain.i16`);
const [columns, rows] = [area.east - area.west, area.south - area.north];
const spots = openWaterSpots({ centimeters: new Int16Array(heights.buffer, heights.byteOffset, heights.length / 2), columns, rows, area, waterLevel }, CANDIDATES);
if (spots.length === 0) {
  process.stdout.write("no open water wide enough to judge\nPASSED\n");
  process.exit(0);
}

const browser = await launch();
await Promise.all([judgeDay(), judgeSunset()]);
await browser.close();
process.stdout.write(process.exitCode ? "NOT PASSED\n" : "PASSED\n");

async function judgeDay() {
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
  await judgeBanks(page);
}

async function judgeBanks(page) {
  for (const { x, z, heading } of spots.slice(0, SPOT_COUNT)) {
    for (const turn of ACROSS) {
      await page.evaluate(async ([eye, compass, fov, pictures]) => {
        window.campusInspector.standAt({ eye, compass, pitch: 0, fov, size: [0, 0] });
        for (let count = 0; count < pictures; count++) await new Promise(requestAnimationFrame);
      }, [[x, waterLevel + LOW_OVER_WATER_METERS, z], (-(heading + turn) * 180) / Math.PI, CROSSING_FIELD_OF_VIEW, SETTLING_PICTURES]);
      const [bank, water, sky] = (await patchesOf(page, asPicture(await page.screenshot()), BLOCKS, [CROSSING.bank, CROSSING.water, CROSSING.sky])).map(patchLook);
      const at = `${Math.round(x)},${Math.round(z)} across, facing ${(heading + turn).toFixed(1)}`;
      process.stdout.write(`${at}: bank ${bank.color}, water before it ${water.color}, sky ${sky.color}\n`);
      const faults = bankFaults({ at, bank, water, sky });
      for (const fault of faults) process.stdout.write(`  FAULT ${fault}\n`);
      if (faults.length > 0) process.exitCode = 1;
    }
  }
}

async function judgeSunset() {
  const page = await openMap(browser, { schoolId, pose: `${spots[0].x},${spots[0].z},0,0`, isInspected: true });
  await page.waitForFunction(() => window.campusInspector !== undefined);
  await turnTo(page, "sunset");
  const centimeters = new Int16Array(heights.buffer, heights.byteOffset, heights.length / 2);
  const groundAt = (x, z) => (centimeters[Math.min(rows - 1, Math.max(0, Math.floor(z - area.north))) * columns + Math.min(columns - 1, Math.max(0, Math.floor(x - area.west)))] ?? 0) / 100;
  const land = { buildings, trees, waterLevel, groundAt };
  for (const { x, z } of spots.slice(0, SUNSET_SPOTS)) {
    for (const turn of SUNSET_TURNS) {
      const heading = headingToward(SUNSET_SUN) + turn;
      const isBlocked = WATER_AHEAD_METERS.every((meters) => isSunBlocked(land, { x: x - Math.sin(heading) * meters, z: z - Math.cos(heading) * meters }, SUNSET_SUN));
      const blocks = await blocksOf(page, await pictureFrom(page, { x, z, heading }, LEVEL), SUNSET_BLOCKS);
      const seen = { at: `${Math.round(x)},${Math.round(z)} at sunset facing ${heading.toFixed(1)}`, isBlocked, glare: glareShare(blocks.slice(blocks.length / 2)), turn: hueTurn(mirroredPairs(blocks, SUNSET_BLOCKS)) };
      process.stdout.write(`${seen.at}: sun ${isBlocked ? "hidden" : "seen"}, glare ${(seen.glare * 100).toFixed(1)}%, hue differs by ${seen.turn.degrees.toFixed(0)} degrees at ${seen.turn.count} places\n`);
      const faults = sunsetFaults(seen);
      for (const fault of faults) process.stdout.write(`  FAULT ${fault}\n`);
      if (faults.length > 0) process.exitCode = 1;
    }
  }
}

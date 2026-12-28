import { readFile } from "node:fs/promises";
import { asPicture } from "./fromAbove.mjs";
import { launch, openMap } from "./openMap.mjs";
import { describeOvergrown, overgrownFloors } from "./overgrownFaults.mjs";
import { isInside } from "./patrolViews.mjs";
import { openCampus } from "./physicsCampus.mjs";

const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm overgrown <school>");
const TILE = 160;
const CELL_METERS = 1;
const GRASS_BELOW = 127;
const SHOWN = 40;

const { map, terrain, walls, close } = await openCampus(schoolId);
const { west, east, north, south } = map.areaMeters;
const [columns, rows] = [Math.floor((east - west) / CELL_METERS), Math.floor((south - north) / CELL_METERS)];
const boxes = [...walls, ...map.buildings.map(({ ring }) => ring)].map((ring) => {
  const [xs, zs] = [ring.map(([x]) => x), ring.map(([, z]) => z)];
  return { ring, west: Math.min(...xs), east: Math.max(...xs), north: Math.min(...zs), south: Math.max(...zs) };
});
const starts = (from, to) => Array.from({ length: Math.ceil((to - from) / TILE) }, (_, step) => from + step * TILE);
const tiles = starts(west, east).flatMap((left) => starts(north, south).map((top) => ({ west: left, east: Math.min(east, left + TILE), north: top, south: Math.min(south, top + TILE) })));

const browser = await launch();
const page = await openMap(browser, { schoolId, pose: "0,0,0,0", isInspected: true });
await page.waitForFunction(() => window.campusInspector !== undefined);
const lawnLetters = await page.evaluate(async ([picture, width, height, below]) => {
  const image = await createImageBitmap(await (await fetch(picture)).blob());
  const context = new OffscreenCanvas(width, height).getContext("2d");
  context.drawImage(image, 0, 0, width, height);
  const { data: bytes } = context.getImageData(0, 0, width, height);
  return Array.from({ length: width * height }, (_, pixel) => ([0, 1, 2].every((band) => bytes[pixel * 4 + band] < below) ? "1" : "0")).join("");
}, [asPicture(await readFile(`public/schools/${schoolId}/ground.png`)), columns, rows, GRASS_BELOW]);
const isLawn = ({ x, z }) => lawnLetters[Math.floor((z - north) / CELL_METERS) * columns + Math.floor((x - west) / CELL_METERS)] === "1";

const faults = [];
for (const tile of tiles) {
  const heights = await page.evaluate(([area, perMeter]) => window.campusInspector.floors(area, perMeter), [tile, 1 / CELL_METERS]);
  const across = Math.round((tile.east - tile.west) / CELL_METERS);
  const near = boxes.filter((box) => box.west < tile.east && box.east > tile.west && box.north < tile.south && box.south > tile.north);
  const spots = heights.map((_, cell) => ({ x: tile.west + ((cell % across) + 0.5) * CELL_METERS, z: tile.north + (Math.floor(cell / across) + 0.5) * CELL_METERS }));
  const isIndoors = ({ x, z }) => near.some((box) => x > box.west && x < box.east && z > box.north && z < box.south && isInside([x, z], box.ring));
  const lawn = spots.map((spot) => isLawn(spot) && terrain.heightAt(spot.x, spot.z) > map.waterLevel && !isIndoors(spot));
  faults.push(...overgrownFloors({ gaps: heights.map((drawn, cell) => drawn - terrain.heightAt(spots[cell].x, spots[cell].z)), lawn, columns: across, west: tile.west, north: tile.north, cellMeters: CELL_METERS }));
}
await browser.close();
await close();

const say = (text) => process.stdout.write(`${text}\n`);
for (const fault of faults.toSorted((a, b) => b.area - a.area).slice(0, SHOWN)) say(`  FAULT ${describeOvergrown(fault)}`);
if (faults.length > SHOWN) say(`  and ${faults.length - SHOWN} more`);
say(faults.length > 0 ? `NOT PASSED: ${faults.length} places` : "PASSED");
process.exitCode = faults.length > 0 ? 1 : 0;

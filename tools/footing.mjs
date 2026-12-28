import { launch, openMap } from "./openMap.mjs";
import { describeFooting, FOOTING, NOTHING_DRAWN, stoodOn, wrongFootings } from "./footingFaults.mjs";
import { openCampus } from "./physicsCampus.mjs";

const [schoolId, only] = process.argv.slice(2);
if (!schoolId) throw new Error('usage: pnpm footing <school> ["<x>,<z>"]');
const TILE = 160;
const CELL_METERS = 1;
const SHOWN = 40;

const { map, body, terrain, walls, close } = await openCampus(schoolId);
const { west, east, north, south } = map.areaMeters;
const starts = (from, to) => Array.from({ length: Math.ceil((to - from) / TILE) }, (_, step) => from + step * TILE);
const tiles = starts(west, east).flatMap((left) => starts(north, south).map((top) => ({ west: left, east: Math.min(east, left + TILE), north: top, south: Math.min(south, top + TILE) })));
const [onlyX, onlyZ] = only?.split(",").map(Number) ?? [];
const chosen = only === undefined ? tiles : tiles.filter((tile) => onlyX >= tile.west && onlyX < tile.east && onlyZ >= tile.north && onlyZ < tile.south);

const boxOf = (ring) => ({ ring, west: Math.min(...ring.map(([x]) => x)), east: Math.max(...ring.map(([x]) => x)), north: Math.min(...ring.map(([, z]) => z)), south: Math.max(...ring.map(([, z]) => z)) });
const isIn = (ring, x, z) => ring.reduce((inside, [toX, toZ], index) => {
  const [fromX, fromZ] = ring.at(index - 1);
  return toZ > z !== fromZ > z && x < ((fromX - toX) * (z - toZ)) / (fromZ - toZ) + toX ? !inside : inside;
}, false);
const boxes = [...walls, ...map.buildings.map(({ ring }) => ring)].map(boxOf);

function overBareGround(drawn, { x, z }, rings) {
  const ground = terrain.heightAt(x, z);
  if (drawn === NOTHING_DRAWN || ground < map.waterLevel || Math.abs(drawn - ground) <= FOOTING.least || Math.abs(drawn - ground) >= FOOTING.most) return 0;
  return rings.some((box) => x > box.west && x < box.east && z > box.north && z < box.south && isIn(box.ring, x, z)) ? 0 : drawn - ground;
}

const browser = await launch();
const page = await openMap(browser, { schoolId, pose: "0,0,0,0", isInspected: true });
await page.waitForFunction(() => window.campusInspector !== undefined);
const faults = [];
for (const tile of chosen) {
  const heights = await page.evaluate(([area, perMeter]) => window.campusInspector.heights(area, perMeter), [tile, 1 / CELL_METERS]);
  const columns = Math.round((tile.east - tile.west) / CELL_METERS);
  const rings = boxes.filter((box) => box.west < tile.east && box.east > tile.west && box.north < tile.south && box.south > tile.north);
  const spotOf = (cell) => ({ x: tile.west + ((cell % columns) + 0.5) * CELL_METERS, z: tile.north + (Math.floor(cell / columns) + 0.5) * CELL_METERS });
  const gaps = heights.map((drawn, cell) => overBareGround(drawn, spotOf(cell), rings));
  const found = wrongFootings({ gaps, columns, west: tile.west, north: tile.north, cellMeters: CELL_METERS });
  faults.push(...found.flatMap((fault) => stoodOn(fault, ({ x, z, gap }) => gap + terrain.heightAt(x, z) - body.place({ x, z }).y)));
}
await browser.close();
await close();

const say = (text) => process.stdout.write(`${text}\n`);
say(`${chosen.length} squares of ${TILE} m looked at`);
for (const fault of faults.toSorted((a, b) => b.area - a.area).slice(0, SHOWN)) say(`  FAULT ${describeFooting(fault)}`);
if (faults.length > SHOWN) say(`  and ${faults.length - SHOWN} more`);
say(faults.length > 0 ? `NOT PASSED: ${faults.length} places, ${Math.round(faults.reduce((sum, { area }) => sum + area, 0))} m2` : "PASSED");
process.exitCode = faults.length > 0 ? 1 : 0;

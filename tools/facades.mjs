import { readFile } from "node:fs/promises";
import { darkWalls, facadeFault, wallViews } from "./facadeFaults.mjs";
import { launch, openMap, turnTo } from "./openMap.mjs";

const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm facades <school>");
const CAMPUS_METERS = 450;
const LISTED = 25;
const { buildings } = JSON.parse(await readFile(`public/schools/${schoolId}/map.json`, "utf8"));
const isNear = ({ ring }) => Math.hypot(...ring[0]) < CAMPUS_METERS;
const walls = buildings.filter((building) => building.isLandmark || isNear(building)).flatMap((building) => wallViews(building).map((view) => ({ name: building.name ?? building.address ?? building.id, isLandmark: building.isLandmark, ...view })));

const browser = await launch();
const page = await openMap(browser, { schoolId, pose: "76,0,0,0", isInspected: true });
await page.waitForFunction(() => window.campusInspector !== undefined);
await turnTo(page, "sunset");
const lights = await page.evaluate((views) => window.campusInspector.walls(views), walls.map(({ eye, at }) => ({ eye, at })));
await browser.close();

const seen = walls.map((wall, index) => ({ ...wall, light: lights[index] }));
const dark = darkWalls(seen);
const fault = facadeFault(seen);
process.stdout.write(`${seen.length} walls of ${new Set(seen.map(({ name }) => name)).size} buildings at sunset, ${dark.length} nearly black\n`);
for (const { name, side, light, isLandmark } of dark.slice(0, LISTED)) process.stdout.write(`  ${light.toFixed(3)} ${name}, ${side} side${isLandmark ? "" : " (ordinary)"}\n`);
if (fault) process.stdout.write(`  FAULT ${fault}\n`);
process.stdout.write(fault ? "NOT PASSED\n" : "PASSED\n");
if (fault) process.exitCode = 1;

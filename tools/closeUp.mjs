import { existsSync, readFileSync } from "node:fs";
import { closeUpFaults, fineDetail } from "./closeUpFaults.mjs";
import { launch, moveTo, openMap } from "./openMap.mjs";

const LOOKING_DOWN = -0.5;
const SETTLE_MS = 1800;
const ONLY_THE_CAMPUS = "body>*:not(#stage):not(canvas){visibility:hidden!important}#stage,#stage *{visibility:visible!important}";
const [schoolId, only] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm closeup <school> [part of a name]");

const path = `schools/${schoolId}/closeups.json`;
const { grounds } = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : { grounds: [] };
const asked = grounds.filter(({ name }) => only === undefined || name.toLowerCase().includes(only.toLowerCase()));
if (asked.length === 0) throw new Error(`no ground to stand on: list spots in ${path} as { "grounds": [{ "name": "...", "stand": [x, z, heading] }] }`);
const poseOf = ({ stand }) => [...stand, LOOKING_DOWN].join(",");

const browser = await launch();
const page = await openMap(browser, { schoolId, pose: poseOf(asked[0]) });
await page.addStyleTag({ content: ONLY_THE_CAMPUS });
await page.keyboard.press("KeyT");
await page.waitForFunction(() => document.body.dataset.lighting === "day");
const reader = await browser.newPage();
const measured = [];
for (const ground of asked) {
  await moveTo(page, poseOf(ground));
  await page.waitForTimeout(SETTLE_MS);
  const picture = await page.screenshot();
  const { levels, columns } = await reader.evaluate(lowerHalfLevels, picture.toString("base64"));
  measured.push({ name: ground.name, fine: fineDetail(levels, columns) });
}
await browser.close();

for (const { name, fine } of measured) process.stdout.write(`${name}: grain ${fine.toFixed(2)}\n`);
const faults = closeUpFaults(measured);
for (const fault of faults) process.stdout.write(`  FAULT ${fault}\n`);
const isBroken = faults.length > 0 || process.exitCode === 1;
process.stdout.write(isBroken ? "NOT PASSED\n" : "PASSED\n");
process.exitCode = isBroken ? 1 : 0;

async function lowerHalfLevels(encoded) {
  const bytes = Uint8Array.from(atob(encoded), (letter) => letter.charCodeAt(0));
  const bitmap = await createImageBitmap(new Blob([bytes]));
  const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext("2d");
  context.drawImage(bitmap, 0, 0);
  const [top, rows] = [Math.floor(bitmap.height / 2), Math.ceil(bitmap.height / 2)];
  const { data } = context.getImageData(0, top, bitmap.width, rows);
  const levels = Array.from({ length: bitmap.width * rows }, (_, index) => 0.2126 * data[index * 4] + 0.7152 * data[index * 4 + 1] + 0.0722 * data[index * 4 + 2]);
  return { levels, columns: bitmap.width };
}

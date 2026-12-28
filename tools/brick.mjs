import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { photoName } from "./besideViews.mjs";
import { brickFaults, brickOf, lightIn } from "./brickFaults.mjs";
import { launch, moveTo, openMap, turnTo } from "./openMap.mjs";
import { pixelsIn } from "./pixelsIn.mjs";

const isTrial = process.argv.includes("--trial");
const args = process.argv.slice(2).filter((arg) => arg !== "--trial");
const isReadingPhotos = args[0] === "--photos";
const [schoolId, folder] = isReadingPhotos ? args.slice(1) : args;
if (!schoolId || (isReadingPhotos && !folder)) throw new Error("usage: pnpm brick <school> [folder for the pictures] [--trial], or pnpm brick --photos <school> <folder with photos>");
const SETTLE_MS = 3000;
const ONLY_THE_CAMPUS = "body>*:not(#stage):not(canvas){visibility:hidden!important}#stage,#stage *{visibility:visible!important}";
const golden = (name) => `schools/${schoolId}/golden/${name}.json`;
const say = (text) => process.stdout.write(`${text}\n`);
if (!existsSync(golden("brick"))) throw new Error(`no ${golden("brick")}, see docs/MATERIALS.md`);
const { walls } = JSON.parse(readFileSync(golden("brick"), "utf8"));
const { views } = JSON.parse(readFileSync(golden("sightlines"), "utf8"));
const sightOf = ({ place, view }) => {
  const found = views.find((solved) => solved.place === place && solved.name === view);
  if (found === undefined) throw new Error(`no solved camera for ${place}, ${view}`);
  return found.sight;
};
const sizeOf = (sight) => ({ width: sight.size[0], height: sight.size[1] });
const rounded = (measured) => Object.fromEntries(Object.entries(measured).map(([key, value]) => [key, Number(value.toFixed(4))]));

async function readPhotos(page) {
  const read = [];
  for (const wall of walls) {
    const beside = `${folder}/${wall.place}/beside`;
    const file = readdirSync(beside).find((found) => found.replace(/\.[a-z]+$/, "") === photoName({ name: wall.view }));
    if (file === undefined) throw new Error(`no photo in ${beside} for ${wall.view}`);
    const size = sizeOf(sightOf(wall));
    read.push({ ...wall, photo: rounded(brickOf(lightIn(await pixelsIn(page, readFileSync(`${beside}/${file}`), size), size, wall.photoBox))) });
  }
  await writeFile(golden("brick"), `{\n  "walls": [\n${read.map((wall) => `    ${JSON.stringify(wall)}`).join(",\n")}\n  ]\n}\n`);
  say(`${read.length} walls read from photos: ${golden("brick")}`);
}

async function lookAtOurs(page) {
  if (folder) await mkdir(folder, { recursive: true });
  const seen = [];
  for (const wall of walls) {
    const sight = sightOf(wall);
    const size = sizeOf(sight);
    await page.setViewportSize(size);
    await moveTo(page, startOf(sight));
    await page.evaluate((from) => window.campusInspector.standAt(from), sight);
    await page.waitForTimeout(SETTLE_MS);
    const picture = await page.screenshot({ path: folder && `${folder}/${wall.place}-${photoName({ name: wall.view })}.png` });
    seen.push({ ...wall, ours: brickOf(lightIn(await pixelsIn(page, picture, size), size, wall.ourBox ?? wall.photoBox)) });
  }
  const pair = ({ photo, ours }, name) => `${ours[name].toFixed(3)} (${photo[name].toFixed(3)})`;
  say("ours (photo): patchy, alike when moved, upright beside level joints");
  for (const wall of seen) say(`  ${pair(wall, "uneven")}  ${pair(wall, "repeat")}  ${pair(wall, "joints")}  ${wall.place}, ${wall.view}`);
  const faults = brickFaults(seen);
  for (const fault of faults) say(`  FAULT ${fault}`);
  say(faults.length > 0 ? "NOT PASSED" : "PASSED");
  if (faults.length > 0) process.exitCode = 1;
}

const startOf = ({ eye, compass }) => `${eye[0]},${eye[2]},${(-compass * Math.PI) / 180},0`;
const browser = await launch();
const page = await openMap(browser, { schoolId, pose: startOf(sightOf(walls[0])), isInspected: true, isTrial });
await page.waitForFunction(() => window.campusInspector !== undefined);
await page.addStyleTag({ content: ONLY_THE_CAMPUS });
await turnTo(page, "day");
await (isReadingPhotos ? readPhotos(page) : lookAtOurs(page));
await browser.close();

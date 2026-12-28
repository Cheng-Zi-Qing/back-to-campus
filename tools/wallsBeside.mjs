import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { photoName } from "./besideViews.mjs";
import { launch, moveTo, openMap, turnTo } from "./openMap.mjs";
import { pixelsIn } from "./pixelsIn.mjs";

const SETTLE_MS = 3000;
const ONLY_THE_CAMPUS = "body>*:not(#stage):not(canvas){visibility:hidden!important}#stage,#stage *{visibility:visible!important}";
const say = (text) => process.stdout.write(`${text}\n`);
const sizeOf = (sight) => ({ width: sight.size[0], height: sight.size[1] });
const startOf = ({ eye, compass }) => `${eye[0]},${eye[2]},${(-compass * Math.PI) / 180},0`;
const rounded = (measured) => Object.fromEntries(Object.entries(measured).map(([key, value]) => [key, Number(value.toFixed(4))]));

export const pairOf = ({ photo, ours }, name) => `${ours[name].toFixed(3)} (${photo[name].toFixed(3)})`;

function wantedFrom(argv, name) {
  const isTrial = argv.includes("--trial");
  const args = argv.filter((arg) => arg !== "--trial");
  const isReadingPhotos = args[0] === "--photos";
  const [schoolId, folder] = isReadingPhotos ? args.slice(1) : args;
  if (!schoolId || (isReadingPhotos && !folder)) throw new Error(`usage: pnpm ${name} <school> [folder for the pictures] [--trial], or pnpm ${name} --photos <school> <folder with photos>`);
  return { isTrial, isReadingPhotos, schoolId, folder };
}

function wallsOf(schoolId, name) {
  const golden = `schools/${schoolId}/golden/${name}.json`;
  if (!existsSync(golden)) throw new Error(`no ${golden}, see docs/MATERIALS.md`);
  const { views } = JSON.parse(readFileSync(`schools/${schoolId}/golden/sightlines.json`, "utf8"));
  const { walls, close = [] } = JSON.parse(readFileSync(golden, "utf8"));
  const sights = walls.map(({ place, view }) => {
    const found = views.find((solved) => solved.place === place && solved.name === view);
    if (found === undefined) throw new Error(`no solved camera for ${place}, ${view}`);
    return found.sight;
  });
  return { golden, walls, close, sights };
}

async function readPhotos(page, { golden, walls, close, sights }, { folder, measurePhoto }) {
  const read = [];
  for (const [index, wall] of walls.entries()) {
    const beside = `${folder}/${wall.place}/beside`;
    const file = readdirSync(beside).find((found) => found.replace(/\.[a-z]+$/, "") === photoName({ name: wall.view }));
    if (file === undefined) throw new Error(`no photo in ${beside} for ${wall.view}`);
    const size = sizeOf(sights[index]);
    read.push({ ...wall, photo: rounded(measurePhoto(await pixelsIn(page, readFileSync(`${beside}/${file}`), size), size, wall)) });
  }
  await writeFile(golden, `{\n  "walls": [\n${read.map((wall) => `    ${JSON.stringify(wall)}`).join(",\n")}\n  ]${close.length === 0 ? "" : `,\n  "close": [\n${close.map((wall) => `    ${JSON.stringify(wall)}`).join(",\n")}\n  ]`}\n}\n`);
  say(`${read.length} walls read from photos: ${golden}`);
}

async function pictureFrom(page, sight, path) {
  const size = sizeOf(sight);
  await page.setViewportSize(size);
  await moveTo(page, startOf(sight));
  await page.evaluate((from) => window.campusInspector.standAt(from), sight);
  await page.waitForTimeout(SETTLE_MS);
  return pixelsIn(page, await page.screenshot({ path }), size);
}

async function lookAtOurs(page, { walls, close, sights }, { folder, measureOurs, heading, lineOf, faultsOf, closeBy }) {
  if (folder) await mkdir(folder, { recursive: true });
  const seen = [];
  for (const [index, wall] of walls.entries()) {
    const pixels = await pictureFrom(page, sights[index], folder && `${folder}/${wall.place}-${photoName({ name: wall.view })}.png`);
    seen.push({ ...wall, ours: measureOurs(pixels, sizeOf(sights[index]), wall) });
  }
  say(heading);
  for (const wall of seen) say(`  ${lineOf(wall)}`);
  const near = [];
  for (const wall of close) {
    const pixels = await pictureFrom(page, wall.sight, folder && `${folder}/close-${photoName({ name: wall.place })}.png`);
    near.push({ ...wall, pixels, size: sizeOf(wall.sight) });
  }
  const faults = [...faultsOf(seen), ...(near.length > 0 ? await closeBy(page, near, say) : [])];
  for (const fault of faults) say(`  FAULT ${fault}`);
  say(faults.length > 0 ? "NOT PASSED" : "PASSED");
  if (faults.length > 0) process.exitCode = 1;
}

export async function compareWalls(check) {
  const { isTrial, isReadingPhotos, schoolId, folder } = wantedFrom(process.argv.slice(2), check.name);
  const wanted = wallsOf(schoolId, check.name);
  const browser = await launch();
  const page = await openMap(browser, { schoolId, pose: startOf(wanted.sights[0]), isInspected: true, isTrial });
  await page.waitForFunction(() => window.campusInspector !== undefined);
  await page.addStyleTag({ content: ONLY_THE_CAMPUS });
  await turnTo(page, "day");
  await (isReadingPhotos ? readPhotos : lookAtOurs)(page, wanted, { ...check, folder });
  await browser.close();
}

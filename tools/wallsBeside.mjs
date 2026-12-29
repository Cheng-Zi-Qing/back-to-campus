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

function wallsOf(schoolId, { name, things }) {
  const golden = `schools/${schoolId}/golden/${name}.json`;
  if (!existsSync(golden)) throw new Error(`no ${golden}, see docs/MATERIALS.md`);
  const { views } = JSON.parse(readFileSync(`schools/${schoolId}/golden/sightlines.json`, "utf8"));
  const { [things]: walls, besideStone = [], close = [] } = JSON.parse(readFileSync(golden, "utf8"));
  const sightOf = ({ place, view }) => {
    const found = views.find((solved) => solved.place === place && solved.name === view);
    if (found === undefined) throw new Error(`no solved camera for ${place}, ${view}`);
    return found.sight;
  };
  return { golden, things, walls, besideStone, close, sightOf };
}

const linesOf = (name, walls) => (walls.length === 0 ? [] : [`  "${name}": [\n${walls.map((wall) => `    ${JSON.stringify(wall)}`).join(",\n")}\n  ]`]);

async function readPhotos(page, { golden, things, walls, besideStone, close, sightOf }, { folder, measurePhoto, stone }) {
  const readWith = async (wanted, measure) => {
    const read = [];
    for (const wall of wanted) {
      const beside = `${folder}/${wall.place}/beside`;
      const file = readdirSync(beside).find((found) => found.replace(/\.[a-z]+$/, "") === photoName({ name: wall.view }));
      if (file === undefined) throw new Error(`no photo in ${beside} for ${wall.view}`);
      const size = sizeOf(sightOf(wall));
      read.push({ ...wall, photo: rounded(measure(await pixelsIn(page, readFileSync(`${beside}/${file}`), size), size, wall)) });
    }
    return read;
  };
  const read = await readWith(walls, measurePhoto);
  const readBesideStone = besideStone.length === 0 ? [] : await readWith(besideStone, stone.measurePhoto);
  await writeFile(golden, `{\n${[...linesOf(things, read), ...linesOf("besideStone", readBesideStone), ...linesOf("close", close)].join(",\n")}\n}\n`);
  say(`${read.length + readBesideStone.length} ${things} read from photos: ${golden}`);
}

async function pictureFrom(page, sight, path) {
  const size = sizeOf(sight);
  await page.setViewportSize(size);
  await moveTo(page, startOf(sight));
  await page.evaluate((from) => window.campusInspector.standAt(from), sight);
  await page.waitForTimeout(SETTLE_MS);
  return pixelsIn(page, await page.screenshot({ path }), size);
}

async function lookAtOurs(page, { walls, besideStone, close, sightOf }, { folder, measureOurs, heading, lineOf, faultsOf, stone, closeBy }) {
  if (folder) await mkdir(folder, { recursive: true });
  const seenWith = async (wanted, measure) => {
    const seen = [];
    for (const wall of wanted) {
      const pixels = await pictureFrom(page, sightOf(wall), folder && `${folder}/${wall.place}-${photoName({ name: wall.view })}.png`);
      seen.push({ ...wall, ours: measure(pixels, sizeOf(sightOf(wall)), wall) });
    }
    return seen;
  };
  const seen = await seenWith(walls, measureOurs);
  say(heading);
  for (const wall of seen) say(`  ${lineOf(wall)}`);
  const seenBesideStone = besideStone.length === 0 ? [] : await seenWith(besideStone, stone.measureOurs);
  if (seenBesideStone.length > 0) say(stone.heading);
  for (const wall of seenBesideStone) say(`  ${stone.lineOf(wall)}`);
  const near = [];
  for (const wall of close) {
    const pixels = await pictureFrom(page, wall.sight, folder && `${folder}/close-${photoName({ name: wall.place })}.png`);
    near.push({ ...wall, pixels, size: sizeOf(wall.sight) });
  }
  const faults = [...faultsOf(seen), ...(seenBesideStone.length > 0 ? stone.faultsOf(seenBesideStone) : []), ...(near.length > 0 ? await closeBy(page, near, say) : [])];
  for (const fault of faults) say(`  FAULT ${fault}`);
  say(faults.length > 0 ? "NOT PASSED" : "PASSED");
  if (faults.length > 0) process.exitCode = 1;
}

export async function compareWalls({ things = "walls", ...check }) {
  const { isTrial, isReadingPhotos, schoolId, folder } = wantedFrom(process.argv.slice(2), check.name);
  const wanted = wallsOf(schoolId, { name: check.name, things });
  const browser = await launch();
  const page = await openMap(browser, { schoolId, pose: startOf(wanted.sightOf(wanted.walls[0])), isInspected: true, isTrial });
  await page.waitForFunction(() => window.campusInspector !== undefined);
  await page.addStyleTag({ content: ONLY_THE_CAMPUS });
  await turnTo(page, "day");
  await (isReadingPhotos ? readPhotos : lookAtOurs)(page, wanted, { ...check, folder });
  await browser.close();
}

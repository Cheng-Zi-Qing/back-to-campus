import { existsSync, readdirSync, readFileSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { photoName } from "./besideViews.mjs";
import { FEWEST_WINDOWS, glassFaults, glassOf, spreadOver, stencilOf, windowsOf } from "./glassFaults.mjs";
import { launch, moveTo, openMap, turnTo } from "./openMap.mjs";

const args = process.argv.slice(2);
const isReadingPhotos = args[0] === "--photos";
const [schoolId, folder] = isReadingPhotos ? args.slice(1) : args;
if (!schoolId || (isReadingPhotos && !folder)) throw new Error("usage: pnpm glass <school> [folder for the pictures], or pnpm glass --photos <school> <folder with photos>");
const SETTLE_MS = 4000;
const REDRAW_MS = 400;
const EVERY_NTH = 3;
const ONLY_THE_CAMPUS = "body>*:not(#stage):not(canvas){visibility:hidden!important}#stage,#stage *{visibility:visible!important}";
const golden = (name) => `schools/${schoolId}/golden/${name}.json`;
const say = (text) => process.stdout.write(`${text}\n`);
const { views: solved } = JSON.parse(readFileSync(golden("sightlines"), "utf8"));
const photoOf = ({ place, name }) => {
  const beside = `${folder}/${place}/beside`;
  const file = existsSync(beside) ? readdirSync(beside).find((found) => found.replace(/\.[a-z]+$/, "") === photoName({ name })) : undefined;
  return file && `${beside}/${file}`;
};

function wantedViews() {
  if (isReadingPhotos) return solved.map((view) => ({ ...view, view: view.name, photo: photoOf(view) })).filter(({ photo }) => photo !== undefined);
  if (!existsSync(golden("glass"))) throw new Error(`no ${golden("glass")}, see docs/MATERIALS.md`);
  return JSON.parse(readFileSync(golden("glass"), "utf8")).views.map((wanted) => {
    const found = solved.find(({ place, name }) => place === wanted.place && name === wanted.view);
    if (found === undefined) throw new Error(`no solved camera for ${wanted.place}, ${wanted.view}`);
    return { ...wanted, sight: found.sight };
  });
}

const views = wantedViews();
if (views.length === 0) throw new Error("no view to measure");
const startOf = ({ sight: { eye, compass } }) => `${eye[0]},${eye[2]},${(-compass * Math.PI) / 180},0`;
if (folder && !isReadingPhotos) await mkdir(folder, { recursive: true });
const browser = await launch();
const page = await openMap(browser, { schoolId, pose: startOf(views[0]), isInspected: true });
await page.waitForFunction(() => window.campusInspector !== undefined);
await page.addStyleTag({ content: ONLY_THE_CAMPUS });
await turnTo(page, "day");

const pixelsIn = async (bytes, { width, height }) => Uint8ClampedArray.from(Buffer.from(await page.evaluate(async ([data, wide, high]) => {
  const image = await createImageBitmap(await (await fetch(`data:;base64,${data}`)).blob());
  const context = new OffscreenCanvas(wide, high).getContext("2d");
  context.drawImage(image, 0, 0, wide, high);
  const { data: raw } = context.getImageData(0, 0, wide, high);
  let text = "";
  for (let start = 0; start < raw.length; start += 32768) text += String.fromCharCode(...raw.subarray(start, start + 32768));
  return btoa(text);
}, [bytes.toString("base64"), width, height]), "base64"));

async function pictureWith(mark, size, path) {
  await page.evaluate((wanted) => window.campusInspector.markPanes(wanted), mark);
  await page.waitForTimeout(REDRAW_MS);
  return pixelsIn(await page.screenshot({ path }), size);
}

const measured = [];
for (const wanted of views) {
  const { place, view, sight, photo } = wanted;
  const size = { width: sight.size[0], height: sight.size[1] };
  await page.setViewportSize(size);
  await moveTo(page, startOf(wanted));
  await page.evaluate((from) => window.campusInspector.standAt(from), sight);
  await page.waitForTimeout(SETTLE_MS);
  const path = folder && !isReadingPhotos ? `${folder}/${place}-${photoName({ name: view })}.png` : undefined;
  const asItIs = await pictureWith("as it is", size, path);
  const windows = windowsOf(stencilOf(await pictureWith("dark", size), await pictureWith("marked", size), size), size);
  await page.evaluate(() => window.campusInspector.markPanes("as it is"));
  if (windows.length < FEWEST_WINDOWS) {
    if (!isReadingPhotos) say(`  only ${windows.length} windows, left out: ${place}, ${view}`);
    continue;
  }
  measured.push({ place, view, month: wanted.month, ...glassOf(photo === undefined ? asItIs : await pixelsIn(readFileSync(photo), size), windows, size) });
}
await browser.close();

const rounded = (value) => (typeof value === "number" ? Number(value.toFixed(4)) : value);
if (isReadingPhotos) {
  const kept = measured.filter((_, index) => index % EVERY_NTH === 0).map((view) => Object.fromEntries(Object.entries(view).map(([key, value]) => [key, rounded(value)])));
  await writeFile(golden("glass"), `{\n  "views": [\n${kept.map((view) => `    ${JSON.stringify(view)}`).join(",\n")}\n  ]\n}\n`);
  say(`${kept.length} of ${measured.length} views written to ${golden("glass")}`);
} else {
  const line = (set, name) => {
    const { low, middle, high } = spreadOver(set, name);
    return `${middle.toFixed(3)} (${low.toFixed(3)} to ${high.toFixed(3)})`;
  };
  const seen = views.filter(({ place, view }) => measured.some((ours) => ours.place === place && ours.view === view));
  for (const [name, text] of [["light", "light of a window"], ["apart", "from window to window"], ["upper", "upper beside lower windows"], ["within", "within one window, not judged"]]) say(`${text}: photos ${line(seen, name)}, ours ${line(measured, name)}`);
  const faults = glassFaults(seen, measured);
  for (const fault of faults) say(`  FAULT ${fault}`);
  say(faults.length > 0 ? "NOT PASSED" : "PASSED");
  if (faults.length > 0) process.exitCode = 1;
}

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { launch } from "./openMap.mjs";
import { sameFaults } from "./sameFaults.mjs";

const MAP_URL = process.env.MAP_URL ?? "http://localhost:5199/map.html";
const [schoolId, mode] = process.argv.slice(2);
if (!schoolId || ![undefined, "--keep"].includes(mode)) throw new Error("usage: pnpm same <school> [--keep]");
const KEPT = `data/same/${schoolId}`;
const LOOKS = ["real", "drawn"];
const VIEWS = 3;
const SCREEN = { width: 1280, height: 720 };
const NARROW = { width: 1000, height: 640 };
const READY_MS = 60_000;
const SETTLED_MS = 6000;
const MOVED_MS = 700;
const PRESSED_MS = 900;
const WASHED_MS = 3500;
const FRAMES = 12;
const isKeeping = mode === "--keep";
if (!isKeeping && !existsSync(`${KEPT}/real.json`)) throw new Error("no pictures from before: run it with --keep on the version before the change");
const { places } = JSON.parse(readFileSync(`public/schools/${schoolId}/map.json`, "utf8"));
const views = Array.from({ length: VIEWS }, (_, index) => places[Math.floor((index * (places.length - 1)) / (VIEWS - 1))]);
const hashOf = ({ x, z, heading, pitch }) => `#${x},${z},${heading},${pitch}`;

function holdTimeAndChance() {
  const MOMENT = 1000;
  performance.now = () => MOMENT;
  Object.defineProperty(performance, "timeOrigin", { get: () => 1.7e12 });
  const nextPicture = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = (draw) => nextPicture(() => draw(MOMENT));
  let dice = 7;
  Math.random = () => (dice = (dice * 16807) % 2147483647) / 2147483647;
}

const stateOf = (page) => page.evaluate(() => JSON.stringify({
  body: { ...document.body.dataset }, address: window.location.href.split("?")[1], title: document.title, eye: window.campusInspector.eye().map((at) => at.toFixed(2)),
  buttons: ["look", "sound", "camera", "language", "minimap"].map((id) => ({ ...document.querySelector(`#${id}`).dataset })),
  isAtlasOpen: document.querySelector("#atlas").open, printed: document.querySelector("#print").childElementCount,
}));

async function record(browser, look) {
  const page = await browser.newPage({ viewport: SCREEN });
  page.on("pageerror", ({ message }) => { throw new Error(`the page failed: ${message}`); });
  await page.addInitScript(holdTimeAndChance);
  await page.goto(`${MAP_URL}?school=${schoolId}&look=${look}&inspect&film${hashOf(views[0])}`);
  await page.waitForFunction(() => document.body.dataset.embodied && document.body.dataset.grown, null, { timeout: READY_MS });
  await page.waitForTimeout(SETTLED_MS);
  const [pictures, states] = [{}, {}];
  const picture = async (name) => {
    await page.evaluate(async (count) => { for (let frame = 0; frame < count; frame++) await new Promise(requestAnimationFrame); }, FRAMES);
    pictures[`${look} ${name}`] = (await page.screenshot()).toString("base64");
  };
  for (const time of ["day", "sunset"]) {
    for (const [index, view] of views.entries()) {
      await page.evaluate((hash) => { window.location.hash = hash; }, hashOf(view));
      await page.waitForTimeout(MOVED_MS);
      await picture(`${time} ${index + 1}`);
    }
    await page.keyboard.press("KeyT");
    await page.waitForTimeout(MOVED_MS);
  }
  const drag = async () => {
    await page.mouse.move(600, 400);
    await page.mouse.down();
    await page.mouse.move(700, 430);
    await page.mouse.up();
  };
  const changeLook = async () => {
    const address = page.url();
    await page.click("#look");
    await page.waitForFunction((before) => window.location.href !== before, address, { timeout: READY_MS });
    await page.waitForTimeout(WASHED_MS);
  };
  const steps = [
    ["language key", () => page.keyboard.press("KeyL")], ["language button", () => page.click("#language")], ["sound", () => page.click("#sound")], ["drag", drag],
    ["photo", () => page.click("#camera")], ["map", () => page.click("#minimap")], ["map closed", () => page.keyboard.press("Escape")],
    ["narrow window", () => page.setViewportSize(NARROW)], ["wide window", () => page.setViewportSize(SCREEN)], ["other look", changeLook],
  ];
  for (const [step, act] of steps) {
    await act();
    await page.waitForTimeout(PRESSED_MS);
    states[`${look}: ${step}`] = await stateOf(page);
  }
  await picture("in the other look");
  await page.close();
  return { pictures, states };
}

const differenceIn = (page, before, after) => page.evaluate(async (both) => {
  let width = 0;
  const [one, other] = await Promise.all(both.map(async (base64) => {
    const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${base64}`)).blob());
    const pen = new OffscreenCanvas(picture.width, picture.height).getContext("2d");
    pen.drawImage(picture, 0, 0);
    width = picture.width;
    return pen.getImageData(0, 0, picture.width, picture.height).data;
  }));
  if (one.length !== other.length) return { pixels: one.length / 4, most: 255, at: [] };
  let [pixels, most, worst] = [0, 0, []];
  for (let at = 0; at < one.length; at += 4) {
    const apart = Math.max(...[0, 1, 2].map((part) => Math.abs(one[at + part] - other[at + part])));
    pixels += apart > 0 ? 1 : 0;
    if (apart > most) [most, worst] = [apart, [(at / 4) % width, Math.floor(at / 4 / width)]];
  }
  return { pixels, most, at: worst };
}, [before, after]);

const browser = await launch();
const records = await Promise.all(LOOKS.map((look) => record(browser, look)));
if (isKeeping) {
  mkdirSync(KEPT, { recursive: true });
  LOOKS.forEach((look, index) => writeFileSync(`${KEPT}/${look}.json`, JSON.stringify(records[index])));
  process.stdout.write(`kept ${records.flatMap(({ pictures }) => Object.keys(pictures)).length} pictures; make the change, then run pnpm same ${schoolId}\n`);
} else {
  const page = await browser.newPage();
  const compared = { pictures: [], states: [] };
  for (const [index, look] of LOOKS.entries()) {
    const kept = JSON.parse(readFileSync(`${KEPT}/${look}.json`, "utf8"));
    for (const [name, after] of Object.entries(records[index].pictures)) compared.pictures.push({ name, ...(await differenceIn(page, kept.pictures[name], after)) });
    for (const [step, after] of Object.entries(records[index].states)) compared.states.push({ step, before: kept.states[step], after });
  }
  const faults = sameFaults(compared);
  for (const { name, pixels, most, at } of compared.pictures) process.stdout.write(`  ${name}: ${pixels} pixels differ${pixels > 0 ? `, by up to ${most} of 255, most at ${at.join(",")}` : ""}\n`);
  for (const fault of faults) process.stdout.write(`FAULT ${fault}\n`);
  process.stdout.write(`${faults.length === 0 ? "PASSED" : "NOT PASSED"}\n`);
  process.exitCode = faults.length === 0 ? 0 : 1;
}
await browser.close();

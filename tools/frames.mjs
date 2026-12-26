import { readFileSync } from "node:fs";
import { frameFaults, heaviest, middleOne, spreadOut } from "./frameFaults.mjs";
import { launch, moveTo, openMap, turnTo } from "./openMap.mjs";

const [schoolId, placeName] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm frames <school> [place]");
const APART = 160;
const everyPlace = JSON.parse(readFileSync(`public/schools/${schoolId}/map.json`, "utf8")).places;
const places = placeName === undefined ? spreadOut(everyPlace, APART) : everyPlace.filter(({ name }) => name === placeName);
if (places.length === 0) throw new Error(`no place is called ${placeName}`);
const HEADINGS = [0, 1.57, 3.14, 4.71];
const ABOVE = 60;
const MEASURED = placeName === undefined ? 2 : 1;
const BROKEN_DOWN = 1;
const FRAMES = 12;
const ROUNDS = 5;
const PARTS = ["terrain", "grass", "trees", "plain buildings", "crafted buildings", "roofs", "streets", "water", "small things", "shadows"];
const EFFECT_PAIRS = 5;
const SURVEY_PAGES = 2;
const SETTLE_MS = 200;
const SETTLING_FRAMES = 14;
const SCREEN_SHARPNESS = 1.5;
const say = (text) => process.stdout.write(`${text}\n`);

const draw = (page, frames, without) => page.evaluate(([part, count]) => window.campusInspector.frame(part ?? undefined, count), [without, frames]);

const look = (page, { heading, lift }) => page.evaluate(async ([compass, up, frames]) => {
  const nextPicture = () => new Promise((resolve) => requestAnimationFrame(resolve));
  window.campusInspector.standAt(undefined);
  await nextPicture();
  const [x, y, z] = window.campusInspector.eye();
  window.campusInspector.standAt({ eye: [x, y + up, z], compass, pitch: 0, fov: 58, size: [0, 0] });
  for (let count = 0; count < frames; count++) await nextPicture();
}, [(-heading * 180) / Math.PI, lift, SETTLING_FRAMES]);

async function standAt(page, { x, z }) {
  await moveTo(page, `${x},${z},0,0`);
  await page.waitForTimeout(SETTLE_MS);
}

const browser = await launch();
const openPage = () => openMap(browser, { schoolId, pose: "0,0,0,0", isInspected: true, prepare: (opened) => opened.addInitScript((sharpness) => Object.defineProperty(window, "devicePixelRatio", { get: () => sharpness }), SCREEN_SHARPNESS) });

async function survey(page, share) {
  const views = [];
  for (const place of share) {
    await standAt(page, place);
    for (const view of [...HEADINGS.map((heading) => ({ heading, lift: 0 })), { heading: place.heading, lift: ABOVE }]) {
      await look(page, view);
      views.push({ place: `${place.name}${view.lift > 0 ? " from above" : ""}`, x: place.x, z: place.z, view, ...(await draw(page, 1)) });
    }
  }
  return views;
}

const pages = await Promise.all(Array.from({ length: Math.min(SURVEY_PAGES, places.length) }, openPage));
const seen = (await Promise.all(pages.map((page, turn) => survey(page, places.filter((_, index) => index % pages.length === turn))))).flat();
const [page, ...others] = pages;
await Promise.all(others.map((other) => other.close()));
const middle = middleOne(seen);
say(`${seen.length} views of ${places.length} places drawn once, the middle one has ${middle.calls} objects and ${(middle.triangles / 1e6).toFixed(1)} million triangles; the heaviest measured:`);
const measured = [];
for (const time of ["day", "sunset"]) {
  await turnTo(page, time);
  for (const spot of [...heaviest(seen, MEASURED), middle]) {
    await standAt(page, spot);
    await look(page, spot.view);
    const rounds = [];
    for (let round = 0; round < ROUNDS; round++) rounds.push(await draw(page, FRAMES));
    const best = rounds.reduce((quickest, round) => (round.milliseconds < quickest.milliseconds ? round : quickest));
    measured.push({ place: spot.place, time, ...best });
    say(`  ${best.milliseconds.toFixed(1)} ms  ${best.calls} objects  ${(best.triangles / 1e6).toFixed(1)} million triangles  ${spot.place}, ${time}  (${spot.x},${spot.z},${spot.view.heading})`);
  }
}
await turnTo(page, "day");
for (const spot of [...heaviest(seen, BROKEN_DOWN), middle]) {
  await standAt(page, spot);
  await look(page, spot.view);
  const whole = await draw(page, 1);
  say(`${spot.place} by day, what each part adds to ${whole.calls} objects and ${(whole.triangles / 1e6).toFixed(1)} million triangles:`);
  for (const part of PARTS) {
    const rest = await draw(page, 1, part);
    say(`  ${part.padEnd(18)} ${String(whole.calls - rest.calls).padStart(5)} objects  ${((whole.triangles - rest.triangles) / 1e6).toFixed(2).padStart(6)} million triangles`);
  }
  for (const effect of await page.evaluate(() => window.campusInspector.effects())) {
    const { whole: before, saved } = await page.evaluate(([name, pairs]) => window.campusInspector.saving(name, pairs), [effect, EFFECT_PAIRS]);
    say(`  without ${effect.padEnd(16)} ${saved.toFixed(1).padStart(5)} of ${before.toFixed(1)} ms saved`);
  }
}
await browser.close();
const faults = frameFaults(measured);
for (const fault of faults) say(`  FAULT ${fault}`);
say(faults.length > 0 ? "NOT PASSED" : "PASSED");
if (faults.length > 0) process.exitCode = 1;

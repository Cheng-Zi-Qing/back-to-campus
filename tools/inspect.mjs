import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { saveContactSheet } from "./contactSheet.mjs";
import { loadingDocksOf, withoutLoadingDocks } from "./loadingDocks.mjs";
import { launch, moveTo, openMap, turnTo } from "./openMap.mjs";
import { areaOfPlace } from "./placeArea.mjs";
import { QUESTIONS, guesses, openQuestions } from "./photoAnswers.mjs";
import { namedPhotos, readPhotoIndexes } from "./localPhotos.mjs";
import { insideViews } from "./insideViews.mjs";
import { fourSides, streetViewLink } from "./streetView.mjs";
import { meanColors } from "./measureColor.mjs";
import { surfaceFaults } from "./surfaceFaults.mjs";

const [schoolId, target, folder] = process.argv.slice(2);
if (!schoolId || !target || !folder) throw new Error('usage: pnpm inspect <school> <place id, or x,z,meters> <folder outside the project>');
const MARGIN = 15;
const CELLS_PER_METER = 2;
const SETTLE_MS = 1500;
const PYTHON = ["run", "-q", "--no-project", "--python", "3.12", "--with-requirements", "factory/requirements.txt", "python"];
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));
const say = (text) => process.stdout.write(`${text}\n`);

const viewsFile = `schools/${schoolId}/references/${target}_views.json`;
const { center } = readJson(`schools/${schoolId}/school.json`);
const spot = target.split(",").map(Number);
const isSpot = spot.length === 3 && spot.every(Number.isFinite);
const kept = existsSync(viewsFile) ? readJson(viewsFile) : undefined;
const patch = findPatch();
const sides = kept ?? (isSpot ? undefined : { views: fourSides(inner(patch)) });
mkdirSync(folder, { recursive: true });

function inner({ west, east, north, south }) {
  return { west: west + MARGIN, east: east - MARGIN, north: north + MARGIN, south: south - MARGIN };
}

function nameOf(placeId) {
  return readJson(`schools/${schoolId}/places.json`).places.find(({ id }) => id === placeId)?.name ?? placeId;
}

function findPatch() {
  if (isSpot) return { west: Math.floor(spot[0] - spot[2]), east: Math.ceil(spot[0] + spot[2]), north: Math.floor(spot[1] - spot[2]), south: Math.ceil(spot[1] + spot[2]) };
  if (kept?.area !== undefined) return kept.area;
  const place = readJson(`schools/${schoolId}/places.json`).places.find(({ id }) => id === target);
  const area = place && areaOfPlace(place, readJson(`public/schools/${schoolId}/map.json`).buildings, MARGIN);
  if (area === undefined) throw new Error(`${target} is no place in places.json with a building, and ${viewsFile} gives no area`);
  return area;
}

const photosAt = `data/raw/photos/${schoolId}/${target}`;
function photoOf({ name, photo }) {
  mkdirSync(photosAt, { recursive: true });
  const saved = readdirSync(photosAt).find((file) => file.replace(/\.\w+$/, "") === name);
  if (saved !== undefined) return readFileSync(`${photosAt}/${saved}`);
  if (photo === undefined) return undefined;
  execFileSync("curl", ["-fsSL", "-m", "40", "-A", "campus-map-fetch/1.0", "-o", `${photosAt}/${name}.jpg`, photo]);
  return readFileSync(`${photosAt}/${name}.jpg`);
}

const browser = await launch();
const middle = `${(patch.west + patch.east) / 2},${(patch.north + patch.south) / 2},0,0`;
const page = await openMap(browser, { schoolId, pose: middle, isInspected: true });
await page.waitForFunction(() => window.campusInspector !== undefined);
const [heights, faults] = await page.evaluate(([area, perMeter]) => [window.campusInspector.heights(area, perMeter), window.campusInspector.faults(area)], [patch, CELLS_PER_METER]);
writeFileSync(`${folder}/model.json`, JSON.stringify({ patch, cellsPerMeter: CELLS_PER_METER, heights }));
const known = new Set((sides?.views ?? []).map(({ name }) => name));
const added = sides === undefined ? [] : insideViews({ patch, cellsPerMeter: CELLS_PER_METER, heights }).filter(({ name }) => !known.has(name));
const comparison = sides && { ...sides, views: [...sides.views, ...added] };
if (comparison !== undefined && (kept === undefined || added.length > 0)) writeFileSync(viewsFile, `${JSON.stringify(comparison, null, 2)}\n`);
const photos = new Map((comparison?.views ?? []).map((view) => [view.name, photoOf(view)]));
const [seen, unseen] = [true, false].map((hasPhoto) => (comparison?.views ?? []).filter(({ name }) => (photos.get(name) !== undefined) === hasPhoto));
const surfaces = seen.length > 0 ? await savePairs(seen) : [];
await browser.close();
const scan = JSON.parse(execFileSync("uv", [...PYTHON, "factory/compare_scan.py", schoolId, `${folder}/model.json`, folder], { env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } }).toString().trim().split("\n").at(-1));

async function savePairs(views) {
  await page.addStyleTag({ content: "body>*:not(#stage):not(canvas){visibility:hidden!important}#stage,#stage *{visibility:visible!important}" });
  await turnTo(page, "day");
  const shots = [];
  const measured = [];
  for (const view of views) {
    await moveTo(page, [view.x, view.z, view.heading, view.pitch].join(","));
    await page.waitForTimeout(SETTLE_MS);
    const ours = await page.screenshot();
    const boxesOf = (side) => (view.surfaces ?? []).map((surface) => ({ name: surface.name, box: surface[side] }));
    shots.push({ label: `${view.name}: photo`, image: photos.get(view.name), boxes: boxesOf("photo") }, { label: `${view.name}: ours`, image: ours, boxes: boxesOf("ours") });
    measured.push(...(await measureSurfaces(view, ours)));
  }
  await saveContactSheet(browser, shots, `${folder}/pairs.jpg`);
  return measured;
}

async function measureSurfaces(view, ours) {
  const parts = view.surfaces ?? [];
  if (parts.length === 0) return [{ view: view.name, name: "walls, glass, roof, ground" }];
  const inPhoto = await meanColors(browser, photos.get(view.name), parts.map(({ photo }) => photo));
  const inOurs = await meanColors(browser, ours, parts.map((part) => part.ours));
  return parts.map(({ name, isOtherLight }, index) => ({ view: view.name, name, isOtherLight, seen: inPhoto[index], ours: inOurs[index] }));
}

say(`1. Compared with the laser scan${scan.skipped ? `: NOT CHECKED, ${scan.skipped}` : `, numbers as in ${folder}/scan.jpg (scan, ours, aerial)`}`);
const differences = scan.differences ?? [];
for (const [index, { kind, x, z, area, scanned, modelled, reason }] of differences.entries()) say(`  ${index + 1}. ${kind === "missing" ? "MISSING in ours" : "ONLY in ours"} at ${x},${z}: ${area} m2, scan ${scanned} m, ours ${modelled} m${reason ? `  (known: ${reason})` : ""}`);
say("2. Floating, poking through, standing inside walls");
for (const { kind, x, z, detail } of withoutLoadingDocks(faults, loadingDocksOf(schoolId))) say(`  ${kind} at ${x.toFixed(1)},${z.toFixed(1)}: ${detail}`);
const open = openQuestions({ views: seen });
say(`3. Compared with photos${comparison === undefined ? ": NOT CHECKED, a bare spot has no photos; name a place" : seen.length > 0 ? `, side by side in ${folder}/pairs.jpg` : ""}, answers go into ${viewsFile}`);
for (const view of unseen) say(`  ${view.name}: NO PHOTO. Look for a public one first; else ask the user to open Google Street View and save a screenshot as ${photosAt}/${view.name}.jpg\n    ${streetViewLink(view, center)}`);
if (unseen.length > 0 && !isSpot) for (const { file, title } of namedPhotos(readPhotoIndexes(), nameOf(target))) say(`  LOOK FIRST at ${file}: ${title}`);
for (const key of new Set(open.filter(({ state }) => state === "not answered").map((question) => question.key))) say(`  ${key}: ${QUESTIONS[key]}`);
for (const { view, key, state } of open) say(`  ${view}, ${key}: ${state}`);
for (const { view, key, state } of guesses({ views: seen })) say(`  ${view}, ${key}: ${state}`);

const offColor = surfaceFaults(surfaces);
say(`4. Colors of the surfaces measured in the photo and in ours, boxes in "surfaces" of ${viewsFile}`);
for (const { view, name, seen: inPhoto, ours } of surfaces.filter(({ seen: inPhoto }) => inPhoto !== undefined)) say(`  ${view}, ${name}: photo ${inPhoto}, ours ${ours}`);
for (const { view, name, detail } of offColor) say(`  FAULT ${view}, ${name}: ${detail}`);

const unexplained = differences.filter(({ reason }) => reason === null).length;
const isPassed = !scan.skipped && comparison !== undefined && unexplained + faults.length + open.length + unseen.length + offColor.length === 0;
say(isPassed ? "PASSED" : `NOT PASSED: ${unexplained} differences without a reason, ${faults.length} placement faults, ${open.length} photo questions open, ${unseen.length} sides without a photo, ${offColor.length} surfaces off color or not measured`);
process.exitCode = isPassed ? 0 : 1;

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readSchool, startLoader } from "./craftedParts.mjs";
import { launch, openMap } from "./openMap.mjs";
import { areaOfPlace } from "./placeArea.mjs";
import { fieldFaults, guessedOpenings, marginFaults, uncheckedPlaces } from "./proportionFaults.mjs";

const [schoolId, wanted] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm proportions <school> [place id]");
const MARGIN = 8;
const CELLS_PER_METER = 2;
const PYTHON = ["run", "-q", "--no-project", "--python", "3.12", "--with-requirements", "factory/requirements.txt", "python"];
const home = `schools/${schoolId}`;
const readJson = (file, missing) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : missing);

const { map } = readSchool(schoolId);
const { places } = readJson(`${home}/places.json`);
const { cases: goldenFields } = readJson(`${home}/golden/fields.json`, { cases: [] });
const chosen = places.filter(({ id, detail }) => detail === "crafted" && (wanted === undefined || id === wanted));
if (chosen.length === 0) throw new Error(`no place made by hand called ${wanted}`);
const checklistOf = ({ id }) => `${home}/references/${id}.md`;
const scored = new Set(Object.keys(readJson(`${home}/score.json`, { places: {} }).places));

const server = await startLoader();
const { openStates } = await server.ssrLoadModule("/src/world/buildingChecks.ts");
const drawnFields = await loadFields();
await server.close();

async function loadFields() {
  const files = existsSync(`${home}/landmarks`) ? readdirSync(`${home}/landmarks`).filter((file) => /Field\.ts$/.test(file)) : [];
  const modules = await Promise.all(files.map((file) => server.ssrLoadModule(`/${home}/landmarks/${file}`)));
  return new Map(modules.flatMap(({ FIELD }) => (FIELD === undefined ? [] : [[FIELD.place, FIELD]])));
}

const rows = chosen.flatMap((place) => {
  const patch = areaOfPlace(place, map.buildings, MARGIN);
  const golden = goldenFields.find((field) => field.place === place.id);
  const seenField = golden && { center: { x: golden.center[0], z: golden.center[1] }, wide: golden.wide, long: golden.long };
  return patch === undefined ? [] : [{ id: place.id, patch, cellsPerMeter: CELLS_PER_METER, seenField, drawnField: drawnFields.get(place.id) }];
});
const browser = await launch();
const page = await openMap(browser, { schoolId, pose: "0,0,0,0", isInspected: true });
await page.waitForFunction(() => window.campusInspector !== undefined);
const measured = [];
for (const row of rows) measured.push({ ...row, heights: await page.evaluate(([area, perMeter]) => window.campusInspector.heights(area, perMeter), [row.patch, CELLS_PER_METER]) });
await browser.close();
const folder = mkdtempSync(join(tmpdir(), "campus-proportions-"));
writeFileSync(join(folder, "model.json"), JSON.stringify(measured));
const answer = JSON.parse(execFileSync("uv", [...PYTHON, "factory/proportions.py", schoolId, join(folder, "model.json")], { env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" }, maxBuffer: 1 << 26 }).toString().trim().split("\n").at(-1));
rmSync(folder, { recursive: true });

const say = (text) => process.stdout.write(`${text}\n`);
if (answer.skipped) say("no laser scan on this computer: gaps and margins were NOT CHECKED");
const faults = [
  ...uncheckedPlaces(chosen, { scored, checklists: new Set(chosen.filter((place) => existsSync(checklistOf(place))).map(({ id }) => id)) }),
  ...goldenFields.filter(({ place }) => chosen.some(({ id }) => id === place)).flatMap((golden) => fieldFaults(golden, drawnFields.get(golden.place))),
  ...chosen.flatMap((place) => {
    const { gaps = [], margins = [], hollows = [], masts = [], openings = [] } = answer.places?.[place.id] ?? {};
    const guesses = existsSync(checklistOf(place)) ? guessedOpenings(openStates(readFileSync(checklistOf(place), "utf8"))) : [];
    return [
      ...marginFaults(place.name, margins),
      ...gaps.map(({ x, z, area, depth }) => `${place.name}: a gap at ${x},${z} that the scan does not have, ${area} m2 and ${depth} m deep`),
      ...hollows.map(({ kind, x, z, area, scanned, modelled }) => `${place.name}: ${kind === "missing" ? "something stands there but not in ours" : "ours stands where there is nothing"} at ${x},${z}: ${area} m2, scan ${scanned} m, ours ${modelled} m`),
      ...masts.map(({ x, z, top, base }) => `${place.name}: a mast at ${x},${z} is missing, from ${base} up to ${top} m`),
      ...openings.map(({ x, z, area, depth }) => `${place.name}: an opening at ${x},${z} is missing, ${area} m2 and ${depth} m deep`),
      ...guesses.map(({ side, part }) => `${place.name}: ${side} ${part} was guessed, look at it in Street View`),
    ];
  }),
];
say(`${chosen.length} places made by hand looked at`);
for (const fault of faults) say(`  FAULT ${fault}`);
say(faults.length > 0 ? "NOT PASSED" : "PASSED");
process.exitCode = faults.length > 0 ? 1 : 0;

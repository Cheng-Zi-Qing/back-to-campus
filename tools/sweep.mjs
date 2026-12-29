import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadingDocksOf, withoutLoadingDocks } from "./loadingDocks.mjs";
import { launch, openMap } from "./openMap.mjs";
import { areaOfPlace } from "./placeArea.mjs";
import { plainBuildings } from "./scores.mjs";
import { countSheets } from "./sheetCount.mjs";
import { entrancesOf, knownWays, openWays } from "./openWays.mjs";

const MARGIN = 8;
const CELLS_PER_METER = 2;
const RULES = ["factory/compare_scan.py", "factory/score_scan.py", "src/inspect/inspector.ts", "src/inspect/placement.ts", "src/inspect/topView.ts", "src/inspect/walkways.ts", "tools/loadingDocks.mjs", "tools/openWays.mjs", "tools/scores.mjs"];
const PYTHON = ["run", "-q", "--no-project", "--python", "3.12", "--with-requirements", "factory/requirements.txt", "python"];
const readJson = (file) => JSON.parse(readFileSync(file, "utf8"));

function patchesOf(schoolId) {
  const { places } = readJson(`schools/${schoolId}/places.json`);
  const { buildings } = readJson(`public/schools/${schoolId}/map.json`);
  const made = places.filter(({ detail }) => detail === "crafted").flatMap((place) => {
    const patch = areaOfPlace(place, buildings, MARGIN);
    return patch === undefined ? [] : [{ id: place.id, patch }];
  });
  const folder = `schools/${schoolId}/references`;
  const areas = (existsSync(folder) ? readdirSync(folder) : []).filter((file) => file.endsWith("_views.json")).flatMap((file) => {
    const { area } = readJson(`${folder}/${file}`);
    return area === undefined ? [] : [{ id: file.replace("_views.json", ""), patch: area }];
  });
  return [...made, ...areas];
}

export async function sweep(schoolId) {
  const patches = patchesOf(schoolId);
  const counting = countSheets(schoolId);
  counting.catch(() => undefined);
  const browser = await launch();
  const page = await openMap(browser, { schoolId, pose: "0,0,0,0", isInspected: true });
  await page.waitForFunction(() => window.campusInspector !== undefined);
  const docks = loadingDocksOf(schoolId);
  const rows = [];
  for (const { id, patch } of patches) {
    const [heights, placement] = await page.evaluate(([area, perMeter]) => [window.campusInspector.heights(area, perMeter), window.campusInspector.faults(area)], [patch, CELLS_PER_METER]);
    rows.push({ id, patch, cellsPerMeter: CELLS_PER_METER, heights, placement: withoutLoadingDocks(placement, docks) });
  }
  const campus = readJson(`public/schools/${schoolId}/map.json`);
  const ways = openWays(await page.evaluate(() => window.campusInspector.walkways()), knownWays(schoolId), entrancesOf(campus), campus.areaMeters);
  await browser.close();
  const folder = mkdtempSync(join(tmpdir(), "campus-score-"));
  const file = join(folder, "model.json");
  writeFileSync(file, JSON.stringify(rows));
  const answer = execFileSync("uv", [...PYTHON, "factory/score_scan.py", schoolId, file], { env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" }, maxBuffer: 1 << 26 }).toString();
  rmSync(folder, { recursive: true });
  const { places = {}, skipped = false } = JSON.parse(answer.trim().split("\n").at(-1));
  const rules = createHash("sha256").update(RULES.map((rule) => readFileSync(rule, "utf8")).join("\n")).digest("hex").slice(0, 12);
  return { rules: skipped ? `${rules}-without-scan` : rules, sheets: await counting, plain: plainBuildings(readJson(`public/schools/${schoolId}/map.json`).buildings), places: { ...Object.fromEntries(rows.map(({ id, placement }) => [id, { faults: places[id] ?? [], placement }])), ways: { faults: [], placement: ways } } };
}

import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { turnToDay } from "./fromAbove.mjs";
import { crownSpots, leafFaults } from "./leafFaults.mjs";
import { launch, openMap } from "./openMap.mjs";
import { middleColor } from "./streetFaults.mjs";

const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm trees <school>");
const CROWNS_LOOKED_AT = 400;
const CROWN_SQUARE = { meters: 3, cells: 6 };
const goldenFile = `schools/${schoolId}/golden/leaves.json`;
const golden = existsSync(goldenFile) ? JSON.parse(readFileSync(goldenFile, "utf8")) : undefined;
const browser = await launch();
const page = await openMap(browser, { schoolId, pose: "0,0,0,0", isInspected: true });
await page.waitForFunction(() => window.campusInspector !== undefined);
const crowns = await page.evaluate(() => window.campusInspector.crowns());
const colored = golden === undefined ? [] : await seenFromAbove();
await browser.close();
const folder = mkdtempSync(join(tmpdir(), "campus-trees-"));
const file = join(folder, "crowns.json");
writeFileSync(file, JSON.stringify(crowns));
const { status } = spawnSync("uv", ["run", "-q", "--no-project", "--python", "3.12", "--with-requirements", "factory/requirements.txt", "python", "factory/tree_shapes.py", schoolId, file], { stdio: "inherit", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
rmSync(folder, { recursive: true });
const leavesWrong = golden === undefined ? [] : leafFaults(colored, { season: golden.season, hues: golden.cases[0].hues });
process.stdout.write(golden === undefined ? `leaf colors not judged: there is no ${goldenFile}\n` : `${colored.length} broadleaf crowns seen from above, judged against ${golden.season} (${goldenFile})\n`);
for (const fault of leavesWrong) process.stdout.write(`  FAULT ${fault}\n`);
process.stdout.write(leavesWrong.length > 0 ? "LEAVES NOT PASSED\n" : "LEAVES PASSED\n");
process.exitCode = status !== 0 || leavesWrong.length > 0 ? 1 : 0;

async function seenFromAbove() {
  await turnToDay(page);
  const { trees } = JSON.parse(readFileSync(`public/schools/${schoolId}/map.json`, "utf8"));
  const spots = crownSpots(trees, CROWNS_LOOKED_AT);
  const patches = await page.evaluate(([places, square]) => window.campusInspector.colors(places, square), [spots, CROWN_SQUARE]);
  return spots.map((spot, index) => ({ ...spot, color: middleColor(patches[index]) }));
}

import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { launch, openMap } from "./openMap.mjs";

const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm trees <school>");
const browser = await launch();
const page = await openMap(browser, { schoolId, pose: "0,0,0,0", isInspected: true });
await page.waitForFunction(() => window.campusInspector !== undefined);
const crowns = await page.evaluate(() => window.campusInspector.crowns());
await browser.close();
const folder = mkdtempSync(join(tmpdir(), "campus-trees-"));
const file = join(folder, "crowns.json");
writeFileSync(file, JSON.stringify(crowns));
const { status } = spawnSync("uv", ["run", "-q", "--no-project", "--python", "3.12", "--with-requirements", "factory/requirements.txt", "python", "factory/tree_shapes.py", schoolId, file], { stdio: "inherit", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
rmSync(folder, { recursive: true });
process.exitCode = status ?? 1;

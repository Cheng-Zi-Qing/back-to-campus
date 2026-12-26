import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { takeTurn } from "./browserTurn.mjs";
import { LAUNCH_ARGS, openMap } from "./openMap.mjs";
import { gpuProcessOf, resetFaults } from "./recoverFaults.mjs";

const [schoolId, folder, pose = "-40,30,-1.2,0.1"] = process.argv.slice(2);
if (!schoolId || !folder) throw new Error("usage: pnpm recover <school> <folder for the two pictures> [x,z,heading,pitch]");
mkdirSync(folder, { recursive: true });
const SETTLE_MS = 1500;
const BACK_MS = 45_000;
const home = mkdtempSync(join(tmpdir(), "recover-"));
await takeTurn();
const browser = await chromium.launchPersistentContext(home, { channel: "chrome", headless: true, args: LAUNCH_ARGS });

const lookOf = async (page, name) => {
  await page.waitForTimeout(SETTLE_MS);
  const picture = (await page.screenshot({ path: join(folder, `${name}.png`) })).toString("base64");
  return page.evaluate(async (encoded) => {
    const [columns, rows] = [32, 18];
    const bitmap = await createImageBitmap(await (await fetch(`data:image/png;base64,${encoded}`)).blob());
    const context = new OffscreenCanvas(columns, rows).getContext("2d");
    context.drawImage(bitmap, 0, 0, columns, rows);
    return [...context.getImageData(0, 0, columns, rows).data].filter((_, index) => index % 4 !== 3);
  }, picture);
};

const page = await openMap(browser, { schoolId, pose, isResetExpected: true });
const before = await lookOf(page, "before");
const gpu = gpuProcessOf(execFileSync("ps", ["-axo", "pid=,command="], { encoding: "utf8" }), home);
process.kill(gpu);
await page.waitForTimeout(SETTLE_MS);
await page.waitForFunction(() => document.body.dataset.lighting && document.body.dataset.grown, undefined, { timeout: BACK_MS });
const faults = resetFaults(before, await lookOf(page, "after"));
await browser.close();
rmSync(home, { recursive: true, force: true });
process.stdout.write(["graphics process ended once, the same view compared before and after", ...faults.map((fault) => `  FAULT ${fault}`), faults.length === 0 ? "PASSED" : "NOT PASSED", ""].join("\n"));
process.exitCode = faults.length === 0 ? 0 : 1;

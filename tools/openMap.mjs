import { chromium } from "playwright-core";
import { takeTurn } from "./browserTurn.mjs";
import { watchForLoss } from "./lostBrowser.mjs";
import { mapUrl } from "./mapUrl.mjs";

const MAP_URL = mapUrl();
const READY_MS = 180_000;
const DRAWING_FAILURE = /Shader Error|Context Lost/i;

export const LAUNCH_ARGS = ["--use-angle=metal", "--enable-gpu", "--no-proxy-server"];

export async function launch(extra = []) {
  await takeTurn();
  return watchForLoss(await chromium.launch({ channel: "chrome", headless: true, args: [...LAUNCH_ARGS, ...extra] }));
}

export async function openMap(browser, { pose, schoolId = process.env.SCHOOL_ID ?? "ui", look = "real", isInspected = false, hasFigure = false, isTrial = false, isResetExpected = false, prepare = async () => {} }) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 810 } });
  await page.setViewportSize({ width: 1440, height: 810 });
  page.on("pageerror", (error) => process.stderr.write(`page error: ${error.message}\n`));
  page.on("console", (message) => {
    if (isResetExpected || !DRAWING_FAILURE.test(message.text())) return;
    process.exitCode = 1;
    process.stderr.write(`drawing failed, pictures are not usable: ${message.text().slice(0, 120)}\n`);
  });
  await prepare(page);
  await page.goto(`${MAP_URL}?school=${schoolId}&look=${look}${isInspected ? "&inspect" : ""}${hasFigure ? "" : "&eyes"}${isTrial ? "&trial=materials" : ""}#${pose}`);
  await page.waitForFunction(() => document.body.dataset.lighting && document.body.dataset.grown, undefined, { timeout: READY_MS });
  return page;
}

export const moveTo = (page, pose) => page.evaluate((hash) => { window.location.hash = hash; }, pose);

export async function turnTo(page, time) {
  if (await page.evaluate((wanted) => document.body.dataset.lighting !== wanted, time)) await page.keyboard.press("KeyT");
  await page.waitForFunction((wanted) => document.body.dataset.lighting === wanted, time);
}

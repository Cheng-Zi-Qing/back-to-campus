import { launch, openMap } from "./openMap.mjs";
import { cloudWarmth, colorFault, colorLeft, hazeFault, shadowFault, sunFault, sunShownShare } from "./skyFaults.mjs";

const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm sky <school>");
const MOMENTS = Array.from({ length: 24 }, (_, index) => index * 94);
const HIGH_METERS = 60;
const RISE_MS = 15_000;
const percent = (share) => `${Math.round(share * 100)}%`;

const browser = await launch();
const hazeSeen = (page) => page.evaluate(() => window.campusInspector.haze());

async function lookUp(look) {
  const page = await openMap(browser, { schoolId, pose: "0,0,0,0", look, isInspected: true });
  await page.waitForFunction(() => window.campusInspector !== undefined);
  const times = [];
  for (const time of ["sunset", "day"]) {
    if (await page.evaluate((wanted) => document.body.dataset.lighting !== wanted, time)) await page.keyboard.press("Space");
    await page.waitForFunction((wanted) => document.body.dataset.lighting === wanted, time);
    const moments = await page.evaluate((seconds) => seconds.map((second) => window.campusInspector.sky(second)), MOMENTS);
    times.push({ look, time, moments, hazes: [await hazeSeen(page)], shadowsOff: await page.evaluate(() => window.campusInspector.shadowsOff()) });
  }
  await page.keyboard.down("KeyE");
  await page.waitForFunction((meters) => window.campusInspector.haze().height > meters, HIGH_METERS, { timeout: RISE_MS });
  await page.keyboard.up("KeyE");
  times.at(-1).hazes.push(await hazeSeen(page));
  await page.close();
  return times;
}

const seen = (await Promise.all(["real", "drawn"].map(lookUp))).flat();
await browser.close();
for (const { look, time, moments, hazes, shadowsOff } of seen) {
  const faults = [sunFault(moments), shadowFault(shadowsOff), look === "drawn" && time === "sunset" ? colorFault(moments) : undefined, ...hazes.map(hazeFault)].filter(Boolean);
  const warmth = look === "real" ? "not judged, the clouds are a photograph" : cloudWarmth(moments).map(({ from, warmth: value }) => `${from}° ${value.toFixed(2)}`).join(", ");
  process.stdout.write(`${look} ${time}: sun shown ${percent(sunShownShare(moments))}, light ${shadowsOff.toFixed(1)}° from the sun, cloud warmth from the sun outward ${warmth || "not enough clouds"}, color left at 500 m ${hazes.map(({ density, height }) => `${percent(colorLeft(density))} from ${Math.round(height)} m up`).join(", ")}\n`);
  for (const fault of faults) process.stdout.write(`  FAULT ${fault}\n`);
  if (faults.length > 0) process.exitCode = 1;
}
process.stdout.write(process.exitCode ? "NOT PASSED\n" : "PASSED\n");

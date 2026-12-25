import { launch, moveTo, openMap, turnTo } from "./openMap.mjs";
import { cloudWarmth, colorFault, colorLeft, hazeFault, mirrorDifference, mirrorFault, shadowFault, sunFault, sunShownShare } from "./skyFaults.mjs";
import { burningShare, cloudLight, patchOf, blackShare, streakedShare, sunsetFaults, warmHighShare } from "./sunsetFaults.mjs";

const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm sky <school>");
const MOMENTS = Array.from({ length: 24 }, (_, index) => index * 94);
const HIGH_METERS = 60;
const RISE_MS = 40_000;
const percent = (share) => `${Math.round(share * 100)}%`;

const browser = await launch();
const hazeSeen = (page) => page.evaluate(() => window.campusInspector.haze());

const LOOK_AT_LOW_SKY = 0.2;
const LOOK_DOWN = -0.8;
const LOOK_AT_HORIZON = 0.07;
const LOOK_AHEAD = 0;
const STREAK_BAND = 56;
const PATCH = { x: 240, y: 60, width: 960, height: 360 };
const UNDER_SKY = { x: 240, y: 330, width: 960, height: 360 };
const SHRUNK = { width: 96, height: 36 };

async function rise(page) {
  await page.waitForFunction((meters) => window.campusInspector.haze().height < meters, HIGH_METERS, { timeout: RISE_MS });
  await page.keyboard.down("Space");
  await page.waitForFunction((meters) => window.campusInspector.haze().height > meters, HIGH_METERS, { timeout: RISE_MS });
  await page.keyboard.up("Space");
}

async function pixelsSeen(page, pitch, { isHigh = false, turned = 0, clip = PATCH, size = SHRUNK } = {}) {
  const { place, heading } = await page.evaluate(() => ({ place: window.location.hash.slice(1).split(",").slice(0, 2), heading: window.campusInspector.sunAngles().heading }));
  await moveTo(page, [...place, heading + turned, pitch].join(","));
  if (isHigh) await rise(page);
  await page.waitForTimeout(1200);
  const picture = (await page.screenshot({ clip })).toString("base64");
  return page.evaluate(async ([data, { width, height }]) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const context = new OffscreenCanvas(width, height).getContext("2d");
    context.drawImage(image, 0, 0, width, height);
    const { data: bytes } = context.getImageData(0, 0, width, height);
    return Array.from({ length: width * height }, (_, pixel) => [...bytes.slice(pixel * 4, pixel * 4 + 3)]);
  }, [picture, size]);
}

const patchSeen = async (page, pitch, options) => patchOf(await pixelsSeen(page, pitch, options));

async function streaksSeen(page) {
  const { width, height } = page.viewportSize();
  const clip = { x: 0, y: Math.round(height * 0.495), width, height: STREAK_BAND };
  return streakedShare(await pixelsSeen(page, LOOK_AT_HORIZON, { isHigh: true, turned: Math.PI, clip, size: { width, height: STREAK_BAND } }), width);
}

async function settleAt(page, time) {
  await turnTo(page, time);
  await page.waitForTimeout(100);
}

async function sunsetSeen(page, moments, look) {
  const sunElevation = await page.evaluate(() => window.campusInspector.sunAngles().elevation);
  return { look, ground: await patchSeen(page, LOOK_DOWN), black: blackShare(await pixelsSeen(page, LOOK_AHEAD, { clip: UNDER_SKY })), sky: await patchSeen(page, LOOK_AT_LOW_SKY, { isHigh: true }), streaked: await streaksSeen(page), sunElevation, warmHigh: warmHighShare(moments), clouds: look === "drawn" ? cloudLight(moments) : undefined, burning: look === "real" ? burningShare(moments) : undefined };
}

async function lookUp(look) {
  const page = await openMap(browser, { schoolId, pose: "76,0,0,0", look, isInspected: true });
  await page.waitForFunction(() => window.campusInspector !== undefined);
  const times = [];
  for (const time of ["day", "sunset"]) {
    await settleAt(page, time);
    const moments = await page.evaluate((seconds) => seconds.map((second) => window.campusInspector.sky(second)), MOMENTS);
    const skies = await page.evaluate(() => window.campusInspector.mirrors());
    const nearGround = await hazeSeen(page);
    const sunset = time === "sunset" ? await sunsetSeen(page, moments, look) : undefined;
    times.push({ skies, sunset, look, time, moments, hazes: [nearGround], shadowsOff: await page.evaluate(() => window.campusInspector.shadowsOff()) });
  }
  times.at(-1).hazes.push(await hazeSeen(page));
  await settleAt(page, "day");
  times[0].hazes.push(await hazeSeen(page));
  await page.close();
  return times;
}

const seen = (await Promise.all(["real", "drawn"].map(lookUp))).flat();
await browser.close();
for (const { look, time, moments, hazes, shadowsOff, sunset, skies } of seen) {
  const faults = [sunFault(moments), shadowFault(shadowsOff), look === "real" ? mirrorFault(skies) : undefined, look === "drawn" && time === "sunset" ? colorFault(moments) : undefined, ...hazes.map(hazeFault), ...(sunset ? sunsetFaults(sunset) : [])].filter(Boolean);
  const warmth = look === "real" ? "not judged, the clouds are a photograph" : cloudWarmth(moments).map(({ from, warmth: value }) => `${from}° ${value.toFixed(2)}`).join(", ");
  process.stdout.write(`${look} ${time}: sun shown ${percent(sunShownShare(moments))}, light ${shadowsOff.toFixed(1)}° from the sun, cloud warmth from the sun outward ${warmth || "not enough clouds"}, color left at 500 m ${hazes.map(({ density, height }) => `${percent(colorLeft(density))} from ${Math.round(height)} m up`).join(", ")}, sky in windows ${mirrorDifference(skies).toFixed(2)} from the sky overhead\n`);
  if (sunset) process.stdout.write(`  ground is ${(sunset.ground.light / sunset.sky.light).toFixed(2)} of the sky, sky light ${sunset.sky.light.toFixed(2)} and saturation around the sun ${sunset.sky.saturation.toFixed(2)}, sun ${sunset.sunElevation.toFixed(1)}° up, warm sky high up ${percent(sunset.warmHigh)}, clouds ${sunset.clouds?.toFixed(2) ?? "not judged"} of the sky, burning clouds over the sunset ${sunset.burning === undefined ? "not judged" : percent(sunset.burning)}, nearly black ${percent(sunset.black)}, streaks over the horizon ${percent(sunset.streaked)}\n`);
  for (const fault of faults) process.stdout.write(`  FAULT ${fault}\n`);
  if (faults.length > 0) process.exitCode = 1;
}
process.stdout.write(process.exitCode ? "NOT PASSED\n" : "PASSED\n");

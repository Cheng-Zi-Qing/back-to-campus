import { existsSync } from "node:fs";
import { launch } from "./openMap.mjs";
import { bestOf, openingFaults, readOpening } from "./openingFaults.mjs";
import { serveSite } from "./serveSite.mjs";

const [schoolId, address] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm opening <school> [address], without an address it opens the site built in dist by pnpm site <school>");
const LINE = { offline: false, latency: 40, downloadThroughput: 20 * 125_000, uploadThroughput: 20 * 125_000 };
const OPENINGS = 3;
const LONGEST_WAIT_MS = 40_000;
const SITE = "dist";
const SHOWN = 100_000;
const LONG_MS = 200;
const WAYS_IN = [{ name: "where a visit starts", hash: "" }, { name: "at a place named in the address", hash: "#0,0,0,0" }];
const say = (text) => process.stdout.write(`${text}\n`);

function watchPage() {
  window.openingSeen = { blocks: [], visibleAt: undefined, steps: [] };
  new PerformanceObserver((list) => list.getEntries().forEach(({ startTime, duration }) => window.openingSeen.blocks.push({ start: startTime, duration }))).observe({ type: "longtask", buffered: true });
  document.addEventListener("DOMContentLoaded", () => {
    const note = document.querySelector("#loading");
    const words = note.querySelector("p");
    new MutationObserver(() => window.openingSeen.steps.push({ step: words.dataset.say, at: performance.now() })).observe(words, { attributes: true, attributeFilter: ["data-say"] });
    new MutationObserver(() => { if (note.dataset.done && document.body.dataset.lighting) window.openingSeen.visibleAt ??= performance.now(); }).observe(note, { attributes: true });
  });
}

async function open(browser, url, hash) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 810 } });
  const page = await context.newPage();
  const session = await context.newCDPSession(page);
  const [addresses, sizes] = [new Map(), new Map()];
  session.on("Network.responseReceived", ({ requestId, response }) => addresses.set(requestId, response.url));
  session.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => sizes.set(addresses.get(requestId), encodedDataLength));
  await session.send("Network.enable");
  await session.send("Network.emulateNetworkConditions", LINE);
  const failures = [];
  page.on("pageerror", ({ message }) => failures.push(message));
  await page.addInitScript(watchPage);
  await page.addInitScript((key) => window.localStorage.setItem(key, "yes"), `back-to-campus.opening.${schoolId}`);
  await page.goto(`${url}?school=${schoolId}${hash}`);
  await page.waitForFunction(() => window.openingSeen.visibleAt !== undefined || document.querySelector("#loading")?.dataset.failed, undefined, { timeout: LONGEST_WAIT_MS }).catch(() => failures.push("the campus never appeared"));
  if (failures.length > 0) throw new Error(`opening.pageFailed: ${failures.join("; ")}`);
  const { seen, resources } = await page.evaluate(() => ({ seen: window.openingSeen, resources: performance.getEntriesByType("resource").filter(({ responseEnd }) => responseEnd > 0).map(({ name, startTime, responseEnd }) => ({ url: name, start: startTime, end: responseEnd })) }));
  await context.close();
  const files = resources.map(({ url: from, start, end }) => ({ name: new URL(from).pathname.slice(1), start, end, bytes: sizes.get(from) ?? 0 }));
  return { files, steps: seen.steps, blocks: seen.blocks, opening: readOpening({ ...seen, files }) };
}

async function measure(browser, url, { name: wayIn, hash }) {
  say(`== ${wayIn}`);
  const seen = [];
  for (let count = 0; count < OPENINGS; count++) seen.push(await open(browser, url, hash));
  const best = bestOf(seen.map(({ opening }) => opening));
  for (const { name, start, end, bytes } of seen[0].files.filter((file) => file.bytes > SHOWN && file.end <= seen[0].opening.visibleSeconds * 1000)) say(`  ${(start / 1000).toFixed(1)} to ${(end / 1000).toFixed(1)} s  ${(bytes / 1e6).toFixed(2)} MB  ${name}`);
  say(`  ${seen[0].steps.map(({ step, at }) => `${step} ${(at / 1000).toFixed(1)} s`).join(", ")}, seen ${seen[0].opening.visibleSeconds.toFixed(1)} s`);
  say(`  freezes: ${seen[0].blocks.filter(({ duration }) => duration > LONG_MS).map(({ start, duration }) => `${Math.round(duration)} ms at ${(start / 1000).toFixed(1)} s`).join(", ")}`);
  say(`at 20 Mbit/s: campus seen after ${best.visibleSeconds.toFixed(1)} s, ${best.megabytes.toFixed(1)} MB, line idle for ${best.queuedSeconds.toFixed(1)} s before the last request, longest freeze ${Math.round(best.blockMs)} ms`);
  const faults = openingFaults(best);
  for (const fault of faults) say(`  FAULT ${fault}`);
  return faults.length;
}

if (address === undefined && !existsSync(`${SITE}/schools/${schoolId}/terrain.heights`)) throw new Error(`opening.notBuilt: run pnpm site ${schoolId} first, pnpm check replaces it by an unpacked build`);
const site = address === undefined ? await serveSite(SITE) : { url: address, stop: () => {} };
const browser = await launch();
try {
  let faults = 0;
  for (const wayIn of WAYS_IN) faults += await measure(browser, site.url, wayIn);
  say(faults > 0 ? "NOT PASSED" : "PASSED");
  if (faults > 0) process.exitCode = 1;
} finally {
  await browser.close();
  site.stop();
}

import { spawn } from "node:child_process";
import { launch } from "./openMap.mjs";
import { bestOf, openingFaults, readOpening } from "./openingFaults.mjs";

const [schoolId, address] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm opening <school> [address], without an address it opens the site built in dist by pnpm site <school>");
const LINE = { offline: false, latency: 40, downloadThroughput: 20 * 125_000, uploadThroughput: 20 * 125_000 };
const OPENINGS = 2;
const PORT = 5317;
const SHOWN = 100_000;
const say = (text) => process.stdout.write(`${text}\n`);

async function serveBuilt() {
  const server = spawn("pnpm", ["-s", "exec", "vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
  const url = `http://localhost:${PORT}/map.html`;
  for (let tries = 0; tries < 50; tries++) {
    if (await fetch(url).then(({ ok }) => ok, () => false)) return { url, stop: () => process.kill(-server.pid) };
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  process.kill(-server.pid);
  throw new Error("opening.notServed: build the site first with pnpm site <school>");
}

function watchPage() {
  window.openingSeen = { blocks: [], visibleAt: undefined };
  new PerformanceObserver((list) => list.getEntries().forEach(({ startTime, duration }) => window.openingSeen.blocks.push({ start: startTime, duration }))).observe({ type: "longtask", buffered: true });
  document.addEventListener("DOMContentLoaded", () => {
    const note = document.querySelector("#loading");
    new MutationObserver(() => { if (note.dataset.done) window.openingSeen.visibleAt ??= performance.now(); }).observe(note, { attributes: true });
  });
}

async function open(browser, url) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 810 } });
  const page = await context.newPage();
  const session = await context.newCDPSession(page);
  const [addresses, sizes] = [new Map(), new Map()];
  session.on("Network.responseReceived", ({ requestId, response }) => addresses.set(requestId, response.url));
  session.on("Network.loadingFinished", ({ requestId, encodedDataLength }) => sizes.set(addresses.get(requestId), encodedDataLength));
  await session.send("Network.enable");
  await session.send("Network.emulateNetworkConditions", LINE);
  await page.addInitScript(watchPage);
  await page.goto(`${url}?school=${schoolId}#0,0,0,0`);
  await page.waitForFunction(() => window.openingSeen.visibleAt !== undefined, undefined, { timeout: 60_000 });
  const { seen, resources } = await page.evaluate(() => ({ seen: window.openingSeen, resources: performance.getEntriesByType("resource").filter(({ responseEnd }) => responseEnd > 0).map(({ name, startTime, responseEnd }) => ({ url: name, start: startTime, end: responseEnd })) }));
  await context.close();
  const files = resources.map(({ url: from, start, end }) => ({ name: new URL(from).pathname.slice(1), start, end, bytes: sizes.get(from) ?? 0 }));
  return { files, opening: readOpening({ ...seen, files }) };
}

const site = address === undefined ? await serveBuilt() : { url: address, stop: () => {} };
const browser = await launch();
try {
  const seen = [];
  for (let count = 0; count < OPENINGS; count++) seen.push(await open(browser, site.url));
  const best = bestOf(seen.map(({ opening }) => opening));
  for (const { name, start, end, bytes } of seen[0].files.filter((file) => file.bytes > SHOWN && file.end <= seen[0].opening.visibleSeconds * 1000)) say(`  ${(start / 1000).toFixed(1)} to ${(end / 1000).toFixed(1)} s  ${(bytes / 1e6).toFixed(2)} MB  ${name}`);
  say(`at 20 Mbit/s: campus seen after ${best.visibleSeconds.toFixed(1)} s, ${best.megabytes.toFixed(1)} MB, last file asked for ${best.queuedSeconds.toFixed(1)} s late, longest freeze ${Math.round(best.blockMs)} ms`);
  const faults = openingFaults(best);
  for (const fault of faults) say(`  FAULT ${fault}`);
  say(faults.length > 0 ? "NOT PASSED" : "PASSED");
  if (faults.length > 0) process.exitCode = 1;
} finally {
  await browser.close();
  site.stop();
}

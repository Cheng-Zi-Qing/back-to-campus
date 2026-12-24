import { startLoader } from "./craftedParts.mjs";
import { launch } from "./openMap.mjs";
import { directionFaults, windFaults } from "./windFaults.mjs";

const PAGE = process.env.MAP_URL ?? "http://localhost:5199/map.html";
const SECONDS = Array.from({ length: 600 }, (_, second) => second);
const BREEZES = [0, 0.5, 1];

const server = await startLoader();
const [{ windMoves }, drift] = await Promise.all(["/src/atmosphere/windMoves.ts", "/src/atmosphere/cloudDrift.ts"].map((path) => server.ssrLoadModule(path)));
const isTurningBack = SECONDS.some((second) => {
  const [now, next] = [drift.passingClouds(second), drift.passingClouds(second + 1)];
  return next.drift < now.drift && next.before < now.drift;
});
const moves = windMoves(isTurningBack);
await server.close();
const browser = await launch();
const page = await browser.newPage();
await page.route("**/map.html", (route) => route.fulfill({ contentType: "text/html", body: "<!doctype html>" }));
await page.goto(PAGE);
const heard = await page.evaluate(async (breezes) => {
  const { hearWind } = await import("/src/inspect/windSound.ts");
  return Promise.all(breezes.map(hearWind));
}, BREEZES);
await browser.close();
for (const { breeze, decibels, hissShare } of heard) process.stdout.write(`breeze ${breeze}: ${decibels.toFixed(1)} dB, ${(hissShare * 100).toFixed(1)}% above 2000 Hz\n`);
const faults = [...windFaults(heard), ...directionFaults(moves, moves.ground[0].toward)];
process.stdout.write(`${moves.ground.length + moves.clouds.length} things moved by the wind looked at\n`);
for (const fault of faults) process.stdout.write(`  FAULT ${fault}\n`);
process.stdout.write(faults.length > 0 ? "NOT PASSED\n" : "PASSED\n");
process.exitCode = faults.length > 0 ? 1 : 0;

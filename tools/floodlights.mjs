import { readFile } from "node:fs/promises";
import { floodlitFaults } from "./floodlitFaults.mjs";
import { launch, openMap, turnTo } from "./openMap.mjs";

const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm floodlights <school>");
const { pose, field, outside } = JSON.parse(await readFile(`schools/${schoolId}/golden/floodlights.json`, "utf8"));

const browser = await launch();
const page = await openMap(browser, { schoolId, pose, isInspected: true });
await page.waitForFunction(() => window.campusInspector !== undefined);
const measure = async (views) => {
  const lights = await page.evaluate((wanted) => window.campusInspector.walls(wanted), views.map(({ eye, at }) => ({ eye, at })));
  return views.map(({ name }, index) => ({ name, light: lights[index] }));
};
const day = await measure([...field, ...outside]);
await turnTo(page, "sunset");
const sunset = { field: await measure(field), outside: await measure(outside) };
await browser.close();

const byDay = new Map(day.map(({ name, light }) => [name, light]));
for (const { name, light } of [...sunset.field, ...sunset.outside]) process.stdout.write(`${name}: ${light.toFixed(3)} at sunset, ${byDay.get(name).toFixed(3)} by day\n`);
const faults = floodlitFaults(sunset);
for (const fault of faults) process.stdout.write(`  FAULT ${fault}\n`);
process.stdout.write(faults.length > 0 ? "NOT PASSED\n" : "PASSED\n");
if (faults.length > 0) process.exitCode = 1;

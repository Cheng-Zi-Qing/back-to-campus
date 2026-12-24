import { mkdir, readFile } from "node:fs/promises";
import { saveContactSheet } from "./contactSheet.mjs";
import { launch, moveTo, openMap } from "./openMap.mjs";

const SETTLE_MS = 1800;
const PASSABLE = ["skywalk", "shelter"];
const ZOOM = Number(process.env.ZOOM ?? 1);
const SCHOOL_ID = process.env.SCHOOL_ID ?? "ui";
const [folder, light, ...spots] = process.argv.slice(2);
if (!["day", "sunset"].includes(light) || spots.length === 0) throw new Error("usage: pnpm shots <folder> <day|sunset> <name=x,z,heading,pitch> ...");

await mkdir(folder, { recursive: true });
const views = spots.map((spot) => spot.split("="));
const { buildings } = JSON.parse(await readFile(`public/schools/${SCHOOL_ID}/map.json`, "utf8"));
for (const [name, pose] of views) {
  const [x, z] = pose.split(",").map(Number);
  const around = buildings.find(({ ring, type }) => !PASSABLE.includes(type) && isInside(ring, x, z));
  if (around !== undefined) process.stderr.write(`camera stands inside a building: ${name} is in ${around.name ?? around.id}\n`);
}
const browser = await launch();
const page = await openMap(browser, { pose: views[0][1] });
const { width, height } = page.viewportSize();
const middle = { x: ((ZOOM - 1) * width) / 2, y: ((ZOOM - 1) * height) / 2, width, height };
if (ZOOM !== 1) await page.setViewportSize({ width: ZOOM * width, height: ZOOM * height });
if (light === "day") await page.keyboard.press("Space");
const shots = [];
for (const [name, pose] of views) {
  await moveTo(page, pose);
  await page.waitForTimeout(SETTLE_MS);
  shots.push({ label: name, image: await page.screenshot({ path: `${folder}/${name}.png`, clip: middle }) });
}
await saveContactSheet(browser, shots, `${folder}/sheet.jpg`);
await browser.close();

function isInside(ring, x, z) {
  return ring.filter(([ax, az], index) => {
    const [bx, bz] = ring[(index + 1) % ring.length];
    return az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax;
  }).length % 2 === 1;
}

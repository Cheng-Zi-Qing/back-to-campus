import { mkdirSync } from "node:fs";

const SETTLE_MS = 1500;
const FARTHEST_STEP = 9;
const DIRECTIONS = 24;
const SLIGHTLY_DOWN = -0.05;

export function shotsFolder(words) {
  const at = words.indexOf("--shots");
  if (at < 0) return { folder: undefined, others: words };
  if (words[at + 1] === undefined) throw new Error("--shots needs a folder outside the project");
  return { folder: words[at + 1], others: words.filter((_, index) => index !== at && index !== at + 1) };
}

export function poseBefore({ x, z }, rings, isInsideRing) {
  const spotAt = (turn, meters) => [x + Math.sin(turn) * meters, z + Math.cos(turn) * meters];
  const isBuilt = (turn, meters) => rings.some((ring) => isInsideRing(ring, ...spotAt(turn, meters)));
  const roomAt = (turn) => {
    const blocked = Array.from({ length: FARTHEST_STEP }, (_, index) => index + 1).find((meters) => isBuilt(turn, meters));
    return blocked === undefined ? FARTHEST_STEP : blocked - 1;
  };
  const turns = Array.from({ length: DIRECTIONS }, (_, index) => { const turn = (index * 2 * Math.PI) / DIRECTIONS; return { turn, room: roomAt(turn) }; });
  const most = Math.max(...turns.map(({ room }) => room));
  const { turn } = middleOfWidest(turns, most);
  const [standX, standZ] = spotAt(turn, most);
  return `${standX.toFixed(1)},${standZ.toFixed(1)},${turn.toFixed(2)},${SLIGHTLY_DOWN}`;
}

function middleOfWidest(turns, most) {
  const shut = turns.findIndex(({ room }) => room < most);
  if (shut < 0) return turns[0];
  const around = [...turns.slice(shut), ...turns.slice(0, shut)];
  const runs = around.reduce((found, one) => (one.room < most ? [...found, []] : [...found.slice(0, -1), [...found.at(-1), one]]), [[]]);
  const widest = runs.reduce((best, run) => (run.length > best.length ? run : best));
  return widest[Math.floor(widest.length / 2)];
}

export async function takeFaultShots(faults, { folder, schoolId, map, isInsideRing }) {
  const [{ launch, openMap, moveTo, turnTo }, { saveContactSheet }] = await Promise.all([import("./openMap.mjs"), import("./contactSheet.mjs")]);
  mkdirSync(folder, { recursive: true });
  const rings = map.buildings.map(({ ring }) => ring);
  const poses = faults.map((fault) => poseBefore(fault, rings, isInsideRing));
  const browser = await launch();
  try {
    const page = await openMap(browser, { pose: poses[0], schoolId });
    await turnTo(page, "day");
    const shots = [];
    for (const [index, pose] of poses.entries()) {
      await moveTo(page, pose);
      await page.waitForTimeout(SETTLE_MS);
      shots.push({ label: `${index + 1}. ${faults[index].label}`, image: await page.screenshot({ path: `${folder}/${index + 1}.png` }) });
    }
    await saveContactSheet(browser, shots, `${folder}/sheet.jpg`);
    process.stdout.write(`${shots.length} pictures in ${folder}\n`);
  } finally {
    await browser.close();
  }
}

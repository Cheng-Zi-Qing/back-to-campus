import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { launch } from "./openMap.mjs";
import { linesOf } from "./healthReport.mjs";
import { nextTask, stepsOf, unchecked, waiting } from "./nextTask.mjs";
import { startClock } from "./roundClock.mjs";
import { dueAfter } from "./rounds.mjs";
import { STALLED_AFTER, WORTH_FIXING, isStalled, worstFaults } from "./scores.mjs";

const [schoolId] = process.argv.slice(2);
if (!/^[a-z][a-z0-9-]*$/.test(schoolId ?? "")) throw new Error("usage: pnpm harness <school>");
const folder = `schools/${schoolId}`;
const readText = (file) => (existsSync(file) ? readFileSync(file, "utf8") : "");
const readJson = (file) => JSON.parse(readText(file) || "{}");

const hasChrome = await launch().then((browser) => browser.close().then(() => true), () => false);
const missingTools = [
  ...(spawnSync("uv", ["--version"]).status === 0 ? [] : ["uv (https://docs.astral.sh/uv/)"]),
  ...(hasChrome ? [] : ["Google Chrome (for the pictures the agent checks its work with)"]),
];
const { sourceOffsets = {} } = readJson(`${folder}/school.json`);
const { places = [] } = readJson(`${folder}/places.json`);
const progress = readText(`${folder}/PROGRESS.md`);
const waitingItems = waiting(progress);
const rounds = JSON.parse(readText(`${folder}/rounds.json`) || "[]");
const score = existsSync(`${folder}/score.json`) ? readJson(`${folder}/score.json`) : undefined;
const nameOf = (id) => places.find((place) => place.id === id)?.name ?? id;
const { buildings: important = [] } = readJson(`${folder}/important.json`);
const matters = ({ id }) => important.length === 0 || important.includes(nameOf(id));
const isSetAside = ({ id }) => waitingItems.some((item) => item.includes(nameOf(id)) || item.includes(`score:${id}`));
const worst = score === undefined ? undefined : worstFaults(score).find((fault) => fault.points >= WORTH_FIXING && matters(fault) && !isSetAside(fault));
startClock(schoolId);
const steps = stepsOf({
  measured: { isScored: score !== undefined, worst },
  schoolId, missingTools,
  hasSchool: existsSync(`${folder}/school.json`),
  hasMap: existsSync(`public/${folder}/map.json`),
  isAligned: Object.values(sourceOffsets).flat().some((offset) => offset !== 0),
  places: places.map(({ id, name, detail, madeBeforeChecklists = false }) => ({ id, name, detail, hasChecklist: madeBeforeChecklists || existsSync(`${folder}/references/${id}.md`) })),
  openItems: unchecked(progress),
  waitingItems, important,
});
const next = nextTask(steps);
for (const { name, label, isDone, state } of steps) process.stdout.write(`${isDone ? "[x]" : name === next.name ? "[>]" : "[ ]"} ${label.padEnd(28)}${state}\n`);
process.stdout.write(`    ${"Waiting for you, or stuck".padEnd(28)}${waitingItems.length}\n    ${"Loop rounds done".padEnd(28)}${rounds.length}\n`);
if (score?.plain !== undefined) process.stdout.write(`    ${"Still from the template".padEnd(28)}${score.plain.length} of the school's buildings\n`);
if (score?.sheets > 0) process.stdout.write(`    ${"Paper-thin edges".padEnd(28)}${score.sheets}, see pnpm paper ${schoolId}\n`);
const health = JSON.parse(readText(`${folder}/health.json`) || "[]");
process.stdout.write(health.length === 0 ? `\nAll checks in one table: pnpm health ${schoolId}\n` : `\nChecks at the last pnpm health ${schoolId}:\n${linesOf(health).map((line) => `    ${line}\n`).join("")}`);
for (const { name, todo } of dueAfter(rounds.length)) process.stdout.write(`\nDue since the last round, skip if done, ${name}: ${todo}\n`);
if (isStalled(rounds)) process.stdout.write(`\nNo progress in the last ${STALLED_AFTER} rounds: write down what was tried, mark that item (stuck), take a different place\n`);
if (waitingItems.length > 0) process.stdout.write(`\nPhotos the user could take: pnpm photos ${schoolId}\n`);
const lanes = spawnSync("node", ["tools/lanes.mjs"], { encoding: "utf8" });
if (lanes.status !== 0) process.stdout.write(`\nBefore anything else, see docs/LANES.md:\n${lanes.stdout}${lanes.stderr}`);
process.stdout.write(`\nNext task:    ${next.todo}\nInstructions: .claude/skills/${next.skill}/SKILL.md\n`);

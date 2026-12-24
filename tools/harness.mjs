import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { launch } from "./openMap.mjs";
import { nextTask, stepsOf, unchecked } from "./nextTask.mjs";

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
const steps = stepsOf({
  schoolId, missingTools,
  hasSchool: existsSync(`${folder}/school.json`),
  hasMap: existsSync(`public/${folder}/map.json`),
  isAligned: Object.values(sourceOffsets).flat().some((offset) => offset !== 0),
  places: places.map(({ id, name, detail, madeBeforeChecklists = false }) => ({ id, name, detail, hasChecklist: madeBeforeChecklists || existsSync(`${folder}/references/${id}.md`) })),
  openItems: unchecked(readText(`${folder}/PROGRESS.md`)),
});
const next = nextTask(steps);
for (const { name, label, isDone, state } of steps) process.stdout.write(`${isDone ? "[x]" : name === next.name ? "[>]" : "[ ]"} ${label.padEnd(24)}${state}\n`);
process.stdout.write(`\nNext task:    ${next.todo}\nInstructions: .claude/skills/${next.skill}/SKILL.md\n`);

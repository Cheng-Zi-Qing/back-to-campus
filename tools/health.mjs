import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";
import { HEALTH_CHECKS, inTurns, linesOf, readingOf, seenLess } from "./healthReport.mjs";
import { lastCommitted } from "./lastCommitted.mjs";
import { freshLines, newsOf } from "./proveReport.mjs";

const AT_ONCE = 5;
const LAST_LINES = 6;
const [schoolId] = process.argv.slice(2);
if (!/^[a-z][a-z0-9-]*$/.test(schoolId ?? "")) throw new Error("usage: pnpm health <school>");
const file = `schools/${schoolId}/health.json`;
const say = (text) => process.stdout.write(`${text}\n`);

const answerOf = (name) => new Promise((resolve) => {
  const child = spawn("node", [`tools/${name}.mjs`, schoolId]);
  let answer = "";
  for (const stream of [child.stdout, child.stderr]) stream.on("data", (text) => { answer += text; });
  child.on("close", (code) => resolve({ name, answer, isPassed: code === 0 }));
});

const answers = await inTurns(HEALTH_CHECKS, AT_ONCE, answerOf);
const readings = answers.map(({ name, ...rest }) => readingOf(name, rest));
const before = lastCommitted(`schools/${schoolId}`, "health.json");
const less = seenLess(before, readings);
for (const line of linesOf(readings)) say(line);
for (const { answer } of answers.filter((_, index) => !readings[index].isPassed && readings[index].faults.length === 0)) say(answer.trim().split("\n").slice(-LAST_LINES).join("\n"));
for (const line of freshLines(newsOf(before, readings))) say(line);
for (const { name, before: last, now } of less) say(`LOOKED AT LESS  ${name}: ${now} buildings, ${last} the last time; find out why before trusting it`);
if (less.length === 0) writeFileSync(file, `${JSON.stringify(readings, null, 1)}\n`);
process.exitCode = readings.every(({ isPassed }) => isPassed) && less.length === 0 ? 0 : 1;

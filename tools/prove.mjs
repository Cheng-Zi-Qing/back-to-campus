import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { HEALTH_CHECKS, inTurns, readingOf } from "./healthReport.mjs";
import { newsOf, proofLines } from "./proveReport.mjs";

const USAGE = "usage: pnpm prove <school> <place id> <folder outside the project>";
const ONE_BY_ONE = ["footing", "motion", "walls", "slabs", "streets", "lamps", "grass", "water", "site", "opening", "shadows", "facades"];
const AT_ONCE = 5;
const LAST_LINES = 12;
const [schoolId, placeId, folder] = process.argv.slice(2);
if (!/^[a-z][a-z0-9-]*$/.test(schoolId ?? "") || placeId === undefined || folder === undefined) throw new Error(USAGE);
const place = JSON.parse(readFileSync(`schools/${schoolId}/places.json`, "utf8")).places.find(({ id }) => id === placeId);
if (place === undefined) throw new Error(`${placeId} is not in schools/${schoolId}/places.json\n${USAGE}`);
mkdirSync(folder, { recursive: true });
const keptFile = `schools/${schoolId}/health.json`;
const kept = existsSync(keptFile) ? JSON.parse(readFileSync(keptFile, "utf8")) : [];
const say = (text) => process.stdout.write(`${text}\n`);

const answerOf = ({ name, command }) => new Promise((resolve) => {
  const child = spawn("pnpm", ["-s", ...command]);
  let answer = "";
  for (const stream of [child.stdout, child.stderr]) stream.on("data", (text) => { answer += text; });
  child.on("close", (code) => {
    writeFileSync(join(folder, `${name}.log`), answer);
    resolve({ answer, reading: readingOf(name, { answer, isPassed: code === 0 }) });
  });
});

const ofSchool = (name) => ({ name, command: [name, schoolId] });
const alone = [...ONE_BY_ONE.map(ofSchool), { name: "building", command: ["building:check", schoolId, placeId] }, { name: "frames", command: ["frames", schoolId, place.name] }, { name: "check", command: ["check"] }];
const answers = [...await inTurns(HEALTH_CHECKS.map(ofSchool), AT_ONCE, answerOf), ...await inTurns(alone, 1, answerOf)];
const news = newsOf(kept, answers.map(({ reading }) => reading));
for (const line of proofLines(news)) say(line);
answers.forEach(({ answer }, index) => {
  if (!news[index].isPassed && news[index].faults.length === 0) say(`${news[index].name}, its last lines:\n${answer.trim().split("\n").slice(-LAST_LINES).join("\n")}`);
});
process.exitCode = news.every(({ isPassed }) => isPassed) ? 0 : 1;

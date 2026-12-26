import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { startClock, stopClock } from "./roundClock.mjs";
import { NOTHING_NEW, dueAfter, withRound } from "./rounds.mjs";
import { STALLED_AFTER, isStalled, verdict } from "./scores.mjs";
import { sweep } from "./sweep.mjs";

const args = process.argv.slice(2);
const flagAt = args.indexOf("--unmeasured");
const unmeasured = flagAt < 0 ? undefined : args[flagAt + 1];
const [schoolId, did, learned, filedIn = null] = flagAt < 0 ? args : args.slice(0, flagAt);
if (!existsSync(`schools/${schoolId}/school.json`) || !did || !learned || (flagAt >= 0 && !unmeasured)) throw new Error(`usage: pnpm round <school> "<what was done>" "<what was learned>" <file it was written in> [--unmeasured "<why the score cannot show it>"], or "${NOTHING_NEW}" without a file`);
const [file, scoreFile] = ["rounds", "score"].map((name) => `schools/${schoolId}/${name}.json`);
const readJson = (path, missing) => (existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : missing);
const earlier = readJson(file, []);
const lesson = { date: new Date().toISOString().slice(0, 10), did, learned, filedIn };
withRound(earlier, lesson, existsSync);

const now = await sweep(schoolId);
const { refusal, was, is, plain, sheets } = verdict(readJson(scoreFile), now, { unmeasured });
if (refusal !== undefined) {
  process.stderr.write(`round not recorded, ${refusal}\n`);
  process.exit(1);
}
const rounds = withRound(earlier, { ...lesson, score: { was, is }, plain, sheets, minutes: stopClock(schoolId), unmeasured }, existsSync);
writeFileSync(file, `${JSON.stringify(rounds, null, 2)}\n`);
writeFileSync(scoreFile, `${JSON.stringify(now, null, 1)}\n`);
startClock(schoolId);
process.stdout.write(`round ${rounds.length} recorded, score ${was} -> ${is}${plain === undefined ? "" : `, buildings still from the template ${plain.was} -> ${plain.is}`}${sheets === undefined ? "" : `, paper-thin sheets ${sheets.was} -> ${sheets.is}`}\n`);
for (const { name, todo } of dueAfter(rounds.length)) process.stdout.write(`due now, ${name}: ${todo}\n`);
if (isStalled(rounds)) process.stdout.write(`no progress in the last ${STALLED_AFTER} rounds: mark that item (stuck) and take a different place\n`);
process.stdout.write(`then: pnpm harness ${schoolId}\n`);

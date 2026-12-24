import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { NOTHING_NEW, dueAfter, withRound } from "./rounds.mjs";

const [schoolId, did, learned, filedIn = null] = process.argv.slice(2);
if (!existsSync(`schools/${schoolId}/school.json`) || !did || !learned) throw new Error(`usage: pnpm round <school> "<what was done>" "<what was learned>" <file it was written in>, or "${NOTHING_NEW}" without a file`);
const file = `schools/${schoolId}/rounds.json`;
const earlier = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
const rounds = withRound(earlier, { date: new Date().toISOString().slice(0, 10), did, learned, filedIn }, existsSync);
writeFileSync(file, `${JSON.stringify(rounds, null, 2)}\n`);
process.stdout.write(`round ${rounds.length} recorded\n`);
for (const { name, todo } of dueAfter(rounds.length)) process.stdout.write(`due now, ${name}: ${todo}\n`);
process.stdout.write(`then: pnpm harness ${schoolId}\n`);

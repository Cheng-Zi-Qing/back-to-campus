import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { totalOf, worseThan, worstFaults } from "./scores.mjs";
import { sweep } from "./sweep.mjs";

const [schoolId, option] = process.argv.slice(2);
if (!schoolId || (option !== undefined && option !== "--keep")) throw new Error("usage: pnpm score <school> [--keep]");
const SHOWN = 12;
const file = `schools/${schoolId}/score.json`;
const before = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : undefined;
const now = await sweep(schoolId);
const say = (text) => process.stdout.write(`${text}\n`);
if (now.rules.endsWith("without-scan")) say("no laser scan on this computer: only floating and buried parts were checked");
const isComparable = before?.rules === now.rules;
say(`score ${totalOf(now)}, lower is better${isComparable ? `, kept score ${totalOf(before)}` : ""}`);
if (now.plain.length > 0) say(`${now.plain.length} of the school's buildings still come from the template`);
for (const { id, points, text } of worstFaults(now).slice(0, SHOWN)) say(`  ${String(points).padStart(5)}  ${id}  ${text}`);
if (option === "--keep") {
  writeFileSync(file, `${JSON.stringify(now, null, 1)}\n`);
  say(`kept in ${file}`);
} else if (isComparable) {
  const worse = worseThan(before, now);
  for (const { id, was, is } of worse) say(`WORSE  ${id}: ${was} -> ${is}`);
  process.exitCode = worse.length === 0 ? 0 : 1;
}

import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { textBefore } from "./joinBase.mjs";
import { joinJson, joinText } from "./joinWork.mjs";

const [schoolId, placeId] = process.argv.slice(2);
if (!schoolId || !placeId) throw new Error("usage: pnpm join <school> <place>");
const school = join("schools", schoolId);
const git = (...words) => execFileSync("git", ["-C", school, ...words], { encoding: "utf8", maxBuffer: 1 << 28 });
if (!git("rev-parse", "--show-toplevel").trim().endsWith(school)) throw new Error(`${school} is not a repository of its own: there is nothing to join`);

const isHalfway = spawnSync("git", ["-C", school, "rev-parse", "-q", "--verify", "MERGE_HEAD"]).status === 0;
if (!isHalfway) spawnSync("git", ["-C", school, "merge", "--no-ff", "--no-commit", `building/${placeId}`], { stdio: "inherit" });

const say = (line) => process.stdout.write(`${line}\n`);
settleDocuments();
const files = git("diff", "--name-only", "--diff-filter=U").split("\n").filter(Boolean);
const left = files.filter((file) => !settle(file));
say(left.length === 0 ? "JOINED: read `git diff --cached` in the school, rebuild the map, test, commit, then `pnpm health`: it names what is new" : `NOT JOINED, both sides changed the same thing: ${left.join(", ")}`);
process.exitCode = left.length === 0 ? 0 : 1;

function settleDocuments() {
  const here = (...words) => execFileSync("git", words, { encoding: "utf8", maxBuffer: 1 << 28 });
  for (const file of here("diff", "--name-only", "--diff-filter=U", "--", "*.md").split("\n").filter(Boolean)) {
    const [base, ours, theirs] = [textBefore(here, file), ...[2, 3].map((stage) => here("show", `:${stage}:${file}`))];
    const { text, open } = joined(file, { base, ours, theirs });
    writeFileSync(file, text);
    if (open === 0) here("add", file);
    say(open === 0 ? `joined ${file}` : `NOT JOINED in the framework: ${file}`);
  }
}

function settle(file) {
  const [base, ours, theirs] = [textBefore(git, file), ...[2, 3].map((stage) => git("show", `:${stage}:${file}`))];
  const { text, open } = joined(file, { base, ours, theirs });
  writeFileSync(join(school, file), text);
  if (open > 0) return false;
  if (file.endsWith(".json")) JSON.parse(text);
  git("add", file);
  say(`joined ${file}`);
  return true;
}

function joined(file, { base, ours, theirs }) {
  const plain = (value) => `${JSON.stringify(value, null, 2)}\n`;
  const isSpreadOut = file.endsWith(".json") && plain(JSON.parse(ours)).split("\n").length === ours.split("\n").length;
  if (isSpreadOut) return { text: plain(joinJson(JSON.parse(base), JSON.parse(ours), JSON.parse(theirs))), open: 0 };
  const folder = mkdtempSync(join(tmpdir(), "campus-join-"));
  const [oursFile, baseFile, theirsFile] = Object.entries({ ours, base, theirs }).map(([name, text]) => {
    writeFileSync(join(folder, name), text);
    return join(folder, name);
  });
  const marked = spawnSync("git", ["merge-file", "-p", "--diff3", oursFile, baseFile, theirsFile], { encoding: "utf8", maxBuffer: 1 << 28 }).stdout;
  return joinText(marked);
}

import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { addedLines, hasLanded, judgeLanes } from "./laneRules.mjs";

const MAIN = "origin/main";
const FETCH_MILLISECONDS = 15_000;
const git = (...words) => {
  const { status, stdout } = spawnSync("git", words, { encoding: "utf8", timeout: FETCH_MILLISECONDS });
  return { isDone: status === 0, lines: (stdout ?? "").split("\n").filter(Boolean) };
};
const say = (text) => process.stdout.write(`${text}\n`);

const isFresh = git("fetch", "-q", "origin", "main").isDone;
if (!git("rev-parse", "--verify", "-q", MAIN).isDone) {
  say("lanes: no origin/main here, nothing to compare with");
  process.exit(0);
}
const filesOf = (branch) => {
  const unlikeMain = git("diff", "--name-only", MAIN, branch).lines;
  return git("diff", "--name-only", `${MAIN}...${branch}`).lines.filter((file) => unlikeMain.includes(file));
};
const isStillOpen = (branch, file) => {
  const [base] = git("merge-base", MAIN, branch).lines;
  const onBranch = addedLines(git("diff", base, branch, "--", file).lines.join("\n"));
  const onMain = addedLines(git("log", "-p", "--format=", `${base}..${MAIN}`, "--", file).lines.join("\n"));
  return !hasLanded(onBranch, onMain);
};
const [here] = git("branch", "--show-current").lines;
const branches = git("worktree", "list", "--porcelain").lines.filter((line) => line.startsWith("branch ")).map((line) => line.replace("branch refs/heads/", ""));
const uncommitted = [...git("diff", "--name-only", "HEAD").lines, ...git("ls-files", "--others", "--exclude-standard", "--full-name", ":/").lines];
const count = (range) => Number(git("rev-list", "--count", range).lines[0] ?? 0);
const mine = [...new Set([...filesOf("HEAD"), ...uncommitted])];

const { lane, behind, commits, faults } = judgeLanes({
  rules: JSON.parse(readFileSync("lanes.json", "utf8")),
  mine,
  onMain: git("diff", "--name-only", `HEAD...${MAIN}`).lines,
  elsewhere: branches.filter((branch) => branch !== here).map((branch) => ({ branch, files: filesOf(branch).filter((file) => mine.includes(file) && isStillOpen(branch, file)) })),
  commits: count(`${MAIN}..HEAD`),
  behind: count(`HEAD..${MAIN}`),
});
say(`lane "${lane}", ${commits} commits ahead of main, ${behind} behind${isFresh ? "" : " (GitHub could not be asked, this may be old)"}`);
for (const fault of faults) say(`  FAULT ${fault}`);
say(faults.length === 0 ? "PASSED" : "NOT PASSED");
process.exitCode = faults.length === 0 ? 0 : 1;

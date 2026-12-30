import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, expect, it } from "vitest";
import { textBefore } from "./joinBase.mjs";

const folder = mkdtempSync(join(tmpdir(), "campus-base-"));
const WHO = ["-c", "user.name=desk", "-c", "user.email=desk@example.com", "-c", "commit.gpgsign=false"];
const git = (...words) => execFileSync("git", ["-C", folder, ...WHO, ...words], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
const settled = (names) => {
  writeFileSync(join(folder, "list"), `${names}\n`);
  git("add", "list");
  git("commit", "-qm", names);
};
const halfway = (branch) => {
  try {
    git("merge", "--no-ff", "--no-commit", branch);
  } catch {
    return;
  }
};

beforeAll(() => {
  git("init", "-q", "-b", "ours");
  settled("a");
  git("switch", "-qc", "theirs");
  settled("a b");
  git("switch", "-q", "ours");
  settled("a c");
  git("tag", "before");
  halfway("theirs");
  settled("a b c");
  git("switch", "-q", "theirs");
  halfway("before");
  settled("a b c");
  settled("a b c d");
  git("switch", "-q", "ours");
  settled("a b c e");
  halfway("theirs");
});
afterAll(() => rmSync(folder, { recursive: true }));

it("takes one real earlier version when the two sides have joined each other before", () => {
  expect(git("show", ":1:list")).toContain("<<<<");
  expect(["a b\n", "a c\n"]).toContain(textBefore(git, "list"));
});

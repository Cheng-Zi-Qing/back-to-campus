import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { lastCommitted } from "./lastCommitted.mjs";

const folderWith = (answer) => {
  const folder = mkdtempSync(join(tmpdir(), "campus-kept-"));
  writeFileSync(join(folder, "health.json"), JSON.stringify(answer));
  return folder;
};
const git = (folder, ...words) => execFileSync("git", ["-C", folder, "-c", "user.name=t", "-c", "user.email=t@example.com", ...words]);

describe("the answer to compare with", () => {
  it("is the committed one, so that a fault stays new until it is mended or committed", () => {
    const folder = folderWith(["old"]);
    git(folder, "init", "-q");
    git(folder, "add", "health.json");
    git(folder, "commit", "-qm", "kept");
    writeFileSync(join(folder, "health.json"), JSON.stringify(["old", "new"]));
    expect(lastCommitted(folder, "health.json")).toEqual(["old"]);
  });

  it("is the file where nothing is committed, and nothing where there is no file", () => {
    expect(lastCommitted(folderWith(["old"]), "health.json")).toEqual(["old"]);
    expect(lastCommitted(mkdtempSync(join(tmpdir(), "campus-kept-")), "health.json")).toEqual([]);
  });
});

import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

const SKILLS = ".claude/skills";
const skills = readdirSync(SKILLS).map((name) => ({ name, file: join(SKILLS, name, "SKILL.md") }));
const guides = ["README.md", "CLAUDE.md", "AGENTS.md", ...skills.map(({ file }) => file)];
const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
const BUILT_IN = ["install"];
const found = (text, pattern) => [...text.matchAll(pattern)].map(([, name]) => name);

describe("the instructions an agent follows", () => {
  it.each(["CLAUDE.md", ...["polish-campus", "campus-loop", "make-building"].map((name) => join(SKILLS, name, "SKILL.md"))])("%s sends to the rules on one base and on looking before showing", (file) => {
    const headings = found(readFileSync("docs/FEATURE.md", "utf8"), /^## (.+)$/gm);
    const text = readFileSync(file, "utf8");
    for (const heading of ["One base before the parts", "Before the user sees it"]) {
      expect(headings).toContain(heading);
      expect(text).toContain(heading);
    }
  });

  it.each(guides)("%s only names commands that exist", (file) => {
    const commands = found(readFileSync(file, "utf8"), /pnpm ([a-z][a-z:]*)/g);
    expect(commands.filter((name) => !(name in scripts) && !BUILT_IN.includes(name))).toEqual([]);
  });

  it.each(guides)("%s only points to files that exist", (file) => {
    const text = readFileSync(file, "utf8");
    const linked = found(text, /\]\((?!https?:)([^)#]+)/g).map((path) => join(dirname(file), path));
    const mentioned = found(text, /`((?:docs|src|schools\/ui)\/[\w./-]+)`/g);
    expect([...linked, ...mentioned].filter((path) => !existsSync(path))).toEqual([]);
  });

  it.each(skills)("$name is named after its folder and says when it is done or stops", ({ name, file }) => {
    const text = readFileSync(file, "utf8");
    expect(text).toContain(`name: ${name}\n`);
    expect(text).toMatch(/\*\*(Done when|Stop and ask)\*\*/);
  });
});

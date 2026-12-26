import { execFileSync } from "node:child_process";
import { cpSync, constants, existsSync, mkdirSync, symlinkSync } from "node:fs";
import { join, resolve } from "node:path";

const [schoolId, placeId] = process.argv.slice(2);
if (!schoolId || !placeId) throw new Error("usage: pnpm desk <school> <place>");
const desk = resolve(".claude/worktrees", `${schoolId}-${placeId}`);
if (existsSync(desk)) throw new Error(`${desk} exists already: work there, or remove it with git worktree remove`);
const school = join("schools", schoolId);
const git = (folder, ...words) => execFileSync("git", ["-C", folder, ...words], { stdio: ["ignore", "ignore", "inherit"] });

git(".", "worktree", "add", "-b", `building/${placeId}`, desk, "HEAD");
mkdirSync(join(desk, "schools"), { recursive: true });
if (existsSync(join(school, ".git"))) git(school, "worktree", "add", "-b", `building/${placeId}`, join(desk, school), "HEAD");
else cpSync(school, join(desk, school), { recursive: true, mode: constants.COPYFILE_FICLONE });
for (const folder of ["data/raw", "public/schools"]) if (existsSync(folder)) cpSync(folder, join(desk, folder), { recursive: true, mode: constants.COPYFILE_FICLONE });
symlinkSync(resolve("node_modules"), join(desk, "node_modules"));
process.stdout.write(`${desk}\nin it: pnpm exec vite --port <a free port> --strictPort, and MAP_URL=http://localhost:<that port>/map.html before every pnpm command that opens the page\n`);

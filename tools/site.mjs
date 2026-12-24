import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { isOnSite, leaksIn, privateNotes, siteName } from "./siteFiles.mjs";

const [schoolId, where] = process.argv.slice(2);
if (!schoolId || (where !== undefined && !["preview", "live"].includes(where))) throw new Error("usage: pnpm site <school> [preview|live], without a last word it only builds and checks");
const FOLDER = "dist";
const MAP = `public/schools/${schoolId}`;
const LARGEST_FILE = 25 * 1024 * 1024;
const WRANGLER = "wrangler@4.177.0";
const COMPATIBILITY_DATE = "2026-12-01";
const HEADERS = "/assets/*\n  Cache-Control: public, max-age=31536000, immutable\n";
const TEXT = /\.(?:html|js|css|json)$/;
const say = (text) => process.stdout.write(`${text}\n`);
const run = (program, args, env = {}) => {
  const { status } = spawnSync(program, args, { stdio: "inherit", env: { ...process.env, ...env } });
  if (status !== 0) throw new Error(`${program} ${args[0]} failed`);
};
const filesIn = (folder) => readdirSync(folder, { recursive: true }).filter((file) => statSync(join(folder, file)).isFile());

if (!existsSync(`${MAP}/map.json`)) throw new Error(`${schoolId} has no map yet: run pnpm school ${schoolId} first`);
run("pnpm", ["-s", "exec", "vite", "build", "--outDir", FOLDER, "--emptyOutDir", "--logLevel", "warn"], { VITE_PACKED_HEIGHTS: "1" });
for (const name of ["terrain.i16", "roofs.i16"]) writeFileSync(`${FOLDER}/schools/${schoolId}/${name}.gz`, gzipSync(readFileSync(`${MAP}/${name}`), { level: 9 }));
writeFileSync(`${FOLDER}/_headers`, HEADERS);
writeFileSync(`${FOLDER}/index.html`, readFileSync(`${FOLDER}/index.html`, "utf8").replace("map.html${window.location.search}", `map.html\${window.location.search || "?school=${schoolId}"}`));
for (const file of filesIn(FOLDER).filter((file) => !isOnSite(file, schoolId))) rmSync(join(FOLDER, file));

const notesFile = `private/schools/${schoolId}/memories.json`;
const placesOf = (file) => JSON.parse(readFileSync(file, "utf8")).places;
const notes = existsSync(notesFile) ? privateNotes(placesOf(notesFile), placesOf(`schools/${schoolId}/places.json`)) : [];
const files = filesIn(FOLDER);
const sizeOf = (file) => statSync(join(FOLDER, file)).size;
const faults = [
  ...leaksIn(files.filter((file) => TEXT.test(file)).map((file) => ({ file, text: readFileSync(join(FOLDER, file), "utf8") })), notes),
  ...files.filter((file) => sizeOf(file) > LARGEST_FILE).map((file) => `${file} is larger than the 25 MB one file may have`),
];
say(`${files.length} files, ${(files.reduce((sum, file) => sum + sizeOf(file), 0) / 1e6).toFixed(1)} MB in ${FOLDER}, ${notes.length} private notes looked for`);
for (const fault of faults) say(`  FAULT ${fault}`);
if (faults.length > 0) {
  say("NOT PASSED, nothing was uploaded");
  process.exit(1);
}
say("PASSED");
if (where !== undefined) run("npx", ["-y", WRANGLER, "deploy", "--name", siteName(schoolId, where), "--assets", FOLDER, "--compatibility-date", COMPATIBILITY_DATE], { WRANGLER_HIDE_BANNER: "true" });

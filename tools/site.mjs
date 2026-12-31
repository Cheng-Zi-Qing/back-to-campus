import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { craftedPlanOf } from "./craftedPlan.mjs";
import { mapVersion, onlyAtBuildings, squeezedHeights } from "./packMap.mjs";
import { downloadsIn, isOnSite, leaksIn, privateNotes, siteConfig, siteName, withAnalytics, withEarlyDownloads } from "./siteFiles.mjs";

const [schoolId, where] = process.argv.slice(2);
if (!schoolId || (where !== undefined && !["try", "preview", "live"].includes(where))) throw new Error("usage: pnpm site <school> [try|preview|live], try runs the site on this computer, without a last word it only builds and checks");
const FOLDER = "dist";
const MAP = `public/schools/${schoolId}`;
const LARGEST_FILE = 25 * 1024 * 1024;
const WRANGLER = "wrangler@4.177.0";
const CONFIG = ".wrangler/site.json";
const ROOF_MARGIN = 3;
const TRY_PORT = "5313";
const FOREVER = "public, max-age=31536000, immutable";
const FOR_A_DAY = "public, max-age=86400, stale-while-revalidate=604800";
const HEADERS = Object.entries({ "/assets/*": FOREVER, "/schools/*": FOREVER, "/textures/*": FOR_A_DAY, "/sky/*": FOR_A_DAY, "/sound/*": FOR_A_DAY }).map(([path, cache]) => `${path}\n  Cache-Control: ${cache}\n`).concat("/schools/*.heights\n  Content-Type: application/x-campus-heights\n").join("");
const FACTORY = ["run", "-q", "--no-project", "--python", "3.12", "--with-requirements", "factory/requirements.txt", "python"];
const LANDMARK_CODE = /^assets\/landmarks-[\w-]+\.js$/;
const TEXT = /\.(?:html|js|css|json)$/;
const say = (text) => process.stdout.write(`${text}\n`);
const run = (program, args, env = {}) => {
  const { status } = spawnSync(program, args, { stdio: "inherit", env: { ...process.env, ...env } });
  if (status !== 0) throw new Error(`${program} ${args[0]} failed`);
};
const filesIn = (folder) => readdirSync(folder, { recursive: true }).filter((file) => statSync(join(folder, file)).isFile());

if (!existsSync(`${MAP}/map.json`)) throw new Error(`${schoolId} has no map yet: run pnpm school ${schoolId} first`);
const version = mapVersion(["map.json", "aerial.jpg", "ground.png", "roads.png", "terrain.i16", "roofs.i16"].map((name) => ({ name, bytes: readFileSync(`${MAP}/${name}`) })));
const plan = await craftedPlanOf(schoolId);
run("pnpm", ["-s", "exec", "vite", "build", "--outDir", FOLDER, "--emptyOutDir", "--logLevel", "warn"], { NODE_ENV: "production", VITE_MAP_VERSION: version, ...(plan === undefined ? {} : { VITE_CRAFTED_VERSION: plan.version }) });
if (plan !== undefined) writeFileSync(`${FOLDER}/schools/${schoolId}/crafted.json`, plan.text);
const { areaMeters, buildings } = JSON.parse(readFileSync(`${MAP}/map.json`, "utf8"));
for (const name of ["terrain", "roofs"]) {
  const bytes = readFileSync(`${MAP}/${name}.i16`);
  const levels = new Int16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  const columns = areaMeters.east - areaMeters.west;
  const wanted = name === "roofs" ? onlyAtBuildings(levels, { area: areaMeters, columns, buildings, margin: ROOF_MARGIN }) : levels;
  writeFileSync(`${FOLDER}/schools/${schoolId}/${name}.heights`, squeezedHeights(wanted, columns));
}
run("uv", [...FACTORY, "factory/pack_pictures.py", MAP, `${FOLDER}/schools/${schoolId}`, FOLDER], { PYTHONDONTWRITEBYTECODE: "1" });
run("uv", [...FACTORY, "factory/lost_ways.py", MAP, `${FOLDER}/schools/${schoolId}`], { PYTHONDONTWRITEBYTECODE: "1" });
writeFileSync(`${FOLDER}/_headers`, HEADERS);
writeFileSync(`${FOLDER}/index.html`, readFileSync(`${FOLDER}/index.html`, "utf8").replace("map.html${window.location.search}", `map.html\${window.location.search || "?school=${schoolId}"}`));
const landmarks = plan !== undefined ? undefined : filesIn(FOLDER).find((file) => LANDMARK_CODE.test(file));
writeFileSync(`${FOLDER}/map.html`, withEarlyDownloads(readFileSync(`${FOLDER}/map.html`, "utf8"), { schoolId, version, landmarks }));
if (where === "live") {
  const { analyticsToken } = JSON.parse(readFileSync(`schools/${schoolId}/school.json`, "utf8"));
  writeFileSync(`${FOLDER}/map.html`, withAnalytics(readFileSync(`${FOLDER}/map.html`, "utf8"), analyticsToken));
}
for (const file of filesIn(FOLDER).filter((file) => !isOnSite(file, schoolId))) rmSync(join(FOLDER, file));

const notesFile = `private/schools/${schoolId}/memories.json`;
const placesOf = (file) => JSON.parse(readFileSync(file, "utf8")).places;
const notes = existsSync(notesFile) ? privateNotes(placesOf(notesFile), placesOf(`schools/${schoolId}/places.json`)) : [];
const files = filesIn(FOLDER);
const sizeOf = (file) => statSync(join(FOLDER, file)).size;
const faults = [
  ...downloadsIn(files),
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
if (where !== undefined) {
  mkdirSync(".wrangler", { recursive: true });
  writeFileSync(CONFIG, JSON.stringify(siteConfig(siteName(schoolId, where), FOLDER)));
  run("npx", ["-y", WRANGLER, ...(where === "try" ? ["dev", "--port", TRY_PORT] : ["deploy"]), "--config", CONFIG], { WRANGLER_HIDE_BANNER: "true" });
}

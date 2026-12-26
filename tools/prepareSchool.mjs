import { spawn } from "node:child_process";
import { access, readFile } from "node:fs/promises";
import { HEAVY_WORK, takeTurn } from "./browserTurn.mjs";
import { fetchReadyMap, nextStep } from "./readyMap.mjs";

const RAW_FILES = { osm: "osm.json", aerial: "aerial.jpg", lidar: "lidar.npy" };
const REBUILD = "--rebuild";
const [schoolId, option] = process.argv.slice(2);
if (!schoolId || (option !== undefined && option !== REBUILD)) throw new Error(`usage: pnpm school <school> [${REBUILD}]`);

const isThere = (path) => access(path).then(() => true, () => false);
if (!(await isThere(`schools/${schoolId}/school.json`))) throw new Error(`no such school: schools/${schoolId}/school.json is missing`);

const python = (script, ...args) =>
  new Promise((resolve, reject) => {
    const command = ["run", "--no-project", "--python", "3.12", "--with-requirements", "factory/requirements-fetch.txt", "python", `factory/${script}`, schoolId, ...args];
    const child = spawn("uv", command, { stdio: "inherit", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
    child.on("error", (error) => reject(error.code === "ENOENT" ? new Error("uv is not installed: https://docs.astral.sh/uv/") : error));
    child.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`factory/${script} stopped with code ${code}; run the same command again to continue`))));
  });

const found = await Promise.all(Object.entries(RAW_FILES).map(async ([name, file]) => ({ name, isKept: await isThere(`data/raw/${schoolId}/${file}`) })));
const missing = found.filter(({ isKept }) => !isKept).map(({ name }) => name);
const { readyMap } = JSON.parse(await readFile(`schools/${schoolId}/school.json`, "utf8"));
const step = nextStep({ hasMap: await isThere(`public/schools/${schoolId}/map.json`), hasSources: missing.length === 0, hasReadyMap: readyMap !== undefined, wantsRebuild: option === REBUILD });
if (step === "fetch ready map") {
  process.stdout.write("downloading the ready map\n");
  await fetchReadyMap(readyMap, "public/schools");
}
if (step === "build") await build();
process.stdout.write(`done: pnpm dev --port 5199, then open http://localhost:5199/?school=${schoolId}\n`);

async function build() {
  if (!(await isThere(`schools/${schoolId}/scope.json`))) await python("scope.py");
  process.stdout.write(missing.length === 0 ? "1/2 source data already here\n" : `1/2 downloading ${missing.join(", ")}\n`);
  if (missing.length > 0) await python("fetch.py", ...missing);
  await takeTurn(HEAVY_WORK.mapBuild);
  process.stdout.write("2/2 building the map\n");
  await python("survey.py");
  process.stdout.write("checking the lawns against the aerial\n");
  await python("lawns.py");
}

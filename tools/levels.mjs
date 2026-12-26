import { execFileSync } from "node:child_process";
import { loadCrafted, readSchool, startLoader } from "./craftedParts.mjs";
import { gridOf, onGround, patchesOf, pictureOf, scanTable, topHeights } from "./levelGrid.mjs";

const USAGE = "usage: pnpm levels <school> <part of a file name> <west,north,east,south> [step] [--numbers]";
const PYTHON = ["run", "-q", "--no-project", "--python", "3.12", "--with-requirements", "factory/requirements.txt", "python"];
const TOLERANCE = 1;
const SMALLEST = 6;
const MOST = 20;
const BAND = "-60,120";
const words = process.argv.slice(2);
const [schoolId, wanted, corners, stepText = "1"] = words.filter((word) => word !== "--numbers");
const [west, north, east, south] = (corners ?? "").split(",").map(Number);
const step = Number(stepText);
if (![west, north, east, south, step].every(Number.isFinite) || west >= east || north >= south) throw new Error(USAGE);
const area = { west, north, east, south, step };
const say = (text) => process.stdout.write(`${text}\n`);

const server = await startLoader();
const { map, terrain } = readSchool(schoolId);
const { createHeightGrid } = await server.ssrLoadModule("/src/world/heightGrid.ts");
const { heightAt } = createHeightGrid(map.areaMeters, terrain);
const { built } = await loadCrafted((path) => server.ssrLoadModule(path), schoolId, heightAt);
await server.close();
const chosen = built.filter(({ name, parts }) => parts !== undefined && name.includes(wanted));
if (chosen.length === 0) throw new Error(`no building made by hand in a file called ${wanted}`);

const scanned = scanTable(execFileSync("uv", [...PYTHON, "factory/scan_slice.py", schoolId, corners, BAND, String(step)], { env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" }, maxBuffer: 1 << 26 }).toString());
const modelled = onGround(topHeights(chosen.flatMap(({ parts }) => [...parts.values()]), area), area, heightAt);
const cells = gridOf(scanned, modelled, TOLERANCE);
const label = (row) => String(north + row * step).padStart(7);
say(`${chosen.map(({ name }) => name).join(", ")}; + ours is higher than the scan, - lower, by more than ${TOLERANCE} m; west ${west} to east ${east}`);
pictureOf(cells).forEach((line, row) => say(`${label(row)} ${line}`));
if (words.includes("--numbers")) scanned.forEach((line, row) => say(`${label(row)}${line.map((height) => (height === undefined ? "-" : height.toFixed(1)).padStart(6)).join("")}`));
const patches = patchesOf(cells, area).filter(({ area: size, isThin }) => size >= SMALLEST && !isThin);
for (const { kind, area: size, scanned: scan, modelled: ours, x, z } of patches.slice(0, MOST)) say(`  ${kind}: ${size} m2, scan ${scan.toFixed(1)}, ours ${ours.toFixed(1)}, x ${x.join(" to ")}, z ${z.join(" to ")}`);
if (patches.length > MOST) say(`  and ${patches.length - MOST} smaller ones`);

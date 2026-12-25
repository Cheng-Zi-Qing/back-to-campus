import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createServer } from "vite";
import { brokenJoints, brokenPer100, slabFaults, strayWalks } from "./slabFaults.mjs";

const SHORTEST_STRETCH = 5;
const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm slabs <school>");
const { lines, areaMeters: area } = JSON.parse(readFileSync(`public/schools/${schoolId}/map.json`, "utf8"));
const paved = walkablePaving();
const { planPavingLay, layAt, isLaidWalk } = await pavingCode();
const plan = planPavingLay(lines, area);
if (plan.cellMeters !== 1) throw new Error(`this map is laid in squares of ${plan.cellMeters} m, the check reads squares of 1 m`);
const at = (spot) => layAt(plan, area, spot);
const joints = brokenJoints({ area, columns: plan.columns, rows: plan.rows, paved, layAt: at });
const isInside = ([x, z]) => x > area.west && x < area.east && z > area.north && z < area.south;
const stretches = lines.filter(isLaidWalk).flatMap(({ points }) => points.slice(1).map((to, index) => ({ from: points[index], to })))
  .filter(({ from, to }) => Math.hypot(to[0] - from[0], to[1] - from[1]) >= SHORTEST_STRETCH && isInside(from) && isInside(to));
const walks = strayWalks(stretches, at);
const faults = slabFaults(joints, walks);
process.stdout.write(`${joints.paving} m2 of paving: ${joints.broken} m of joints do not meet (${brokenPer100(joints).toFixed(1)} per 100 m2), ${joints.turns} m where the slabs really turn\n`);
process.stdout.write(`${walks.looked} stretches of walk: slabs run another way on ${walks.stray.length}\n`);
for (const { place, meters } of joints.worst) process.stdout.write(`  ${meters} m around ${place}\n`);
for (const fault of faults) process.stdout.write(`  FAULT ${fault}\n`);
process.stdout.write(faults.length > 0 ? "NOT PASSED\n" : "PASSED\n");
process.exitCode = faults.length > 0 ? 1 : 0;

function walkablePaving() {
  const folder = mkdtempSync(join(tmpdir(), "campus-slabs-"));
  const file = join(folder, "paving.u8");
  const { status } = spawnSync("uv", ["run", "-q", "--no-project", "--python", "3.12", "--with-requirements", "factory/requirements.txt", "python", "factory/walkable.py", schoolId, file], { stdio: "inherit", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
  if (status !== 0) throw new Error("factory/walkable.py failed");
  const bytes = readFileSync(file);
  rmSync(folder, { recursive: true });
  return bytes;
}

async function pavingCode() {
  const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error", optimizeDeps: { noDiscovery: true } });
  const code = await server.ssrLoadModule("/src/world/pavingLay.ts");
  await server.close();
  return code;
}

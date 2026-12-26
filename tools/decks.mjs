import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { readSchool, startLoader } from "./craftedParts.mjs";

const [schoolId] = process.argv.slice(2);
if (!schoolId) throw new Error("usage: pnpm decks <school>");
const { map, terrain } = readSchool(schoolId);
const server = await startLoader();
const folder = mkdtempSync(join(tmpdir(), "campus-decks-"));

try {
  const [{ outsideOwned, readDecks }, { createHeightGrid }] = await Promise.all(["bridges", "heightGrid"].map((name) => server.ssrLoadModule(`/src/world/${name}.ts`)));
  const home = `schools/${schoolId}/landmarks/index.ts`;
  const { ownedAreas } = existsSync(home) ? (await server.ssrLoadModule(`/${home}`)).landmarks : { ownedAreas: [] };
  const decks = readDecks({ ...map, lines: outsideOwned(map.lines, ownedAreas) }, createHeightGrid(map.areaMeters, terrain));
  const file = join(folder, "decks.json");
  writeFileSync(file, JSON.stringify(decks.map(({ kind, width, points }) => ({ kind, width, points: points.map(({ x, y, z }) => [x, y, z]) }))));
  const { status } = spawnSync("uv", ["run", "-q", "--no-project", "--python", "3.12", "--with-requirements", "factory/requirements.txt", "python", "factory/deck_levels.py", schoolId, file], { stdio: "inherit", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1" } });
  process.exitCode = status ?? 1;
} finally {
  await server.close();
  rmSync(folder, { recursive: true });
}
